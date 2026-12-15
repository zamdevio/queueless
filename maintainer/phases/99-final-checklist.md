# 99 — Final checklist: prototype vs SPM plan

Checks that the `service-counters` prototype matches the BIC2263 plan *QueueLess for Service Counters (Release 1)*, v1.1 ([`docs/project-plan.md`](../../docs/project-plan.md)). Ticked = verified in this branch. Unticked = not done or only possible in the pilot, with the reason.

## Users (plan 1.2)

- [x] Walk-in citizens: phone join with no app or account (`/b/dsc-demo`)
- [x] Citizens without a smartphone: assisted-join tablet (`/b/dsc-demo/kiosk`, counted as `kiosk`)
- [x] Counter officers, Counters 1–4: PIN dashboard (`/b/dsc-demo/counter`)
- [x] Floor supervisor: daily summary CSV and paper-fallback switch
- [x] Centre IT: board screen (`/b/dsc-demo/board`) with join QR; setup steps in README
- [x] Sponsor (hypothetical Branch Manager): no real agency named anywhere in the app; footer says "not affiliated with any government agency"

## Scope (plan 1.4, in scope)

- [x] QR join, services A Licence/permit renewal, B Payments, C Enquiries
- [x] Live position, now serving and ETA over SSE; full-screen "go to Counter n" alert
- [x] Near-turn alert (CR-01 Option B)
- [x] Officer: call next, recall, skip, no-show, serve; PIN sign-in
- [x] Board: now serving for Counters 1–4 and last 5 calls
- [x] Assisted-join tablet
- [x] Privacy controls (see below)
- [x] Daily aggregate CSV; BM and English; accessible palette and logo
- [ ] Training kit, QR signage, runbook, handover, 4-week pilot — project activities (WP9–WP11), not software

## Out of scope respected (plan 1.4)

- [x] No native app, no citizen accounts
- [x] No SMS, WhatsApp or e-mail (deferred to Release 2 by CR-01)
- [x] No appointments, payments or agency integration
- [x] One centre only; no admin console
- [x] No ticket-level history beyond the day

## Acceptance criteria (plan 4.2) — evidence in [`docs/testing.md`](../../docs/testing.md)

- [x] AC1 Join within 3 s, no name/phone/IC
- [x] AC2 Live position within 5 s
- [x] AC3 ETA rule, rounded up to 5 min, default labelled "estimate" below 5 samples
- [x] AC4 Near-turn at 3 ahead: banner, sound, vibration (sound/vibration depend on the browser; see limitations)
- [x] AC5 Called: full-screen alert and board within 5 s
- [x] AC6 Recall repeats; No-show only after 2 recalls
- [x] AC7 Served: sample recorded; "Served – thank you" with survey link
- [x] AC8 Restore on reload
- [x] AC9 End-of-day expiry; only aggregates kept; no raw IP

## Privacy claims (plan 1.5) — detail in [`docs/privacy-and-security.md`](../../docs/privacy-and-security.md)

- [x] Random ticket tokens on the phone; server keeps only a hash
- [x] Join asks only for the service type; extra fields ignored
- [x] No raw IP stored or logged; daily-rotating HMAC; 5 joins/min per queue; 10 failed PINs/min
- [x] All queue data, tokens and service samples expire at end of day; only daily counts remain
- [x] PINs stored only as hashes; sessions 4 hours
- [x] Wording: "no personal data collected", not zero-knowledge cryptography
- [x] Production secrets (`OPERATOR_PIN_HASHES`, `SESSION_SECRET`, `RATE_LIMIT_SECRET`) set on the `queueless` Worker (15 Dec 2026)

## Outcome measures (plan 1.3) — the prototype provides the data; targets are judged in the pilot

- [x] O1 phone share: CSV `phone` and `kiosk` columns (paper tickets during fallback are counted by hand)
- [x] O2 average wait: CSV `avg_wait_sec`
- [x] O3 ETA accuracy: CSV `eta_checked` and `eta_within_10min` (ETA as shown at join vs actual call)
- [x] O4 no-show rate: CSV `no_show` ÷ `called`
- [ ] O5 satisfaction ≥ 4.0: survey page is a placeholder; the plan's paper/QR survey is a pilot activity
- [x] O6 zero personal-data fields: tests [AC9] plus the e2e storage scan
- [ ] O7 availability ≥ 99%: needs Cloudflare analytics during the pilot; not measurable locally

## Quality gates

- [x] `pnpm check` passes (typecheck, lint, build, test, knip, madge)
- [x] Automated tests exceed the plan's target of 35
- [x] Browser journey passes against local dev servers
- [ ] Load test (100 joins in 10 min, 60 SSE connections, p95 < 5 s) — not run
- [ ] UAT with officers — pilot activity
- [x] Owner reviewed the screenshots and approved commit, push and deploy (15 Dec 2026)
