import type { Env } from "../env";
import { fromBase64Url, hmac, timingSafeEqual, toBase64Url } from "./crypto";

/** Operator sessions are short (plan section 1.5): 4 hours, one half-day shift. */
export const SESSION_TTL_MS = 4 * 60 * 60 * 1000;

interface SessionPayload {
  b: string;
  exp: number;
  n: string;
}

async function sessionKey(env: Env): Promise<Uint8Array | null> {
  if (env.SESSION_SECRET) return new TextEncoder().encode(env.SESSION_SECRET);
  // Fallback for an existing deployment that only has the PIN secret set.
  const material = env.OPERATOR_PIN_HASHES || env.OPERATOR_PIN;
  return material ? hmac("queueless-session-fallback-v1", material) : null;
}

export async function signSession(
  env: Env,
  branchId: string,
  now = Date.now(),
): Promise<{ token: string; expiresAt: number } | null> {
  const key = await sessionKey(env);
  if (!key) return null;
  const payload: SessionPayload = { b: branchId, exp: now + SESSION_TTL_MS, n: crypto.randomUUID() };
  const body = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = toBase64Url(await hmac(key, `v1.${body}`));
  return { token: `v1.${body}.${sig}`, expiresAt: payload.exp };
}

/** Valid only for the branch it was issued for, and only until it expires. */
export async function verifySession(env: Env, token: string, branchId: string, now = Date.now()): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1" || token.length > 512) return false;
  const key = await sessionKey(env);
  if (!key) return false;
  const expected = await hmac(key, `v1.${parts[1]}`);
  let given: Uint8Array;
  try {
    given = fromBase64Url(parts[2]);
  } catch {
    return false;
  }
  if (!timingSafeEqual(expected, given)) return false;
  try {
    const p = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[1]))) as SessionPayload;
    return p.b === branchId && typeof p.exp === "number" && p.exp > now;
  } catch {
    return false;
  }
}

export function bearer(header: string | undefined): string | null {
  if (!header?.startsWith("Bearer ")) return null;
  const t = header.slice(7).trim();
  return t || null;
}
