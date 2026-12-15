# Phase 04 — Privacy-first Worker

**Goal:** Rewrite the Worker so it stores no personal data and protects what it has.

**Plan link:** Plan section 1.5 (privacy design), AC1, AC9, outcome O6, WP7 (privacy and security controls), risks R5, R6, R8.

**Branch:** `service-counters` (local, uncommitted until the owner reviews the screenshots).

Slice format: id · goal · files touched · acceptance · depends on · status. Tick a box only when the slice is finished and verified.

| Slice | Title | Status |
|-------|-------|--------|
| P4.1 | Token tickets | done |
| P4.2 | HMAC daily IP pseudonyms | done |
| P4.3 | End-of-day expiry | done |
| P4.4 | Hashed PINs and short sessions | done |
| P4.5 | Headers, CORS, validation | done |

## P4.1 — Token tickets

- [x] Done

**Goal:** Tickets are 256-bit random tokens held only by the phone; the server stores the SHA-256 hash.

**Files:** `apps/worker/src/do/QueueDO.ts`, `routes/branch.ts`, `lib/crypto.ts`

**Acceptance:**
- [x] Only the token holder can view or leave a ticket
- [x] Extra identity fields in the body are ignored (AC9)

**Depends on:** —

## P4.2 — HMAC daily IP pseudonyms

- [x] Done

**Goal:** Rate-limit keys are HMAC(HMAC(secret, day), ip); counters live in memory only.

**Files:** `apps/worker/src/lib/privacy.ts`, `lib/rate.ts`, `do/RateLimitDO.ts`

**Acceptance:**
- [x] 5 joins/min per network per line, 10 failed PINs/min
- [x] No raw IP in storage or logs
- [x] Legacy raw-IP data purged on start-up

**Depends on:** —

## P4.3 — End-of-day expiry

- [x] Done

**Goal:** Alarm at the next Malaysian midnight deletes all queue data and keeps only daily aggregates (31 days).

**Files:** `apps/worker/src/do/QueueDO.ts`

**Acceptance:**
- [x] Missed alarm is handled on the next request
- [x] Test [AC9] alarm wipes storage passes

**Depends on:** P4.1

## P4.4 — Hashed PINs and short sessions

- [x] Done

**Goal:** PBKDF2-SHA256 PIN hashes, constant-time compare, 4-hour branch-scoped signed sessions sent as Bearer tokens.

**Files:** `apps/worker/src/lib/pin.ts`, `lib/session.ts`, `maintainer/scripts/hash-pin.mjs`

**Acceptance:**
- [x] No plaintext PIN in config
- [x] Legacy OPERATOR_PIN still works until the hash is set

**Depends on:** —

## P4.5 — Headers, CORS, validation

- [x] Done

**Goal:** Security headers on every response, exact-origin CORS, 2 KB body limit, JSON errors without leaking detail.

**Files:** `apps/worker/src/lib/http.ts`, `src/index.ts`, `apps/web/public/_headers`

**Acceptance:**
- [x] Production origins: only https://thequeueless.pages.dev
- [x] Strict CSP on the site with no inline script

**Depends on:** —
