# Phase 06 — Tests and docs

**Goal:** Every acceptance criterion has a named test; the docs say honestly what the prototype does and does not do.

**Plan link:** Plan section 4.2 (AC1–AC9), WP8 (testing), section 5 (prototype). Target ≥ 35 automated tests.

**Branch:** `service-counters` (local, uncommitted until the owner reviews the screenshots).

Slice format: id · goal · files touched · acceptance · depends on · status. Tick a box only when the slice is finished and verified.

| Slice | Title | Status |
|-------|-------|--------|
| P6.1 | Unit tests in core | done |
| P6.2 | Worker integration tests | done |
| P6.3 | Browser journey | done |
| P6.4 | AC report | done |
| P6.5 | Docs | done |

## P6.1 — Unit tests in core

- [x] Done

**Goal:** Engine, ETA and validator tests tagged with AC ids.

**Files:** `packages/core/src/*.test.ts`

**Acceptance:**
- [x] All pass under `pnpm test`

**Depends on:** —

## P6.2 — Worker integration tests

- [x] Done

**Goal:** Hono app + Durable Objects with fake storage: join, act, sessions, CORS, headers, expiry, rate limits, SSE.

**Files:** `apps/worker/src/app.test.ts`, `src/test-env.ts`

**Acceptance:**
- [x] All pass under `pnpm test`

**Depends on:** P6.1

## P6.3 — Browser journey

- [x] Done

**Goal:** Headless Chrome walks citizen → officer → board → kiosk against local dev servers and writes results + screenshots.

**Files:** `maintainer/scripts/e2e-journey.mjs`

**Acceptance:**
- [x] Every AC1–AC9 step reports pass

**Depends on:** P6.2

## P6.4 — AC report

- [x] Done

**Goal:** Generate `docs/testing.md` (AC → test → result) from Vitest JSON and the e2e results.

**Files:** `maintainer/scripts/ac-report.mjs`, `docs/testing.md`

**Acceptance:**
- [x] Every AC row has at least one passing test

**Depends on:** P6.3

## P6.5 — Docs

- [x] Done

**Goal:** Privacy and security, architecture, limitations and next steps, project plan, README.

**Files:** `docs/*.md`, `docs/architecture/overview.md`, `docs/assets/spm/*`, `README.md`

**Acceptance:**
- [x] "Zero-knowledge" explained as "no identity", not cryptography
- [x] Plan PDFs, slides and charts linked from `docs/project-plan.md`

**Depends on:** —
