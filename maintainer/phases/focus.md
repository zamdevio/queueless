# Focus

**Rule:** Focus now = **max 3**. Everything else stays queued until a Focus slot frees.

**Roadmap:** phase files `01`–`07` and [`99-final-checklist.md`](./99-final-checklist.md) in this folder. **Shipped receipts:** [`../shipped/README.md`](../shipped/README.md). Older phases: [`archive/`](./archive/).

## Focus now

| Priority | Vertical | Notes |
|----------|----------|-------|
| 1 | Service-counters rework | Phases 01–07 done; merged to `main` and deployed to `queueless` + `thequeueless` on 15 Dec 2026. |
| 2 | Pilot prep | Load test to plan numbers, accessibility and BM copy review (see docs/limitations-and-next-steps.md). |
| 3 | Retire legacy PIN | Delete the old `OPERATOR_PIN` secret once the hashed PIN is in use. |

## Queued — do not start

| # | Item | Why parked |
|---|------|-----------|
| 1 | SMS alerts | Deferred to Release 2 by CR-01 |
| 2 | Load test at plan numbers | Needs the pilot centre baseline (WP1) |
| 3 | Multi-centre admin | Out of Release 1 scope |
