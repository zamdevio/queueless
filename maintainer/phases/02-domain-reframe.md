# Phase 02 — Reframe the domain to service counters

**Goal:** Replace the campus queue with walk-in queues for a public service counter: one demo centre, three service lines, four counters.

**Plan link:** Plan section 1 (problem, scope), section 2 (users), AC3, AC6, AC7. Work packages WP2 (service design) and WP3 (queue core).

**Branch:** `service-counters` (local, uncommitted until the owner reviews the screenshots).

Slice format: id · goal · files touched · acceptance · depends on · status. Tick a box only when the slice is finished and verified.

| Slice | Title | Status |
|-------|-------|--------|
| P2.1 | Demo centre config | done |
| P2.2 | Queue engine | done |
| P2.3 | ETA rule from the plan | done |
| P2.4 | Citizen view model | done |
| P2.5 | Channels and daily aggregates | done |
| P2.6 | Input validators | done |

## P2.1 — Demo centre config

- [x] Done

**Goal:** One branch `dsc-demo` named "District Service Centre (Demo)" with services A (Licence & permit renewal), B (Payments & bills), C (General enquiries) and Counters 1–4. No real agency named.

**Files:** `packages/core/src/branches.ts`, `packages/core/src/types.ts`

**Acceptance:**
- [x] Unknown branch or service ids are rejected
- [x] Default service times 6/3/4 min are configurable per service

**Depends on:** —

## P2.2 — Queue engine

- [x] Done

**Goal:** Pure functions for join, call next, recall, skip, no-show, requeue, serve, open/close counters and the paper fallback flag.

**Files:** `packages/core/src/engine.ts`

**Acceptance:**
- [x] Ticket numbers are per-service and zero-padded (A001)
- [x] A counter cannot call a second citizen while one is at the desk
- [x] No-show is allowed only after 2 recalls (AC6)
- [x] Skip sends a citizen to the back of their line

**Depends on:** P2.1

## P2.3 — ETA rule from the plan

- [x] Done

**Goal:** ETA = people ahead × average service time ÷ open counters for that service, rounded up to 5 minutes; default time labelled "estimate" below 5 samples.

**Files:** `packages/core/src/eta.ts`, `packages/core/src/status.ts`

**Acceptance:**
- [x] Samples outside 20 s–45 min are ignored
- [x] Average uses the last 10 samples
- [x] Unit tests tagged [AC3] pass

**Depends on:** P2.2

## P2.4 — Citizen view model

- [x] Done

**Goal:** Derive position, ETA, near-turn (≤ 3 ahead) and called/served state on the phone from the public snapshot.

**Files:** `packages/core/src/status.ts`

**Acceptance:**
- [x] Server never needs to know which ticket a viewer holds
- [x] Near-turn flag at 3 ahead (AC4)

**Depends on:** P2.3

## P2.5 — Channels and daily aggregates

- [x] Done

**Goal:** Record join channel (phone or assisted kiosk) and keep only daily counts for the supervisor CSV (O1–O4).

**Files:** `packages/core/src/engine.ts` (`aggregate`, `aggregatesToCsv`)

**Acceptance:**
- [x] CSV holds counts, averages and no ticket-level rows

**Depends on:** P2.2

## P2.6 — Input validators

- [x] Done

**Goal:** Strict parsers for every request body and path parameter.

**Files:** `packages/core/src/validate.ts`

**Acceptance:**
- [x] Unknown fields are ignored
- [x] Bad ids, actions and request ids are rejected

**Depends on:** —
