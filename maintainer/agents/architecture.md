# Architecture — QueueLess

Contributor map of **what exists today**. Product and design narrative: [`../../docs/architecture/overview.md`](../../docs/architecture/overview.md).

## 1. Package topology

```text
queueless/
  apps/
    web/          # @queueless/web — Vite + React SPA (Pages: thequeueless)
    worker/       # @queueless/worker — Hono + QueueDO + RateLimitDO (Worker: queueless)
  packages/
    core/         # @queueless/core — engine, ETA, status, validate, types (no I/O)
  docs/           # plan, privacy, architecture, testing, limitations, assets/spm
  maintainer/     # phases, systems, agents, shipped, scripts, temp
```

## 2. Boundaries

| Layer | Path | Owns |
|-------|------|------|
| Domain | `packages/core/src` | All queue rules: join, call, recall, skip, no-show, serve, ETA, aggregates, validation |
| API | `apps/worker/src/routes`, `src/index.ts` | HTTP shape, auth, CORS, headers, body limit |
| State | `apps/worker/src/do` | One QueueDO per branch (state + SSE + midnight alarm); RateLimitDO (memory only) |
| Crypto | `apps/worker/src/lib` | PBKDF2 PINs, HMAC sessions, IP pseudonyms, constant-time compare |
| UI | `apps/web/src` | Views, router, SSE hook, BM/EN strings, storage of the citizen's own token |

Imports flow one way: web → core, worker → core. `pnpm madge` blocks cycles; `pnpm knip` blocks dead files and exports.

## 3. Where code goes

- A new queue rule → `packages/core/src/engine.ts` + a tagged test in `engine.test.ts`.
- A new endpoint → `apps/worker/src/routes/branch.ts`, validator in `packages/core/src/validate.ts`, test in `apps/worker/src/app.test.ts`.
- A new screen → `apps/web/src/views`, route in `App.tsx`, strings in `lib/i18n.ts`.
- Scripts → `maintainer/scripts/` (auto-listed as Knip entries).

## 4. Gates

`pnpm check` (typecheck → lint → build → test → knip → madge). Browser journey: `pnpm e2e`. AC table: `pnpm ac:report`.
