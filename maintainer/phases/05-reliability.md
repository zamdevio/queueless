# Phase 05 — Reliability

**Goal:** Make officer actions safe to retry and the live view survive bad networks.

**Plan link:** Plan risks R2 (weak coverage), R7 (lost ticket), R9 (outage / paper fallback), outcome O7, AC2, AC5, AC8.

**Branch:** `service-counters` (local, uncommitted until the owner reviews the screenshots).

Slice format: id · goal · files touched · acceptance · depends on · status. Tick a box only when the slice is finished and verified.

| Slice | Title | Status |
|-------|-------|--------|
| P5.1 | Idempotent operator actions | done |
| P5.2 | SSE with reconnect | done |
| P5.3 | Paper fallback switch | done |
| P5.4 | Old service worker removed | done |

## P5.1 — Idempotent operator actions

- [x] Done

**Goal:** Every action carries a requestId; repeats within 10 minutes return the first result.

**Files:** `packages/core/src/engine.ts`, `apps/web/src/lib/api.ts`

**Acceptance:**
- [x] Double tap on Call next never skips a citizen (test [R1])

**Depends on:** —

## P5.2 — SSE with reconnect

- [x] Done

**Goal:** Full snapshot frames with `id` and `retry: 3000`, heartbeat every 20 s, client backoff and a live/reconnecting badge.

**Files:** `apps/worker/src/do/QueueDO.ts`, `apps/web/src/lib/useBoard.ts`, `components/Shell.tsx`

**Acceptance:**
- [x] A phone that was offline while called sees the call after reconnect (e2e [R2])

**Depends on:** —

## P5.3 — Paper fallback switch

- [x] Done

**Goal:** Supervisor can mark the centre as on paper; phones and the board show a notice.

**Files:** `packages/core/src/engine.ts`, `CounterView.tsx`, `BoardView.tsx`, `JoinView.tsx`

**Acceptance:**
- [x] Board and join page show the paper-queue notice while fallback is on

**Depends on:** —

## P5.4 — Old service worker removed

- [x] Done

**Goal:** Replace the old PWA cache with a self-unregistering `sw.js` so returning phones get the new app.

**Files:** `apps/web/public/sw.js`

**Acceptance:**
- [x] No stale cached UI after deploy

**Depends on:** —
