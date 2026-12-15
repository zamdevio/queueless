import type { QueueDO } from "./do/QueueDO";
import type { RateLimitDO } from "./do/RateLimitDO";

export interface Env {
  QUEUE_DO: DurableObjectNamespace<QueueDO>;
  RATE_LIMIT_DO: DurableObjectNamespace<RateLimitDO>;
  ENVIRONMENT?: string;
  /** Comma-separated exact origins allowed by CORS. */
  ALLOWED_ORIGINS?: string;
  /** Preferred: JSON map of branchId -> "pbkdf2-sha256:<iter>:<salt>:<hash>" (see maintainer/scripts/hash-pin.mjs). */
  OPERATOR_PIN_HASHES?: string;
  /** Legacy single PIN secret, still accepted so an existing deployment keeps working. */
  OPERATOR_PIN?: string;
  /** HMAC key for operator sessions. */
  SESSION_SECRET?: string;
  /** HMAC key for the daily IP pseudonyms used by the rate limiter. */
  RATE_LIMIT_SECRET?: string;
}
