import type { Env } from "../env";

/** Limits from the project plan (section 1.5). */
export const LIMITS = {
  /** 10 failed PIN attempts per minute per network per branch. Only failures count. */
  login: { limit: 10, windowMs: 60_000 },
  /** 5 joins per minute per network per queue (service line). */
  join: { limit: 5, windowMs: 60_000 },
} as const;

function stub(env: Env) {
  return env.RATE_LIMIT_DO.get(env.RATE_LIMIT_DO.idFromName("rate-limits-v2"));
}

/** Counts one hit (or only reads the counter) and says whether the caller is still under the limit. */
export async function rateLimit(
  env: Env,
  bucket: keyof typeof LIMITS,
  key: string,
  mode: "hit" | "peek" = "hit",
): Promise<{ ok: boolean; retryAfterSec: number }> {
  const { limit, windowMs } = LIMITS[bucket];
  const k = `${bucket}:${key}`;
  try {
    return mode === "peek" ? await stub(env).peek(k, limit) : await stub(env).hit(k, limit, windowMs);
  } catch {
    // Limiter unavailable: fail open for joins (availability), closed for login (security).
    return bucket === "login" ? { ok: false, retryAfterSec: 30 } : { ok: true, retryAfterSec: 0 };
  }
}
