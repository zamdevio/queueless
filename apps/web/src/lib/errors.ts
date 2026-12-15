import type { MessageKey, Vars } from "../i18n/translate";
import { ApiError } from "./api";

/**
 * Worker errors arrive as English text plus a stable `code`. The client shows its own translation
 * for the code, so the server never needs to know the visitor's language (and never learns it).
 */
const CODE_KEYS: Record<string, MessageKey> = {
  network: "err.network",
  internal: "err.generic",
  summary: "err.summary",
  unknown_branch: "err.unknown_branch",
  unknown_service: "err.unknown_service",
  paused: "err.paused",
  queue_full: "err.queue_full",
  ticket_not_found: "err.ticket_not_found",
  not_cancellable: "err.not_cancellable",
  counter_idle: "err.counter_idle",
  counter_closed: "err.counter_closed",
  counter_busy: "err.counter_busy",
  not_requeueable: "err.not_requeueable",
  rate_limited: "err.rate_limited",
  no_ticket: "err.no_ticket",
  not_signed_in: "err.not_signed_in",
  wrong_pin: "err.wrong_pin",
  bad_pin_format: "err.bad_pin_format",
  pin_not_configured: "err.pin_not_configured",
  session_not_configured: "err.session_not_configured",
  not_found: "err.not_found",
  origin_not_allowed: "err.origin_not_allowed",
  // Malformed requests the UI never sends itself.
  bad_json: "err.badRequest",
  bad_channel: "err.badRequest",
  bad_action: "err.badRequest",
  bad_request_id: "err.badRequest",
  too_large: "err.badRequest",
};

export interface UiError {
  key: MessageKey;
  vars?: Vars;
}

export function errorCodeKey(code: string): MessageKey | undefined {
  return Object.hasOwn(CODE_KEYS, code) ? CODE_KEYS[code] : undefined;
}

/** Turns any thrown value into a translatable error. Unknown codes fall back to a generic message. */
export function toUiError(e: unknown): UiError {
  if (e instanceof ApiError) {
    const key = errorCodeKey(e.code);
    if (key) return { key };
    if (e.status > 0) return { key: "err.requestFailed", vars: { status: e.status } };
  }
  return { key: "err.generic" };
}
