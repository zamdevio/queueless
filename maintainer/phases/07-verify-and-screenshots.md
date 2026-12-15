# Phase 07 — Verify and screenshots

**Goal:** Prove the branch works end to end before anything is committed.

**Plan link:** Plan section 5 (prototype screenshots and AC table), M3 checkpoint.

**Branch:** `service-counters` (local, uncommitted until the owner reviews the screenshots).

Slice format: id · goal · files touched · acceptance · depends on · status. Tick a box only when the slice is finished and verified.

| Slice | Title | Status |
|-------|-------|--------|
| P7.1 | Check script green | done |
| P7.2 | Local dev journey | done |
| P7.3 | Screenshots | done |
| P7.4 | Owner review | done |

## P7.1 — Check script green

- [x] Done

**Goal:** `pnpm check` passes on a clean run.

**Files:** —

**Acceptance:**
- [x] typecheck, lint, build, test, knip, madge all pass

**Depends on:** —

## P7.2 — Local dev journey

- [x] Done

**Goal:** Run `wrangler dev` and Vite with fresh local state and walk the journey in headless Chrome.

**Files:** `maintainer/scripts/e2e-journey.mjs`

**Acceptance:**
- [x] e2e results all pass

**Depends on:** P7.1

## P7.3 — Screenshots

- [x] Done

**Goal:** Join, ticket, officer, board at 390 px and 1440 px, the logo, and before/after shots of the old UI.

**Files:** `/workspace/projects/queueless-shots/` (outside the repo)

**Acceptance:**
- [x] Files reviewed by eye; no broken layout

**Depends on:** P7.2

## P7.4 — Owner review

- [x] Done

**Goal:** Owner looks at the screenshots and decides whether to commit; nothing is pushed or deployed before that.

**Files:** —

**Acceptance:**
- [x] Owner approves the commit

**Depends on:** P7.3
