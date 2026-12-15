/** A service a citizen can queue for. The prefix becomes the first letter of the ticket. */
export interface ServiceDef {
  id: string;
  prefix: string;
  name: string;
  description: string;
  /** Used for the ETA until real service times have been recorded today. */
  defaultServiceSec: number;
}

export interface CounterDef {
  id: number;
  name: string;
  /** Service ids this counter handles, in no particular order. */
  services: string[];
}

export interface BranchConfig {
  id: string;
  name: string;
  /** Fixed UTC offset in minutes used for "end of day" (Malaysia = +480, no DST). */
  utcOffsetMinutes: number;
  services: ServiceDef[];
  counters: CounterDef[];
  maxWaitingPerService: number;
}

export type TicketStatus = "waiting" | "called" | "served" | "no_show" | "cancelled";

/**
 * Server-side ticket record. There is deliberately no name, phone, IP or device field:
 * the only link to a citizen is the SHA-256 hash of a random token that lives on their phone.
 */
export interface Ticket {
  seq: number;
  number: string;
  serviceId: string;
  status: TicketStatus;
  tokenHash: string;
  joinedAt: number;
  calledAt?: number;
  counterId?: number;
  recalls: number;
  finishedAt?: number;
  /** How the ticket was taken: own phone (QR) or the assisted-join tablet. Not personal data. */
  channel: JoinChannel;
  /** ETA shown at join, rounded up to 5 min as the citizen saw it (plan outcome O3). Null when no counter was open. */
  etaAtJoinSec?: number | null;
}

export type JoinChannel = "phone" | "kiosk";

export interface CallRecord {
  number: string;
  counterId: number;
  at: number;
}

/** Aggregate counts for one day. Holds no ticket-level data and nothing about any person. */
export interface DailyAggregate {
  day: string;
  issued: number;
  byChannel: Record<JoinChannel, number>;
  served: number;
  noShow: number;
  cancelled: number;
  called: number;
  /** Mean join-to-call wait in seconds over tickets that were called, or null. */
  avgWaitSec: number | null;
  avgServiceSec: number | null;
  /** Plan O3: called tickets that had an ETA at join, and how many of them were called within 10 min of it. */
  etaChecked: number;
  etaWithin10Min: number;
  byService: Record<string, { issued: number; served: number; noShow: number; cancelled: number }>;
}

export interface CounterState {
  open: boolean;
  currentSeq: number | null;
}

export interface QueueState {
  branchId: string;
  day: string;
  version: number;
  nextSeq: number;
  /** Next ticket number per service (A001, A002 ...). Resets with the day. */
  nextNumber: Record<string, number>;
  tickets: Ticket[];
  counters: Record<string, CounterState>;
  /** Recent service durations in seconds per service (rolling window). */
  samples: Record<string, number[]>;
  /** requestId -> cached result, so a retried or double-tapped action is applied once. */
  idempotency: Record<string, { at: number; result: ActionResult }>;
  /** Last calls (and recalls) for the board, newest first, max 5. */
  calls: CallRecord[];
  /** Supervisor switched the hall to the paper-ticket fallback. */
  fallback: boolean;
}

/* ---------- public, identity-free views ---------- */

export interface CounterSnapshot {
  id: number;
  name: string;
  services: string[];
  open: boolean;
  current: { number: string; serviceId: string; calledAt: number; recalls: number } | null;
}

export interface ServiceSnapshot {
  id: string;
  prefix: string;
  name: string;
  description: string;
  avgServiceSec: number;
  samples: number;
  /** Waiting ticket numbers in call order. Numbers only, never identities. */
  waiting: string[];
}

export interface RecentOutcome {
  number: string;
  serviceId: string;
  outcome: "served" | "no_show" | "cancelled";
  counterId?: number;
  at: number;
}

export interface BoardSnapshot {
  branchId: string;
  branchName: string;
  day: string;
  version: number;
  serverTime: number;
  services: ServiceSnapshot[];
  counters: CounterSnapshot[];
  recent: RecentOutcome[];
  lastCalls: CallRecord[];
  fallback: boolean;
}

export interface PublicTicket {
  number: string;
  serviceId: string;
  status: TicketStatus;
  joinedAt: number;
  counterId?: number;
}

export type OperatorAction =
  | { type: "call_next"; counterId: number }
  | { type: "recall"; counterId: number }
  | { type: "complete"; counterId: number; number: string }
  | { type: "no_show"; counterId: number; number: string }
  | { type: "skip"; counterId: number; number: string }
  | { type: "requeue"; number: string }
  | { type: "set_fallback"; on: boolean }
  | { type: "set_open"; counterId: number; open: boolean };

export interface ActionResult {
  ok: true;
  action: OperatorAction["type"];
  ticket: PublicTicket | null;
  /** True when the action was a repeat (same requestId, or counter already busy) and changed nothing. */
  repeated: boolean;
}
