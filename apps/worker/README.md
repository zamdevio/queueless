# `@queueless/worker`

Cloudflare Worker (`queueless`) + Hono API for QueueLess. Routes are documented in [`../../docs/architecture/overview.md`](../../docs/architecture/overview.md).

## Bindings

| Binding | Class | Role |
|---------|-------|------|
| `QUEUE_DO` | `QueueDO` | One per branch: queue state, SSE, midnight expiry |
| `RATE_LIMIT_DO` | `RateLimitDO` | In-memory rate limits keyed by daily HMAC IP pseudonyms |

No D1 and no external database.

## Local

```bash
cp .dev.vars.example .dev.vars
node ../../maintainer/scripts/hash-pin.mjs dsc-demo 246810
pnpm dev            # http://127.0.0.1:8787
pnpm test           # Vitest integration tests (fake DO storage)
```

Production secrets are set by the owner with `wrangler secret put`. Do not deploy from an agent.
