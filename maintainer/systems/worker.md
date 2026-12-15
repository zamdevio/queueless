# Worker

Surface: `apps/worker` (`@queueless/worker`), Worker name `queueless` (workers.dev, no routes).

- **Runtime:** Cloudflare Workers + Hono; DO RPC methods.
- **QueueDO:** one per branch — state, SSE fan-out, idempotent actions, midnight alarm.
- **RateLimitDO:** one instance (`rate-limits-v2`), in-memory windows keyed by daily HMAC IP pseudonyms; purges legacy on-disk data.
- **Hardening:** security headers, exact-origin CORS, 2 KB body limit, JSON errors.
- **Database:** none — Durable Objects only.

## Config

| Key | Where | Purpose |
|-----|-------|---------|
| `ALLOWED_ORIGINS` | `wrangler.jsonc` vars (prod: `https://thequeueless.pages.dev`); `.dev.vars` locally | CORS allowlist |
| `OPERATOR_PIN_HASHES`, `SESSION_SECRET`, `RATE_LIMIT_SECRET` | secrets | See [`auth.md`](./auth.md) |
