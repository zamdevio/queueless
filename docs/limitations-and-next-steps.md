# Limitations and next steps

## Current prototype limits

- **Single demo branch** — configuration is seeded inside the Durable Object; no admin UI to add branches or service types at runtime.
- **PIN storage** — branch PINs use `OPERATOR_PIN` or optional `BRANCH_OPERATOR_PINS` JSON in Worker vars; no per-user accounts or RBAC.
- **No notifications** — citizens must keep the ticket page open (or return manually); no SMS or push.
- **No appointment booking** — walk-in queue only; no scheduled slots.
- **History retention** — tickets stay in DO memory for the day; export is available but there is no long-term archive database (by design: no D1).
- **Malaysia-specific integrations** — no MyDigital ID, JPJ, or payment gateway hooks; generic copy only.
- **Load testing** — not validated beyond course/demo concurrency; free-tier Cloudflare limits apply.
- **Legacy URLs** — `/student/:id` still routes to the citizen view for old links; new demos should use `/citizen/:id`.

## Sensible next steps

1. **Branch config API** — load service types and counters from Worker vars or a small config DO per organisation.
2. **Hall display mode** — full-screen board route with auto-rotate for many counters.
3. **Analytics export** — scheduled CSV to R2 for management reporting (optional paid tier).
4. **Citizen language** — BM / EN toggle for counter halls.
5. **Accessibility** — larger type on board, screen-reader announcements on call events.
6. **Hardening** — stricter session binding, audit log for operator actions, staging environment separate from production Pages project.
