# Scope — Release 1 (prototype)

## In scope (implemented)

- QR join for services A (Licence & permit renewal), B (Payments & bills), C (General enquiries).
- Ticket on the phone with live position, now serving and ETA (labelled "estimate" until 5 service times exist).
- Near-turn alert at 3 ahead (banner, sound, vibration) — change CR-01.
- Full-screen call alert with the counter number; recall repeats it.
- Officer dashboard: PIN sign-in, choose counter, Call next, Recall, Skip, No-show (after 2 recalls), Serve, requeue missed tickets.
- Hall board: now serving at Counters 1–4, last 5 calls, next in line, join QR, in English or Bahasa Melayu.
- Assisted-join tablet for citizens without a phone.
- Served screen with an exit-survey link (placeholder page; collects nothing).
- Supervisor: daily summary CSV (counts only), paper-fallback switch.
- Light, dark and system themes on every page (header switch); layouts fill wide screens and stay compact on phones (320 px and up).
- Privacy controls: token tickets, HMAC IP pseudonyms, end-of-day deletion, hashed PINs, 4 h sessions.

## Out of scope (Release 1)

- SMS or push notifications (deferred to Release 2 by CR-01).
- Accounts, appointments, payments, identity checks.
- More than one centre; admin console; integration with agency systems.

See [`../limitations-and-next-steps.md`](../limitations-and-next-steps.md).
