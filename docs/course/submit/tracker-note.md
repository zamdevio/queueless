# Lecturer tracker note — QueueLess

Replace the "Notes / Next Steps" cell for the QueueLess row in `Student Software Engineering Project Tracker.xlsx` with the text below. The current cell still reads `Next: web deploy, E2E smoke test` and `Pending: D1 store, ETA, auth, error handling`, which undersells finished work — the web deploy is live, and the D1 store was dropped by decision rather than left undone.

**Repo:** https://github.com/zamdevio/queueless (public, MIT) — commit history runs 2026-10-04 → 2026-10-07.

## Suggested cell text

```text
✓ Core built, deployed & smoke-tested (Worker + SPA + Durable Objects)
→ Live: https://thequeueless.pages.dev · API: https://queueless.zamdevio.workers.dev
→ Done: join→position/ETA→call→leave loop · operator PIN dashboard · public board · rate limits · history export · privacy-default board
→ Next: submit the Management Pack (PDF) before 31/10/26 · final live smoke check · docs tidy-up
→ Parked by decision (out of MVP scope): full accounts/RBAC, external DB (D1 dropped for Durable-Object-only), notifications
```

## Why the change

| Tracker says | Actually shipped |
|--------------|------------------|
| "Next: web deploy" | Pages SPA is live, worker API is live, and a production join → state → leave cycle passed a smoke check on 2026-10-12 |
| "Pending: D1 store" | D1 is not pending — it was dropped by an approved change (C-001, Durable-Object-only architecture) |
| "Pending: ETA" | Rolling-average ETA is shipped and shown to the customer |
| "Pending: auth" | Operator PIN plus a signed session is shipped; full accounts/RBAC is deferred by choice (C-002), not missing |
| "Pending: error handling" | Confirm dialogs, capacity 409, rate-limit 429 with `Retry-After`, and action locks are shipped |

Keep the six SDLC stage columns as they are: stages 1–4 Completed, stages 5–6 In Progress, tracker progress 83%.
