import type { BranchConfig, OperatorAction } from "./types";

const BRANCH_ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
const TICKET_NUMBER = /^[A-Z][0-9]{3,4}$/;
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const PIN = /^[0-9]{4,8}$/;
/** 32 random bytes, base64url without padding. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const isBranchId = (v: unknown): v is string => typeof v === "string" && BRANCH_ID.test(v);
export const isTicketNumber = (v: unknown): v is string => typeof v === "string" && TICKET_NUMBER.test(v);
export const isRequestId = (v: unknown): v is string => typeof v === "string" && REQUEST_ID.test(v);
export const isPin = (v: unknown): v is string => typeof v === "string" && PIN.test(v);
export const isTicketToken = (v: unknown): v is string => typeof v === "string" && TOKEN.test(v);

export const isChannel = (v: unknown): v is "phone" | "kiosk" => v === "phone" || v === "kiosk";

export function isServiceId(config: BranchConfig, v: unknown): v is string {
  return typeof v === "string" && config.services.some((s) => s.id === v);
}

export function isCounterId(config: BranchConfig, v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && config.counters.some((c) => c.id === v);
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/** Strict parser for the operator action body. Unknown fields are ignored, wrong types rejected. */
export function parseOperatorAction(config: BranchConfig, body: unknown): Parsed<OperatorAction> {
  if (typeof body !== "object" || body === null) return { ok: false, error: "Body must be a JSON object." };
  const b = body as Record<string, unknown>;
  const type = b.type;
  const needCounter = (): Parsed<number> =>
    isCounterId(config, b.counterId) ? { ok: true, value: b.counterId } : { ok: false, error: "Unknown counterId." };
  const needNumber = (): Parsed<string> =>
    isTicketNumber(b.number) ? { ok: true, value: b.number } : { ok: false, error: "Invalid ticket number." };

  switch (type) {
    case "call_next":
    case "recall": {
      const c = needCounter();
      return c.ok ? { ok: true, value: { type, counterId: c.value } } : c;
    }
    case "complete":
    case "no_show":
    case "skip": {
      const c = needCounter();
      if (!c.ok) return c;
      const n = needNumber();
      return n.ok ? { ok: true, value: { type, counterId: c.value, number: n.value } } : n;
    }
    case "requeue": {
      const n = needNumber();
      return n.ok ? { ok: true, value: { type, number: n.value } } : n;
    }
    case "set_open": {
      const c = needCounter();
      if (!c.ok) return c;
      if (typeof b.open !== "boolean") return { ok: false, error: "open must be a boolean." };
      return { ok: true, value: { type, counterId: c.value, open: b.open } };
    }
    case "set_fallback": {
      if (typeof b.on !== "boolean") return { ok: false, error: "on must be a boolean." };
      return { ok: true, value: { type, on: b.on } };
    }
    default:
      return { ok: false, error: "Unknown action type." };
  }
}
