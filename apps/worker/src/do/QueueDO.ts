import { DurableObject } from "cloudflare:workers";
import {
  type ActionResult,
  aggregate,
  applyAction,
  type BoardSnapshot,
  cancelTicket,
  createState,
  type DailyAggregate,
  findByTokenHash,
  getBranch,
  type JoinChannel,
  joinQueue,
  nextMidnight,
  type OperatorAction,
  type PublicTicket,
  QueueError,
  type QueueErrorCode,
  type QueueState,
  rollover,
  toPublicTicket,
  toSnapshot,
} from "@queueless/core";

export type DoResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: 400 | 404 | 409; code: QueueErrorCode | "unknown_branch"; error: string };

const HEARTBEAT_MS = 20_000;
/** Daily aggregate counts kept for the supervisor CSV. Counts only, never ticket rows. */
const AGGREGATE_DAYS = 31;
const enc = new TextEncoder();

/**
 * One Durable Object per branch. It is the single writer for that branch's queue, so every
 * operator action is applied in order with no races. State is one small JSON document that
 * is deleted at local midnight.
 */
export class QueueDO extends DurableObject {
  private state: QueueState | null = null;
  private aggregates: DailyAggregate[] = [];
  private clients = new Set<WritableStreamDefaultWriter<Uint8Array>>();
  private heartbeat: ReturnType<typeof setInterval> | null = null;

  constructor(ctx: DurableObjectState, env: never) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<QueueState>("state")) ?? null;
      this.aggregates = (await ctx.storage.get<DailyAggregate[]>("aggregates")) ?? [];
    });
  }

  private load(branchId: string): QueueState {
    const config = getBranch(branchId);
    if (!config) throw new QueueError("ticket_not_found", "Unknown branch.");
    const now = Date.now();
    if (!this.state || this.state.branchId !== branchId) this.state = createState(config, now);
    const rolled = rollover(this.state, config, now);
    if (rolled !== this.state) {
      const previous = this.state;
      this.state = rolled;
      // New day: only yesterday's counts survive; tickets, token hashes and samples are deleted.
      this.ctx.waitUntil(this.expire(previous));
    }
    return this.state;
  }

  /** Deletes all storage and keeps only aggregate counts for the expired day. */
  private async expire(previous: QueueState | null): Promise<void> {
    const config = previous ? getBranch(previous.branchId) : undefined;
    if (previous && config && previous.tickets.length > 0) {
      this.aggregates = [...this.aggregates.filter((a) => a.day !== previous.day), aggregate(previous, config)].slice(
        -AGGREGATE_DAYS,
      );
    }
    await this.ctx.storage.deleteAll();
    if (this.aggregates.length > 0) await this.ctx.storage.put("aggregates", this.aggregates);
  }

  async summary(branchId: string): Promise<DoResult<DailyAggregate[]>> {
    return this.run(branchId, (s) => [...this.aggregates, aggregate(s, getBranch(branchId)!)]);
  }

  private async persist(state: QueueState): Promise<void> {
    const config = getBranch(state.branchId);
    await this.ctx.storage.put("state", state);
    if (config && (await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(nextMidnight(Date.now(), config.utcOffsetMinutes));
    }
    this.broadcast();
  }

  private run<T>(branchId: string, fn: (s: QueueState) => T): DoResult<T> {
    if (!getBranch(branchId)) return { ok: false, status: 404, code: "unknown_branch", error: "Unknown branch." };
    try {
      return { ok: true, value: fn(this.load(branchId)) };
    } catch (err) {
      if (err instanceof QueueError) return { ok: false, status: err.status, code: err.code, error: err.message };
      throw err;
    }
  }

  async snapshot(branchId: string): Promise<DoResult<BoardSnapshot>> {
    return this.run(branchId, (s) => toSnapshot(s, getBranch(branchId)!, Date.now()));
  }

  async join(
    branchId: string,
    serviceId: string,
    tokenHash: string,
    channel: JoinChannel = "phone",
  ): Promise<DoResult<PublicTicket>> {
    const before = this.state?.version;
    const r = this.run(branchId, (s) =>
      toPublicTicket(joinQueue(s, getBranch(branchId)!, serviceId, tokenHash, Date.now(), channel)),
    );
    if (r.ok || this.state?.version !== before) await this.persist(this.state!);
    return r;
  }

  async ticket(branchId: string, tokenHash: string): Promise<DoResult<PublicTicket>> {
    return this.run(branchId, (s) => {
      const t = findByTokenHash(s, tokenHash);
      if (!t) throw new QueueError("ticket_not_found", "Ticket not found. It may have expired at midnight.");
      return toPublicTicket(t);
    });
  }

  async cancel(branchId: string, tokenHash: string): Promise<DoResult<PublicTicket>> {
    const r = this.run(branchId, (s) => toPublicTicket(cancelTicket(s, tokenHash, Date.now())));
    if (r.ok) await this.persist(this.state!);
    return r;
  }

  async act(branchId: string, action: OperatorAction, requestId?: string): Promise<DoResult<ActionResult>> {
    const r = this.run(branchId, (s) => applyAction(s, getBranch(branchId)!, action, requestId, Date.now()));
    // Persist even for repeats so the idempotency record is durable.
    if (r.ok) await this.persist(this.state!);
    return r;
  }

  /** End of day: keep aggregate counts, wipe everything else, and tell connected screens. */
  override async alarm(): Promise<void> {
    const branchId = this.state?.branchId;
    await this.expire(this.state);
    const config = branchId ? getBranch(branchId) : undefined;
    if (config) {
      const prev = this.state?.version ?? 0;
      this.state = createState(config, Date.now());
      this.state.version = prev + 1;
      this.broadcast();
    } else {
      this.state = null;
    }
  }

  /** SSE: full snapshot on connect and on every change. A reconnect simply gets the latest snapshot. */
  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const branchId = url.searchParams.get("branch") ?? "";
    const snap = this.run(branchId, (s) => toSnapshot(s, getBranch(branchId)!, Date.now()));
    if (!snap.ok) return Response.json({ error: snap.error, code: snap.code }, { status: snap.status });

    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const writer = writable.getWriter();
    this.clients.add(writer);
    this.ensureHeartbeat();
    writer.write(enc.encode(`retry: 3000\n${frame(snap.value)}`)).catch(() => this.drop(writer));
    request.signal?.addEventListener("abort", () => this.drop(writer));

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  }

  private broadcast(): void {
    if (!this.state || this.clients.size === 0) return;
    const config = getBranch(this.state.branchId);
    if (!config) return;
    const msg = enc.encode(frame(toSnapshot(this.state, config, Date.now())));
    for (const w of this.clients) w.write(msg).catch(() => this.drop(w));
  }

  private ensureHeartbeat(): void {
    if (this.heartbeat) return;
    this.heartbeat = setInterval(() => {
      const ping = enc.encode(`: ping ${Date.now()}\n\n`);
      for (const w of this.clients) w.write(ping).catch(() => this.drop(w));
    }, HEARTBEAT_MS);
  }

  private drop(w: WritableStreamDefaultWriter<Uint8Array>): void {
    if (!this.clients.delete(w)) return;
    w.close().catch(() => {});
    if (this.clients.size === 0 && this.heartbeat) {
      clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
  }
}

function frame(s: BoardSnapshot): string {
  return `id: ${s.day}:${s.version}\nevent: snapshot\ndata: ${JSON.stringify(s)}\n\n`;
}
