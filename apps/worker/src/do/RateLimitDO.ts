import { DurableObject } from "cloudflare:workers";

interface Window {
  count: number;
  resetAt: number;
}

/**
 * Fixed-window counters held in memory only. Keys are already HMAC pseudonyms (never raw IPs)
 * and nothing is written to Durable Object storage, so there is nothing to retain or leak.
 * Trade-off: if the object is evicted the counters reset early, which is acceptable for
 * abuse mitigation and is documented in docs/privacy-and-security.md.
 */
export class RateLimitDO extends DurableObject {
  private windows = new Map<string, Window>();

  constructor(ctx: DurableObjectState, env: never) {
    super(ctx, env);
    // Older builds persisted per-IP hit lists. Purge anything left on disk.
    ctx.blockConcurrencyWhile(async () => {
      const existing = await ctx.storage.list({ limit: 1 });
      if (existing.size > 0) await ctx.storage.deleteAll();
    });
  }

  async hit(key: string, limit: number, windowMs: number): Promise<{ ok: boolean; retryAfterSec: number }> {
    const now = Date.now();
    if (this.windows.size > 5000) this.prune(now);
    let w = this.windows.get(key);
    if (!w || w.resetAt <= now) {
      w = { count: 0, resetAt: now + windowMs };
      this.windows.set(key, w);
    }
    w.count++;
    if (w.count > limit) return { ok: false, retryAfterSec: Math.max(1, Math.ceil((w.resetAt - now) / 1000)) };
    return { ok: true, retryAfterSec: 0 };
  }

  /** Reads a counter without incrementing it (used to count failed PINs only). */
  async peek(key: string, limit: number): Promise<{ ok: boolean; retryAfterSec: number }> {
    const now = Date.now();
    const w = this.windows.get(key);
    if (!w || w.resetAt <= now || w.count < limit) return { ok: true, retryAfterSec: 0 };
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((w.resetAt - now) / 1000)) };
  }

  /** Test/ops hook: how many live counters exist (no keys exposed). */
  async size(): Promise<number> {
    this.prune(Date.now());
    return this.windows.size;
  }

  private prune(now: number): void {
    for (const [k, w] of this.windows) if (w.resetAt <= now) this.windows.delete(k);
  }
}
