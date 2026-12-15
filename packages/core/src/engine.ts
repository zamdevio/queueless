import { dayKey } from "./day";
import { addSample, rollingAverageSec, roundUpTo5Min } from "./eta";
import { describeTicket } from "./status";
import type {
  ActionResult,
  BoardSnapshot,
  BranchConfig,
  DailyAggregate,
  JoinChannel,
  OperatorAction,
  PublicTicket,
  QueueState,
  RecentOutcome,
  Ticket,
} from "./types";

/** How long a requestId is remembered for de-duplication. */
export const IDEMPOTENCY_TTL_MS = 10 * 60_000;
/** Plan AC6: the officer can mark No-show after this many recalls. */
export const RECALLS_BEFORE_NO_SHOW = 2;
const RECENT_LIMIT = 12;
const CALLS_LIMIT = 5;

export type QueueErrorCode =
  | "unknown_service"
  | "queue_full"
  | "paused"
  | "ticket_not_found"
  | "not_cancellable"
  | "counter_closed"
  | "counter_idle"
  | "counter_busy"
  | "not_current"
  | "recall_first"
  | "not_requeueable";

const STATUS: Record<QueueErrorCode, 400 | 404 | 409> = {
  unknown_service: 400,
  queue_full: 409,
  paused: 409,
  ticket_not_found: 404,
  not_cancellable: 409,
  counter_closed: 409,
  counter_idle: 409,
  counter_busy: 409,
  not_current: 409,
  recall_first: 409,
  not_requeueable: 409,
};

export class QueueError extends Error {
  readonly code: QueueErrorCode;
  readonly status: 400 | 404 | 409;
  constructor(code: QueueErrorCode, message: string) {
    super(message);
    this.code = code;
    this.status = STATUS[code];
  }
}

export function createState(config: BranchConfig, now: number): QueueState {
  const counters: QueueState["counters"] = {};
  for (const c of config.counters) counters[String(c.id)] = { open: true, currentSeq: null };
  const nextNumber: Record<string, number> = {};
  const samples: Record<string, number[]> = {};
  for (const s of config.services) {
    nextNumber[s.id] = 1;
    samples[s.id] = [];
  }
  return {
    branchId: config.id,
    day: dayKey(now, config.utcOffsetMinutes),
    version: 1,
    nextSeq: 1,
    nextNumber,
    tickets: [],
    counters,
    samples,
    idempotency: {},
    calls: [],
    fallback: false,
  };
}

/** Returns a fresh state when the local day has changed: yesterday's queue is gone entirely. */
export function rollover(state: QueueState, config: BranchConfig, now: number): QueueState {
  if (state.day === dayKey(now, config.utcOffsetMinutes)) return state;
  const fresh = createState(config, now);
  fresh.version = state.version + 1;
  return fresh;
}

export function formatTicketNumber(prefix: string, n: number): string {
  return `${prefix}${String(n).padStart(3, "0")}`;
}

export function toPublicTicket(t: Ticket): PublicTicket {
  return {
    number: t.number,
    serviceId: t.serviceId,
    status: t.status,
    joinedAt: t.joinedAt,
    ...(t.counterId !== undefined ? { counterId: t.counterId } : {}),
  };
}

export function findByTokenHash(state: QueueState, tokenHash: string): Ticket | undefined {
  return state.tickets.find((t) => t.tokenHash === tokenHash);
}

function findByNumber(state: QueueState, number: string): Ticket {
  const t = state.tickets.find((x) => x.number === number);
  if (!t) throw new QueueError("ticket_not_found", "No ticket with that number today.");
  return t;
}

export function joinQueue(
  state: QueueState,
  config: BranchConfig,
  serviceId: string,
  tokenHash: string,
  now: number,
  channel: JoinChannel = "phone",
): Ticket {
  const service = config.services.find((s) => s.id === serviceId);
  if (!service) throw new QueueError("unknown_service", "Unknown service.");
  if (state.fallback) throw new QueueError("paused", "The digital queue is paused. Please take a paper number.");
  const waiting = state.tickets.filter((t) => t.serviceId === serviceId && t.status === "waiting");
  if (waiting.length >= config.maxWaitingPerService) {
    throw new QueueError("queue_full", "This service line is full right now. Please ask staff.");
  }
  const n = state.nextNumber[serviceId] ?? 1;
  state.nextNumber[serviceId] = n + 1;
  const ticket: Ticket = {
    seq: state.nextSeq++,
    number: formatTicketNumber(service.prefix, n),
    serviceId,
    status: "waiting",
    tokenHash,
    joinedAt: now,
    recalls: 0,
    channel,
  };
  state.tickets.push(ticket);
  state.version++;
  // Remember the ETA exactly as the phone shows it, so the daily aggregate can measure accuracy (O3).
  const view = describeTicket(toSnapshot(state, config, now), ticket.number, serviceId);
  ticket.etaAtJoinSec = view.state === "waiting" ? shownEtaSec(view.etaSec) : null;
  return ticket;
}

export function cancelTicket(state: QueueState, tokenHash: string, now: number): Ticket {
  const t = findByTokenHash(state, tokenHash);
  if (!t) throw new QueueError("ticket_not_found", "Ticket not found. It may have expired.");
  if (t.status === "cancelled") return t;
  if (t.status !== "waiting") {
    throw new QueueError("not_cancellable", "This ticket has already been called.");
  }
  t.status = "cancelled";
  t.finishedAt = now;
  state.version++;
  return t;
}

function pruneIdempotency(state: QueueState, now: number): void {
  for (const [id, entry] of Object.entries(state.idempotency)) {
    if (now - entry.at > IDEMPOTENCY_TTL_MS) delete state.idempotency[id];
  }
}

/**
 * Applies one operator action. Safe to retry:
 *  - the same requestId returns the first result without re-applying it;
 *  - "call next" on a counter that already has a called ticket returns that ticket
 *    instead of calling another one, so a double tap can never skip a citizen.
 */
export function applyAction(
  state: QueueState,
  config: BranchConfig,
  action: OperatorAction,
  requestId: string | undefined,
  now: number,
): ActionResult {
  pruneIdempotency(state, now);
  if (requestId) {
    const cached = state.idempotency[requestId];
    if (cached) return { ...cached.result, repeated: true };
  }
  const result = apply(state, config, action, now);
  if (requestId) state.idempotency[requestId] = { at: now, result };
  return result;
}

function counterOf(state: QueueState, counterId: number) {
  const c = state.counters[String(counterId)];
  if (!c) throw new QueueError("counter_idle", "Unknown counter.");
  return c;
}

function logCall(state: QueueState, t: Ticket, counterId: number, now: number) {
  // A recall moves the ticket back to the top instead of listing it twice.
  const others = state.calls.filter((c) => c.number !== t.number);
  state.calls = [{ number: t.number, counterId, at: now }, ...others].slice(0, CALLS_LIMIT);
}

function currentAt(state: QueueState, counterId: number, number: string): Ticket {
  const counter = counterOf(state, counterId);
  const t = findByNumber(state, number);
  if (counter.currentSeq !== t.seq || t.status !== "called") {
    throw new QueueError("not_current", `${t.number} is not the ticket being served at this counter.`);
  }
  return t;
}

function apply(state: QueueState, config: BranchConfig, action: OperatorAction, now: number): ActionResult {
  const done = (ticket: Ticket | null, repeated = false): ActionResult => ({
    ok: true,
    action: action.type,
    ticket: ticket ? toPublicTicket(ticket) : null,
    repeated,
  });

  switch (action.type) {
    case "call_next": {
      const counter = counterOf(state, action.counterId);
      if (!counter.open) throw new QueueError("counter_closed", "Open the counter before calling.");
      if (counter.currentSeq !== null) {
        const current = state.tickets.find((t) => t.seq === counter.currentSeq);
        if (current && current.status === "called") return done(current, true);
      }
      const def = config.counters.find((c) => c.id === action.counterId);
      const services = new Set(def?.services ?? []);
      let next: Ticket | undefined;
      for (const t of state.tickets) {
        if (t.status !== "waiting" || !services.has(t.serviceId)) continue;
        if (!next || t.seq < next.seq) next = t;
      }
      if (!next) return done(null);
      next.status = "called";
      next.calledAt = now;
      next.counterId = action.counterId;
      counter.currentSeq = next.seq;
      logCall(state, next, action.counterId, now);
      state.version++;
      return done(next);
    }
    case "recall": {
      const counter = counterOf(state, action.counterId);
      const current = state.tickets.find((t) => t.seq === counter.currentSeq);
      if (!current) throw new QueueError("counter_idle", "No ticket is being called at this counter.");
      current.recalls++;
      logCall(state, current, action.counterId, now);
      state.version++;
      return done(current);
    }
    case "complete":
    case "no_show": {
      const target = action.type === "complete" ? "served" : "no_show";
      const existing = findByNumber(state, action.number);
      if (existing.status === target && existing.counterId === action.counterId) return done(existing, true);
      const t = currentAt(state, action.counterId, action.number);
      if (target === "no_show" && t.recalls < RECALLS_BEFORE_NO_SHOW) {
        throw new QueueError(
          "recall_first",
          `Recall ${t.number} at least ${RECALLS_BEFORE_NO_SHOW} times before marking a no-show.`,
        );
      }
      t.status = target;
      t.finishedAt = now;
      counterOf(state, action.counterId).currentSeq = null;
      if (target === "served" && t.calledAt !== undefined) {
        state.samples[t.serviceId] = addSample(state.samples[t.serviceId] ?? [], (now - t.calledAt) / 1000);
      }
      state.version++;
      return done(t);
    }
    case "skip": {
      // Citizen stepped away: send the ticket to the back of its service line and free the counter.
      const t = currentAt(state, action.counterId, action.number);
      counterOf(state, action.counterId).currentSeq = null;
      t.status = "waiting";
      t.seq = state.nextSeq++;
      t.recalls = 0;
      delete t.calledAt;
      delete t.counterId;
      state.version++;
      return done(t);
    }
    case "requeue": {
      const t = findByNumber(state, action.number);
      if (t.status === "waiting") return done(t, true);
      if (t.status !== "no_show") throw new QueueError("not_requeueable", "Only missed tickets can be requeued.");
      t.status = "waiting";
      t.recalls = 0;
      delete t.calledAt;
      delete t.counterId;
      delete t.finishedAt;
      state.version++;
      return done(t);
    }
    case "set_open": {
      const counter = counterOf(state, action.counterId);
      if (counter.open === action.open) return done(null, true);
      if (!action.open && counter.currentSeq !== null) {
        throw new QueueError("counter_busy", "Finish the current ticket before closing the counter.");
      }
      counter.open = action.open;
      state.version++;
      return done(null);
    }
    case "set_fallback": {
      if (state.fallback === action.on) return done(null, true);
      state.fallback = action.on;
      state.version++;
      return done(null);
    }
  }
}

const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

/** Day totals for the supervisor summary and the plan's outcome measures (O1-O4). Counts only. */
/** The ETA in seconds as formatEta displays it: 0 means "you're next", otherwise rounded up to 5 min. */
function shownEtaSec(etaSec: number | null): number | null {
  if (etaSec === null) return null;
  return etaSec <= 0 ? 0 : roundUpTo5Min(etaSec) * 60;
}

/** Plan O3: a ticket counts as accurate when called within 10 minutes of the ETA shown at join. */
const ETA_TOLERANCE_SEC = 10 * 60;

export function aggregate(state: QueueState, config: BranchConfig): DailyAggregate {
  const byService: DailyAggregate["byService"] = {};
  for (const s of config.services) byService[s.id] = { issued: 0, served: 0, noShow: 0, cancelled: 0 };
  const waits: number[] = [];
  const services: number[] = [];
  const agg: DailyAggregate = {
    day: state.day,
    issued: state.tickets.length,
    byChannel: { phone: 0, kiosk: 0 },
    served: 0,
    noShow: 0,
    cancelled: 0,
    called: 0,
    avgWaitSec: null,
    avgServiceSec: null,
    etaChecked: 0,
    etaWithin10Min: 0,
    byService,
  };
  for (const t of state.tickets) {
    agg.byChannel[t.channel] = (agg.byChannel[t.channel] ?? 0) + 1;
    const s = byService[t.serviceId];
    if (s) s.issued++;
    if (t.calledAt !== undefined || t.status === "served" || t.status === "no_show") agg.called++;
    if (t.calledAt !== undefined) {
      const waited = (t.calledAt - t.joinedAt) / 1000;
      waits.push(waited);
      if (typeof t.etaAtJoinSec === "number") {
        agg.etaChecked++;
        if (Math.abs(waited - t.etaAtJoinSec) <= ETA_TOLERANCE_SEC) agg.etaWithin10Min++;
      }
    }
    if (t.status === "served") {
      agg.served++;
      if (s) s.served++;
      if (t.calledAt !== undefined && t.finishedAt !== undefined) services.push((t.finishedAt - t.calledAt) / 1000);
    } else if (t.status === "no_show") {
      agg.noShow++;
      if (s) s.noShow++;
    } else if (t.status === "cancelled") {
      agg.cancelled++;
      if (s) s.cancelled++;
    }
  }
  agg.avgWaitSec = mean(waits);
  agg.avgServiceSec = mean(services);
  return agg;
}

export function aggregatesToCsv(rows: DailyAggregate[]): string {
  const header = [
    "day",
    "issued",
    "phone",
    "kiosk",
    "called",
    "served",
    "no_show",
    "cancelled",
    "avg_wait_sec",
    "avg_service_sec",
    "eta_checked",
    "eta_within_10min",
  ];
  const lines = rows.map((a) =>
    [
      a.day,
      a.issued,
      a.byChannel.phone,
      a.byChannel.kiosk,
      a.called,
      a.served,
      a.noShow,
      a.cancelled,
      a.avgWaitSec ?? "",
      a.avgServiceSec ?? "",
      a.etaChecked ?? "",
      a.etaWithin10Min ?? "",
    ].join(","),
  );
  return `${[header.join(","), ...lines].join("\n")}\n`;
}

export function toSnapshot(state: QueueState, config: BranchConfig, now: number): BoardSnapshot {
  const bySeq = new Map(state.tickets.map((t) => [t.seq, t]));
  const recent: RecentOutcome[] = state.tickets
    .filter((t) => t.status === "served" || t.status === "no_show" || t.status === "cancelled")
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
    .slice(0, RECENT_LIMIT)
    .map((t) => ({
      number: t.number,
      serviceId: t.serviceId,
      outcome: t.status as RecentOutcome["outcome"],
      ...(t.counterId !== undefined ? { counterId: t.counterId } : {}),
      at: t.finishedAt ?? now,
    }));

  return {
    branchId: config.id,
    branchName: config.name,
    day: state.day,
    version: state.version,
    serverTime: now,
    services: config.services.map((s) => {
      const samples = state.samples[s.id] ?? [];
      return {
        id: s.id,
        prefix: s.prefix,
        name: s.name,
        description: s.description,
        avgServiceSec: rollingAverageSec(samples, s.defaultServiceSec),
        samples: samples.length,
        waiting: state.tickets
          .filter((t) => t.serviceId === s.id && t.status === "waiting")
          .sort((a, b) => a.seq - b.seq)
          .map((t) => t.number),
      };
    }),
    counters: config.counters.map((c) => {
      const st = state.counters[String(c.id)] ?? { open: false, currentSeq: null };
      const cur = st.currentSeq !== null ? bySeq.get(st.currentSeq) : undefined;
      return {
        id: c.id,
        name: c.name,
        services: [...c.services],
        open: st.open,
        current:
          cur && cur.status === "called"
            ? { number: cur.number, serviceId: cur.serviceId, calledAt: cur.calledAt ?? now, recalls: cur.recalls }
            : null,
      };
    }),
    recent,
    lastCalls: [...(state.calls ?? [])],
    fallback: Boolean(state.fallback),
  };
}
