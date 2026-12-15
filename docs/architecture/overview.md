# Architecture

```text
 phone / tablet / board (React SPA on Pages: thequeueless)
        │  HTTPS JSON + SSE (Bearer token for officers)
        ▼
 Worker "queueless" (Hono)  ── security headers, exact CORS, 2 KB body limit, validation
        │                         │
        │ RPC (one per branch)    │ RPC (single instance)
        ▼                         ▼
 QueueDO  idFromName("branch:dsc-demo")      RateLimitDO "rate-limits-v2"
  - queue state, token hashes, samples         - in-memory fixed windows
  - SSE fan-out to every viewer                - keys = daily HMAC(IP) pseudonyms
  - midnight alarm → deleteAll + aggregates    - never writes to disk
```

## Packages

| Package | Role |
|---------|------|
| `packages/core` (`@queueless/core`) | Pure TypeScript: types, demo branch config, queue engine (`applyAction`), ETA, citizen view model, validators, CSV. No I/O, so it is unit-tested directly. |
| `apps/worker` | Hono routes, Durable Objects, crypto (PBKDF2, HMAC, SHA-256), sessions, rate limits, headers. |
| `apps/web` | React 18 + Vite SPA with a small pushState router, SSE hook with backoff, typed EN/BM i18n catalogs, WebAudio chime. |

## API (`/api/branches/:branchId`)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/` | — | Public snapshot (services, counters, waiting, last calls) |
| GET | `/stream` | — | SSE: full snapshot frames, `id: <day>:<version>`, `retry: 3000`, heartbeat 20 s |
| POST | `/tickets` | — | `{ serviceId, channel? }` → ticket number + token (once) |
| GET | `/tickets/me` | ticket token | Read own ticket |
| POST | `/tickets/me/cancel` | ticket token | Leave the queue |
| POST | `/operator/login` | PIN | → 4 h session token |
| GET | `/operator/me` | session | Check session |
| POST | `/operator/actions` | session | `call_next`, `recall`, `skip`, `no_show`, `complete`, `requeue`, `set_open`, `set_fallback` with `requestId` |
| GET | `/operator/summary.csv` | session | Daily aggregate counts |

## Key decisions

- **One Durable Object per branch** is the single writer: no races between counters, and strong consistency without a database. Ceiling: one object's throughput per centre, far above a centre's walk-in rate.
- **Everyone gets the same stream.** The phone computes its own position from the public snapshot, so the stream reveals nothing about who is watching which ticket.
- **Idempotent actions.** Each officer action carries a `requestId`; repeats within 10 minutes return the first result, and a counter with a citizen at the desk cannot call another.
- **ETA** = people ahead × rolling average service time (last 10 samples, 20 s–45 min) ÷ open counters for the service, rounded up to 5 minutes; the configured default is used and labelled until 5 samples exist.
- **Expiry** by DO alarm at the next Malaysian midnight, with a lazy rollover on the first request of a new day in case the alarm is late.

Privacy details: [`../privacy-and-security.md`](../privacy-and-security.md).
