import type { Env } from "../env";
import { fromBase64Url, pbkdf2, sha256, timingSafeEqual } from "./crypto";

/** Workers caps PBKDF2 at 100k iterations. */
export const PIN_ITERATIONS = 100_000;

function pinHashFor(env: Env, branchId: string): string | undefined {
  if (!env.OPERATOR_PIN_HASHES) return undefined;
  try {
    const map = JSON.parse(env.OPERATOR_PIN_HASHES) as Record<string, unknown>;
    const v = Object.hasOwn(map, branchId) ? map[branchId] : undefined;
    return typeof v === "string" ? v : undefined;
  } catch {
    return undefined;
  }
}

export function pinConfigured(env: Env, branchId: string): boolean {
  return Boolean(pinHashFor(env, branchId) || env.OPERATOR_PIN);
}

/**
 * Checks a PIN against the branch's stored PBKDF2 hash, in constant time.
 * Falls back to the legacy OPERATOR_PIN secret (compared as SHA-256 digests, also constant time).
 */
export async function verifyPin(env: Env, branchId: string, pin: string): Promise<boolean> {
  const stored = pinHashFor(env, branchId);
  if (stored) {
    const [scheme, iterStr, saltB64, hashB64] = stored.split(":");
    const iterations = Number(iterStr);
    if (scheme !== "pbkdf2-sha256" || !Number.isInteger(iterations) || !saltB64 || !hashB64) return false;
    const derived = await pbkdf2(pin, fromBase64Url(saltB64), Math.min(iterations, PIN_ITERATIONS));
    return timingSafeEqual(derived, fromBase64Url(hashB64));
  }
  if (env.OPERATOR_PIN) {
    const [a, b] = await Promise.all([sha256(pin), sha256(env.OPERATOR_PIN)]);
    return timingSafeEqual(fromBase64Url(a), fromBase64Url(b));
  }
  return false;
}
