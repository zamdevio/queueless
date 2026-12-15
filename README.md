<div align="center">
  <img src="./apps/web/public/icons/icon.svg" width="72" height="72" alt="QueueLess logo" />

  <h1>QueueLess</h1>

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
  [![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![pnpm](https://img.shields.io/badge/pnpm-workspace-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)
  [![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20Pages-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)

  <p><strong>Walk-in queues for public service counters, without collecting personal data.</strong></p>
  <p>
    Scan a QR code, choose a service, and get a ticket on your phone. Watch your place in line and an estimated wait,
    get an alert when you are 3 away, and a full-screen call when it is your turn. Officers at Counters 1–4 run the
    queue from a PIN-protected dashboard; a hall board shows who is being served.
  </p>
</div>

---

> **Demo only.** The prototype runs one fictional branch, "District Service Centre (Demo)". It is not affiliated with, endorsed by or built for any government agency.

| Surface | URL | Role |
|---------|-----|------|
| **App** | [thequeueless.pages.dev](https://thequeueless.pages.dev) (Pages project `thequeueless`) | Citizen, counter, board and tablet screens |
| **API** | [queueless.zamdevio.workers.dev](https://queueless.zamdevio.workers.dev) (Worker `queueless`) | Hono API + Durable Objects |
| **Source** | [github.com/zamdevio/queueless](https://github.com/zamdevio/queueless) | pnpm monorepo |


## What it does

| Who | Screen | Path |
|-----|--------|------|
| Walk-in citizen | Choose service A, B or C, get a ticket like A012 | `/b/dsc-demo` |
| Walk-in citizen | Live position, now serving, ETA, near-turn alert, full-screen call | `/b/dsc-demo/ticket` |
| Counter officer | PIN sign-in, choose counter, Call next · Recall · Skip · No-show · Serve | `/b/dsc-demo/counter` |
| Floor supervisor | Daily summary CSV, paper-fallback switch (on the counter screen) | `/b/dsc-demo/counter` |
| Hall display | Now serving per counter, last 5 calls, next in line, join QR | `/b/dsc-demo/board` |
| Citizen without a phone | Assisted-join tablet run by staff | `/b/dsc-demo/kiosk` |

Services: **A** Licence & permit renewal · **B** Payments & bills · **C** General enquiries. Counters 1–4.

## Screenshots

Light, dark or follow the device (default), switched from the header on every page, including the hall board. More in [docs/screenshots.md](./docs/screenshots.md).

## Languages

Every screen is available in English and Bahasa Melayu. On a first visit the site follows the browser language (Malay or Indonesian gives BM, otherwise English); the flag switcher in the header saves a choice on the device. The language is never sent to the server. Details: [docs/i18n.md](./docs/i18n.md).

| Hall board (light) | Hall board (dark) |
|---|---|
| ![Board, light](./docs/assets/screenshots/board-desktop-light.png) | ![Board, dark](./docs/assets/screenshots/board-desktop-dark.png) |

| Officer dashboard | Join (phone) | Ticket (phone, dark) |
|---|---|---|
| ![Counter dashboard](./docs/assets/screenshots/counter-desktop-light.png) | <img src="./docs/assets/screenshots/join-mobile-light.png" width="220" alt="Join on a phone" /> | <img src="./docs/assets/screenshots/ticket-mobile-dark.png" width="220" alt="Ticket on a phone, dark theme" /> |

## Privacy in one paragraph

No name, IC, phone number, email or account. A ticket is a random 256-bit token kept on the phone; the server stores only its hash. IP addresses are never stored or logged: rate limits use a daily-rotating HMAC pseudonym held in memory. Everything ticket-level is deleted at midnight (Malaysia time); only daily counts remain. Operator PINs are stored as PBKDF2 hashes and sessions last 4 hours. "No personal data" is not "zero-knowledge cryptography": the server still sees queue state and timing. Full detail: [`docs/privacy-and-security.md`](./docs/privacy-and-security.md).

## Project plan

This prototype supports the BIC2263 Software Project Management plan *QueueLess for Service Counters (Release 1)*.

- Summary, PDFs, slides and charts: [`docs/project-plan.md`](./docs/project-plan.md)
- Editable sources: [Google Doc](https://docs.google.com/document/d/1Y0G_eaFSLrcM7ixHy6P22qKOIVHKf502V54tI7Rvyf0/edit) · [Google Slides](https://docs.google.com/presentation/d/1YCIGBZ96Ypwc1Z-0utX5G5zFQX4IU9Spq2cQvKaxQ9E/edit)
- Delivery phases for this rework, slice by slice: [`maintainer/phases/`](./maintainer/phases/)
- Plan-vs-prototype checklist (users, scope, AC1–AC9, privacy claims, outcome measures): [`maintainer/phases/99-final-checklist.md`](./maintainer/phases/99-final-checklist.md)
- Acceptance criteria to tests: [`docs/testing.md`](./docs/testing.md)

## Quick start

```bash
pnpm install
cp apps/worker/.dev.vars.example apps/worker/.dev.vars
node maintainer/scripts/hash-pin.mjs dsc-demo 246810   # paste into OPERATOR_PIN_HASHES, fill the two secrets
pnpm dev                                              # API http://127.0.0.1:8787 · web http://localhost:5173
```

Open http://localhost:5173/b/dsc-demo for the citizen view, `/counter` with PIN 246810 for the officer view, `/board` for the hall display.

## Checks

```bash
pnpm check        # typecheck → lint (Biome) → build → test (Vitest) → knip → madge, with a summary table
pnpm e2e          # headless Chrome journey against pnpm dev (E2E_PIN, SHOTS_DIR)
pnpm ac:report    # regenerates docs/testing.md from Vitest + e2e results
```

## Deploy (owner only)

Names are fixed: Pages project `thequeueless`, Worker `queueless` (no routes).

1. From `apps/worker`: `wrangler secret put OPERATOR_PIN_HASHES`, `SESSION_SECRET`, `RATE_LIMIT_SECRET`.
2. `pnpm worker:deploy`, then `pnpm web:deploy`.
3. Production `ALLOWED_ORIGINS` is `https://thequeueless.pages.dev` only (`apps/worker/wrangler.jsonc`).

## Layout

```text
apps/web/          React 18 + Vite SPA: citizen, counter, board, kiosk, in English and Bahasa Melayu (src/i18n)
apps/worker/       Hono API on Workers: QueueDO (one per branch), RateLimitDO (memory only)
packages/core/     Shared queue engine, ETA, validators, types (pure TypeScript)
docs/              Plan, privacy, architecture, testing, limitations; docs/course is the Oct 2026 record
maintainer/        Phases, systems, agents, shipped receipts, scripts (check, e2e, ac-report, hash-pin)
```

More: [`docs/architecture/overview.md`](./docs/architecture/overview.md) · [`docs/limitations-and-next-steps.md`](./docs/limitations-and-next-steps.md) · agents start at [`AGENT.md`](./AGENT.md).
