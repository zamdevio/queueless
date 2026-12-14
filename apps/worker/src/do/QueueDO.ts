import { DurableObject } from "cloudflare:workers";
import {
  type CounterDef,
  DEFAULT_BRANCH_NAME,
  DEMO_COUNTERS,
  DEMO_SERVICE_TYPES,
  formatTicketDisplay,
  type ServiceTypeDef,
} from "@queueless/shared";

export type TicketState = "waiting" | "called" | "served" | "skipped" | "left" | "removed";

export interface TicketMeta {
  userAgent?: string;
  country?: string;
  city?: string;
  language?: string;
  ipHash?: string;
  deviceId?: string;
}

export interface Ticket {
  id: string;
  /** Sequence within the service type (1-based). */
  number: number;
  serviceTypeId: string;
  /** Display code, e.g. A012 */
  display: string;
  state: TicketState;
  createdAt: number;
  meta?: TicketMeta;
  calledAt?: number;
  counterId?: string;
  name?: string;
}

export interface ServiceTypeRuntime extends ServiceTypeDef {
  nextSeq: number;
}

export interface CounterState extends CounterDef {
  nowServingTicketId: string | null;
}

export interface QueueSettings {
  maxWaiting: number;
  showNamesOnBoard: boolean;
}

export interface ServiceTypeStats {
  avgServiceMs: number | null;
  samples: number;
  waiting: number;
  issued: number;
}

export interface QueueStats {
  avgServiceMs: number | null;
  samples: number;
  lastServiceMs: number | null;
  issued: number;
  waiting: number;
  byServiceType: Record<string, ServiceTypeStats>;
}

export interface QueueBoard {
  branchName: string;
  serviceTypes: ServiceTypeRuntime[];
  counters: CounterState[];
  tickets: Ticket[];
  settings: QueueSettings;
  waitingCount: number;
  stats: QueueStats;
  byIp: Record<string, { ticketId: string; display: string }[]>;
}

export interface QueueEvent {
  event:
    | "join"
    | "leave"
    | "call"
    | "recall"
    | "skip"
    | "serve"
    | "remove"
    | "reset"
    | "snapshot"
    | "settings"
    | "noshow";
  data: unknown;
}

const DEFAULT_MAX_WAITING = 50;
const ETA_SAMPLE_WINDOW = 20;
const DEFAULT_SHOW_NAMES_ON_BOARD = false;
const STORAGE_VERSION = 2;

function seedServiceTypes(): ServiceTypeRuntime[] {
  return DEMO_SERVICE_TYPES.map((t) => ({ ...t, nextSeq: 1 }));
}

function seedCounters(): CounterState[] {
  return DEMO_COUNTERS.map((c) => ({ ...c, nowServingTicketId: null }));
}

export class QueueDO extends DurableObject {
  private branchName = DEFAULT_BRANCH_NAME;
  private serviceTypes: ServiceTypeRuntime[] = seedServiceTypes();
  private counters: CounterState[] = seedCounters();
  private tickets = new Map<string, Ticket>();
  private settings: QueueSettings = {
    maxWaiting: DEFAULT_MAX_WAITING,
    showNamesOnBoard: DEFAULT_SHOW_NAMES_ON_BOARD,
  };
  private serviceSamples: Record<string, number[]> = {};
  private lastServiceMs: number | null = null;
  private subscribers = new Set<WritableStreamDefaultWriter<Uint8Array>>();

  constructor(state: DurableObjectState, env: Record<string, unknown>) {
    super(state, env);
    state.blockConcurrencyWhile(async () => {
      try {
        const raw = await state.storage.get<string>("queue");
        if (raw) {
          const data = JSON.parse(raw);
          if (data.version === STORAGE_VERSION) {
            this.branchName = data.branchName ?? DEFAULT_BRANCH_NAME;
            this.serviceTypes = data.serviceTypes ?? seedServiceTypes();
            this.counters = data.counters ?? seedCounters();
            this.tickets = new Map(data.tickets || []);
            this.settings = {
              maxWaiting: data.settings?.maxWaiting ?? DEFAULT_MAX_WAITING,
              showNamesOnBoard: data.settings?.showNamesOnBoard ?? DEFAULT_SHOW_NAMES_ON_BOARD,
            };
            this.serviceSamples =
              data.serviceSamples && typeof data.serviceSamples === "object"
                ? data.serviceSamples
                : {};
            this.lastServiceMs = typeof data.lastServiceMs === "number" ? data.lastServiceMs : null;
          } else {
            this.migrateFromLegacy(data);
          }
        }
      } catch {
        // start fresh
      }
    });
  }

  private migrateFromLegacy(data: {
    tickets?: [string, Ticket][];
    nextNumber?: number;
    nowServing?: number | null;
    settings?: QueueSettings;
    serviceSamples?: number[];
    lastServiceMs?: number | null;
  }): void {
    const legacyPrefix = "Q";
    const st = this.serviceTypes[0] ?? {
      ...DEMO_SERVICE_TYPES[0],
      nextSeq: 1,
    };
    st.prefix = legacyPrefix;
    st.id = "legacy";
    st.name = "General service";
    this.serviceTypes = [st];
    this.counters = [
      { id: "c1", label: "Counter 1", serviceTypeId: st.id, nowServingTicketId: null },
    ];
    const entries = data.tickets ?? [];
    let maxNum = 0;
    for (const [id, t] of entries) {
      const num = typeof t.number === "number" ? t.number : 1;
      maxNum = Math.max(maxNum, num);
      const display = formatTicketDisplay(legacyPrefix, num);
      const ticket: Ticket = {
        id,
        number: num,
        serviceTypeId: st.id,
        display,
        state: t.state ?? "waiting",
        createdAt: t.createdAt ?? Date.now(),
        meta: t.meta,
        calledAt: t.calledAt,
        name: t.name,
        counterId: t.state === "called" ? "c1" : undefined,
      };
      if (data.nowServing === num && ticket.state === "called") {
        this.counters[0].nowServingTicketId = id;
        ticket.counterId = "c1";
      }
      this.tickets.set(id, ticket);
    }
    st.nextSeq = Math.max(st.nextSeq, maxNum + 1, data.nextNumber ?? 1);
    if (Array.isArray(data.serviceSamples) && data.serviceSamples.length > 0) {
      this.serviceSamples[st.id] = data.serviceSamples;
    }
    this.lastServiceMs = data.lastServiceMs ?? null;
    if (data.settings) {
      this.settings = {
        maxWaiting: data.settings.maxWaiting ?? DEFAULT_MAX_WAITING,
        showNamesOnBoard: data.settings.showNamesOnBoard ?? DEFAULT_SHOW_NAMES_ON_BOARD,
      };
    }
  }

  private waitingCount(): number {
    let n = 0;
    for (const t of this.tickets.values()) if (t.state === "waiting") n++;
    return n;
  }

  private waitingForService(serviceTypeId: string): number {
    let n = 0;
    for (const t of this.tickets.values()) {
      if (t.state === "waiting" && t.serviceTypeId === serviceTypeId) n++;
    }
    return n;
  }

  private issuedForService(serviceTypeId: string): number {
    const st = this.serviceTypes.find((s) => s.id === serviceTypeId);
    return (st?.nextSeq ?? 1) - 1;
  }

  private avgServiceMsGlobal(): number | null {
    const all: number[] = [];
    for (const arr of Object.values(this.serviceSamples)) all.push(...arr);
    if (all.length === 0) return null;
    return Math.round(all.reduce((a, b) => a + b, 0) / all.length);
  }

  private stats(): QueueStats {
    const byServiceType: Record<string, ServiceTypeStats> = {};
    for (const st of this.serviceTypes) {
      const samples = this.serviceSamples[st.id] ?? [];
      const avg =
        samples.length > 0 ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length) : null;
      byServiceType[st.id] = {
        avgServiceMs: avg,
        samples: samples.length,
        waiting: this.waitingForService(st.id),
        issued: this.issuedForService(st.id),
      };
    }
    const globalAvg = this.avgServiceMsGlobal();
    let issued = 0;
    for (const st of this.serviceTypes) issued += this.issuedForService(st.id);
    const sampleCount = Object.values(this.serviceSamples).reduce((n, a) => n + a.length, 0);
    return {
      avgServiceMs: globalAvg,
      samples: sampleCount,
      lastServiceMs: this.lastServiceMs,
      issued,
      waiting: this.waitingCount(),
      byServiceType,
    };
  }

  private byIpMap(): Record<string, { ticketId: string; display: string }[]> {
    const out: Record<string, { ticketId: string; display: string }[]> = {};
    for (const t of this.tickets.values()) {
      if (t.state !== "waiting" || !t.meta?.ipHash) continue;
      if (!out[t.meta.ipHash]) out[t.meta.ipHash] = [];
      out[t.meta.ipHash].push({ ticketId: t.id, display: t.display });
    }
    return out;
  }

  private pushServiceSample(serviceTypeId: string, ms: number): void {
    if (!Number.isFinite(ms) || ms < 0 || ms > 24 * 60 * 60 * 1000) return;
    const rounded = Math.round(ms);
    if (!this.serviceSamples[serviceTypeId]) this.serviceSamples[serviceTypeId] = [];
    this.serviceSamples[serviceTypeId].push(rounded);
    if (this.serviceSamples[serviceTypeId].length > ETA_SAMPLE_WINDOW) {
      this.serviceSamples[serviceTypeId] = this.serviceSamples[serviceTypeId].slice(
        -ETA_SAMPLE_WINDOW,
      );
    }
    this.lastServiceMs = rounded;
  }

  private counterById(counterId: string): CounterState | undefined {
    return this.counters.find((c) => c.id === counterId);
  }

  private ticketDisplay(t: Ticket | undefined): string | null {
    return t?.display ?? null;
  }

  private nowServingDisplay(counter: CounterState): string | null {
    if (!counter.nowServingTicketId) return null;
    return this.ticketDisplay(this.tickets.get(counter.nowServingTicketId));
  }

  private async persist(): Promise<void> {
    try {
      await this.ctx.storage.put(
        "queue",
        JSON.stringify({
          version: STORAGE_VERSION,
          branchName: this.branchName,
          serviceTypes: this.serviceTypes,
          counters: this.counters,
          tickets: [...this.tickets.entries()],
          settings: this.settings,
          serviceSamples: this.serviceSamples,
          lastServiceMs: this.lastServiceMs,
        }),
      );
    } catch {
      // non-fatal
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const action = parts[0] || "";
    const param = parts[1];
    switch (request.method) {
      case "POST": {
        switch (action) {
          case "join": {
            let body: {
              meta?: TicketMeta;
              name?: string;
              deviceId?: string;
              serviceTypeId?: string;
            } = {};
            try {
              body = await request.json();
            } catch {
              body = {};
            }
            const meta: TicketMeta = {
              ...body.meta,
              deviceId: body.deviceId || body.meta?.deviceId,
            };
            if (meta.deviceId) {
              for (const t of this.tickets.values()) {
                if (
                  (t.state === "waiting" || t.state === "called") &&
                  t.meta?.deviceId === meta.deviceId
                ) {
                  return new Response(
                    JSON.stringify({
                      error: "This device already has an active ticket in this branch.",
                      code: "DEVICE_ALREADY_IN_QUEUE",
                      ticketId: t.id,
                      number: t.number,
                      display: t.display,
                    }),
                    { status: 409 },
                  );
                }
              }
            }
            return this.handleJoin(meta, body.name, body.serviceTypeId);
          }
          case "leave":
            return this.handleLeave(param || "");
          case "call-next":
            return this.handleCallNext(param || "");
          case "recall":
            return this.handleRecall(param || "");
          case "skip":
            return this.handleSkip(param || "");
          case "noshow":
            return this.handleNoShow(param || "");
          case "serve":
            return this.handleServe(param || "");
          case "remove":
            return this.handleRemove(param || "");
          case "reset":
            return this.handleReset();
          case "settings": {
            let max = DEFAULT_MAX_WAITING;
            let showNamesOnBoard: boolean | undefined;
            try {
              const body = await request.json<{
                maxWaiting?: number;
                showNamesOnBoard?: boolean;
              }>();
              max = Number(body?.maxWaiting);
              showNamesOnBoard = body?.showNamesOnBoard;
            } catch {
              return new Response(JSON.stringify({ error: "Invalid settings body" }), {
                status: 400,
              });
            }
            if (!Number.isFinite(max) || max < 0 || max > 10_000) {
              return new Response(JSON.stringify({ error: "maxWaiting must be 0–10000" }), {
                status: 400,
              });
            }
            return this.handleSettings(Math.floor(max), showNamesOnBoard);
          }
          default:
            return new Response(JSON.stringify({ error: "Unknown action" }), { status: 404 });
        }
      }
      case "GET": {
        if (action === "stream") return this.handleSse(request);
        if (action === "export") {
          const format = url.searchParams.get("format") || "json";
          return this.handleExport(format);
        }
        if (action === "config") {
          return Response.json({
            branchName: this.branchName,
            serviceTypes: this.serviceTypes.map(({ nextSeq: _n, ...rest }) => rest),
            counters: this.counters.map(({ nowServingTicketId: _id, ...rest }) => rest),
          });
        }
        return this.handleGetBoard();
      }
      default:
        return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
    }
  }

  private board(): QueueBoard {
    return {
      branchName: this.branchName,
      serviceTypes: this.serviceTypes.map((s) => ({ ...s })),
      counters: this.counters.map((c) => ({ ...c })),
      tickets: [...this.tickets.values()],
      settings: { ...this.settings },
      waitingCount: this.waitingCount(),
      stats: this.stats(),
      byIp: this.byIpMap(),
    };
  }

  private csvEscape(v: unknown): string {
    const s = v == null ? "" : String(v);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  private handleExport(format: string): Response {
    const rows = [...this.tickets.values()].sort((a, b) => a.createdAt - b.createdAt);
    const header = [
      "display",
      "serviceTypeId",
      "name",
      "state",
      "counterId",
      "country",
      "city",
      "language",
      "ipHash",
    ];

    if (format === "csv") {
      const lines = [header.join(",")];
      for (const t of rows) {
        lines.push(
          [
            t.display,
            t.serviceTypeId,
            t.name || "",
            t.state,
            t.counterId || "",
            t.meta?.country || "",
            t.meta?.city || "",
            t.meta?.language || "",
            t.meta?.ipHash || "",
          ]
            .map((v) => this.csvEscape(v))
            .join(","),
        );
      }
      return new Response(lines.join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="branch-export.csv"`,
        },
      });
    }

    if (format === "markdown" || format === "md") {
      const lines = [
        `# Branch export`,
        ``,
        `Branch: ${this.branchName}`,
        `Waiting: ${this.waitingCount()}`,
        ``,
        `| Ticket | Service | Name | State | Counter |`,
        `|--------|---------|------|-------|---------|`,
      ];
      for (const t of rows) {
        lines.push(
          `| ${t.display} | ${t.serviceTypeId} | ${t.name || ""} | ${t.state} | ${t.counterId || ""} |`,
        );
      }
      return new Response(lines.join("\n"), {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="branch-export.md"`,
        },
      });
    }

    return Response.json({
      branchName: this.branchName,
      waiting: this.waitingCount(),
      counters: this.counters,
      tickets: rows,
    });
  }

  private async handleJoin(
    meta?: TicketMeta,
    name?: string,
    serviceTypeId?: string,
  ): Promise<Response> {
    const waiting = this.waitingCount();
    if (waiting >= this.settings.maxWaiting) {
      return new Response(
        JSON.stringify({
          error: `Branch waiting area is full (${waiting}/${this.settings.maxWaiting}). Try again later.`,
          code: "QUEUE_FULL",
        }),
        { status: 409 },
      );
    }

    const typeId = serviceTypeId || DEMO_SERVICE_TYPES[0].id;
    const st = this.serviceTypes.find((s) => s.id === typeId);
    if (!st) {
      return new Response(JSON.stringify({ error: "Unknown service type." }), { status: 400 });
    }

    const ipHash = meta?.ipHash;
    let duplicateTicketId: string | null = null;
    if (ipHash) {
      for (const t of this.tickets.values()) {
        if (t.state === "waiting" && t.meta?.ipHash === ipHash && t.serviceTypeId === typeId) {
          duplicateTicketId = t.id;
          break;
        }
      }
    }

    const seq = st.nextSeq++;
    const ticketId = crypto.randomUUID();
    const ticket: Ticket = {
      id: ticketId,
      number: seq,
      serviceTypeId: st.id,
      display: formatTicketDisplay(st.prefix, seq),
      state: "waiting",
      createdAt: Date.now(),
      meta,
      name: name?.trim().slice(0, 40) || undefined,
    };
    this.tickets.set(ticketId, ticket);
    await this.persist();
    this.broadcast({ event: "join", data: ticket });
    return Response.json({
      ...ticket,
      duplicateFromSameIp: duplicateTicketId ? duplicateTicketId !== ticketId : false,
      existingTicketId: duplicateTicketId,
    });
  }

  private async handleLeave(ticketId: string): Promise<Response> {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
    }
    ticket.state = "left";
    if (ticket.counterId) {
      const counter = this.counterById(ticket.counterId);
      if (counter?.nowServingTicketId === ticketId) counter.nowServingTicketId = null;
    }
    await this.persist();
    this.broadcast({ event: "leave", data: { ticketId, display: ticket.display } });
    return Response.json({ ok: true });
  }

  private samplePreviousAtCounter(counter: CounterState, now: number): void {
    if (!counter.nowServingTicketId) return;
    const prev = this.tickets.get(counter.nowServingTicketId);
    if (prev?.state === "called" && prev.calledAt != null) {
      this.pushServiceSample(prev.serviceTypeId, now - prev.calledAt);
    }
  }

  private async handleCallNext(counterId: string): Promise<Response> {
    if (!counterId) {
      return new Response(JSON.stringify({ error: "counterId is required" }), { status: 400 });
    }
    const counter = this.counterById(counterId);
    if (!counter) {
      return new Response(JSON.stringify({ error: "Unknown counter" }), { status: 404 });
    }

    const now = Date.now();
    this.samplePreviousAtCounter(counter, now);

    const waiting = [...this.tickets.values()]
      .filter((t) => t.state === "waiting" && t.serviceTypeId === counter.serviceTypeId)
      .sort((a, b) => a.number - b.number)[0];

    if (!waiting) {
      return Response.json(null);
    }

    waiting.state = "called";
    waiting.calledAt = now;
    waiting.counterId = counterId;
    counter.nowServingTicketId = waiting.id;

    await this.persist();
    const payload = {
      ticketId: waiting.id,
      display: waiting.display,
      number: waiting.number,
      serviceTypeId: waiting.serviceTypeId,
      counterId,
      counterLabel: counter.label,
      nowServing: this.nowServingDisplay(counter),
      calledAt: waiting.calledAt,
      stats: this.stats(),
    };
    this.broadcast({ event: "call", data: payload });
    return Response.json({ ...waiting, ...payload });
  }

  private async handleRecall(counterId: string): Promise<Response> {
    const counter = this.counterById(counterId);
    if (!counter?.nowServingTicketId) {
      return new Response(JSON.stringify({ error: "No ticket at this counter" }), { status: 404 });
    }
    const ticket = this.tickets.get(counter.nowServingTicketId);
    if (ticket?.state !== "called") {
      return new Response(JSON.stringify({ error: "No active call at this counter" }), {
        status: 409,
      });
    }
    const payload = {
      ticketId: ticket.id,
      display: ticket.display,
      counterId,
      counterLabel: counter.label,
      recalled: true,
      calledAt: ticket.calledAt,
    };
    this.broadcast({ event: "recall", data: payload });
    return Response.json({ ok: true, ...payload });
  }

  private async handleSkip(ticketId: string): Promise<Response> {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
    }
    ticket.state = "skipped";
    if (ticket.counterId) {
      const counter = this.counterById(ticket.counterId);
      if (counter?.nowServingTicketId === ticketId) counter.nowServingTicketId = null;
    }
    await this.persist();
    this.broadcast({ event: "skip", data: { ticketId, display: ticket.display } });
    return Response.json({ ok: true });
  }

  private async handleNoShow(ticketId: string): Promise<Response> {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
    }
    if (ticket.state !== "called") {
      return new Response(JSON.stringify({ error: "Ticket is not at a counter" }), { status: 409 });
    }
    ticket.state = "skipped";
    if (ticket.counterId) {
      const counter = this.counterById(ticket.counterId);
      if (counter?.nowServingTicketId === ticketId) counter.nowServingTicketId = null;
    }
    await this.persist();
    this.broadcast({
      event: "noshow",
      data: { ticketId, display: ticket.display, counterId: ticket.counterId },
    });
    return Response.json({ ok: true });
  }

  private async handleServe(ticketId: string): Promise<Response> {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
    }
    if (ticket.state !== "called" && ticket.state !== "waiting") {
      return new Response(JSON.stringify({ error: "Ticket is not active" }), { status: 409 });
    }
    const now = Date.now();
    if (ticket.counterId) {
      const counter = this.counterById(ticket.counterId);
      if (counter?.nowServingTicketId === ticketId) {
        if (ticket.calledAt != null) {
          this.pushServiceSample(ticket.serviceTypeId, now - ticket.calledAt);
        }
        counter.nowServingTicketId = null;
      }
    }
    ticket.state = "served";
    await this.persist();
    this.broadcast({
      event: "serve",
      data: {
        ticketId,
        display: ticket.display,
        counterId: ticket.counterId ?? null,
        waitingCount: this.waitingCount(),
        stats: this.stats(),
      },
    });
    return Response.json({ ok: true });
  }

  private async handleRemove(ticketId: string): Promise<Response> {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404 });
    }
    ticket.state = "removed";
    if (ticket.counterId) {
      const counter = this.counterById(ticket.counterId);
      if (counter?.nowServingTicketId === ticketId) counter.nowServingTicketId = null;
    }
    await this.persist();
    this.broadcast({ event: "remove", data: { ticketId, display: ticket.display } });
    return Response.json({ ok: true });
  }

  private async handleReset(): Promise<Response> {
    this.tickets.clear();
    this.serviceTypes = seedServiceTypes();
    this.counters = seedCounters();
    this.serviceSamples = {};
    this.lastServiceMs = null;
    await this.persist();
    this.broadcast({ event: "reset", data: {} });
    return Response.json({ ok: true });
  }

  private async handleSettings(maxWaiting: number, showNamesOnBoard?: boolean): Promise<Response> {
    this.settings.maxWaiting = maxWaiting;
    if (typeof showNamesOnBoard === "boolean") {
      this.settings.showNamesOnBoard = showNamesOnBoard;
    }
    await this.persist();
    this.broadcast({ event: "settings", data: { ...this.settings } });
    return Response.json({ ok: true, settings: this.settings });
  }

  private async handleGetBoard(): Promise<Response> {
    return Response.json(this.board());
  }

  private async handleSse(request: Request): Promise<Response> {
    const { readable, writable } = new TransformStream<Uint8Array>();
    const writer = writable.getWriter();
    this.subscribers.add(writer);

    const init = `data: ${JSON.stringify({ event: "snapshot", data: this.board() })}\n\n`;
    writer.write(new TextEncoder().encode(init));

    const signal = (request as Request & { signal?: AbortSignal }).signal;
    if (signal) {
      signal.addEventListener("abort", () => {
        this.subscribers.delete(writer);
        try {
          writer.close();
        } catch {
          // ignore
        }
      });
    }

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  }

  private broadcast(event: QueueEvent): void {
    const message = `data: ${JSON.stringify(event)}\n\n`;
    const encoded = new TextEncoder().encode(message);
    for (const writer of this.subscribers) {
      try {
        writer.write(encoded);
      } catch {
        this.subscribers.delete(writer);
      }
    }
  }
}

/** Position in line for a waiting ticket (1-based among same service type). */
export function queuePosition(board: QueueBoard, ticket: Ticket): number | null {
  if (ticket.state !== "waiting") return null;
  const waiting = board.tickets
    .filter((t) => t.state === "waiting" && t.serviceTypeId === ticket.serviceTypeId)
    .sort((a, b) => a.number - b.number);
  const idx = waiting.findIndex((t) => t.id === ticket.id);
  return idx >= 0 ? idx + 1 : null;
}

export function estimatedWaitMs(board: QueueBoard, ticket: Ticket): number | null {
  const pos = queuePosition(board, ticket);
  if (pos == null || pos <= 0) return null;
  const stStats = board.stats.byServiceType[ticket.serviceTypeId];
  const avg = stStats?.avgServiceMs ?? board.stats.avgServiceMs;
  if (avg == null) return null;
  return pos * avg;
}
