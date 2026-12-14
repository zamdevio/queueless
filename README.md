<div align="center">
  <img src="https://thequeueless.pages.dev/icons/icon.svg" width="72" height="72" alt="QueueLess logo" />

  <h1>QueueLess</h1>

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![pnpm](https://img.shields.io/badge/pnpm-package%20manager-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20Pages-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)

  <p><strong>Walk-in queue for government and public service counters (Malaysia demo).</strong></p>
  <p>
    Citizens take a ticket from their phone, follow position and ETA, and get called to a counter.
    Staff manage multiple service types and counters from a branch PIN dashboard. A public board shows now serving per counter.
  </p>
</div>

---

## Monorepo layout

```text
apps/web/              @queueless/web — Vite + React SPA
apps/worker/           @queueless/worker — Hono API + QueueDO / RateLimitDO
packages/shared/       Branch demo config, ticket formatting
docs/                  PRD, acceptance criteria, testing evidence, screenshots, architecture
maintainer/            Phases, scripts (check, policies, screenshots), control plane
```

## Quick start (local)

```bash
pnpm install
cp apps/worker/.dev.vars.example apps/worker/.dev.vars   # OPERATOR_PIN=demo

# terminal 1
pnpm worker:dev

# terminal 2
pnpm web:dev
```

| URL | Role |
|-----|------|
| http://localhost:5173/citizen/district-demo | Citizen ticket |
| http://localhost:5173/operator/district-demo | Staff dashboard (PIN: value in `.dev.vars`) |
| http://localhost:5173/board/district-demo | Public counter display |

Set `VITE_API_URL=http://localhost:8787` in `apps/web/.env` if the API is not on the default.

## Health gate

```bash
pnpm check   # typecheck → biome → build → vitest → knip → madge → policy smoke
```

## Cloudflare (do not redeploy production from this branch without review)

| App | Deploy |
|-----|--------|
| Worker | `pnpm worker:deploy` (requires secrets; not run in course PR) |
| Pages | `pnpm web:deploy` (skipped for this prototype PR) |

Configuration: `apps/worker/wrangler.jsonc` (`ALLOWED_ORIGINS`), secrets via `wrangler secret put OPERATOR_PIN`. Optional per-branch PIN map: `BRANCH_OPERATOR_PINS` JSON in vars (see `.dev.vars.example`).

## Demo branch

- **Branch id:** `district-demo` — generic *District Service Centre* (no real agency names).
- **Service types:** A licence, B payments, C enquiries → tickets like `A012`.
- **Counters:** four desks mapped to service types; call next / recall / served / no-show per counter.

## Docs

- [PRD](./docs/prd.md) · [Acceptance criteria](./docs/acceptance-criteria.md) · [Testing evidence](./docs/testing.md) · [Limitations](./docs/limitations-and-next-steps.md) · [Architecture](./docs/architecture/overview.md)

Legacy route `/student/:id` redirects in the router to the citizen view for old bookmarks.

## Stack

Cloudflare Workers, Durable Objects (no D1), SSE, React, Vitest, Biome, Knip, Madge.