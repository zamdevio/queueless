import { dayKey } from "@queueless/core";
import type { Env } from "../env";
import { hmac, toBase64Url } from "./crypto";

function rateSecret(env: Env): string {
  return env.RATE_LIMIT_SECRET || env.SESSION_SECRET || env.OPERATOR_PIN || "queueless-local-dev-only";
}

/**
 * Turns a client IP into a short pseudonym that is only useful for today's rate limiting:
 *   dayKey  = HMAC(secret, "ql-rl:" + YYYY-MM-DD)
 *   id      = HMAC(dayKey, ip)  (first 128 bits)
 * Without the secret the IPv4 space cannot be brute-forced back from the id, and because the
 * key rotates every day the same network cannot be linked across days. The raw IP is never
 * stored or logged; it only exists in memory for the duration of the request.
 */
export async function anonymizeIp(env: Env, ip: string, now = Date.now()): Promise<string> {
  const dk = await hmac(rateSecret(env), `ql-rl:${dayKey(now, 480)}`);
  return toBase64Url((await hmac(dk, ip)).slice(0, 16));
}

export function clientIp(headers: Headers): string {
  return headers.get("CF-Connecting-IP") || "local";
}
