# Privacy and security

QueueLess is built so that a walk-in queue can run **without knowing who is in it**. The project plan (section 1.5) states it as "no personal data collected". This page is precise about what that means, and about what the server can still see.

## Wording: "zero-knowledge" vs "no personal data"

"Zero-knowledge" can sound like zero-knowledge cryptography (proofs where a server learns nothing at all). QueueLess is **not** that. The honest description is:

- The server stores **no identity and no personal data**: no name, IC or passport number, phone number, email, account, device ID, location, browser fingerprint or IP address.
- The server **does** see queue state and timing, because running a queue needs it.

## What the server can see

| Data | Why | Where | How long |
|------|-----|-------|----------|
| Ticket number (A012), service id, status | Running the queue | QueueDO storage | Until local midnight |
| Join, call and finish times; recall count; counter id | Order, ETA, board | QueueDO storage | Until local midnight |
| Channel: `phone` or `kiosk` | Outcome O1 (share joined by phone) | QueueDO storage | Until midnight, then only as a daily count |
| SHA-256 hash of the ticket token | Lets the phone prove it holds the ticket (view, leave) | QueueDO storage | Until local midnight |
| ETA shown at join (rounded, seconds) | Outcome O3 (ETA accuracy) | QueueDO storage | Until midnight, then only as a daily count |
| Rolling service-time samples (seconds) | ETA (plan AC3) | QueueDO storage | Until local midnight |
| Operator action request ids | Idempotency (double taps) | QueueDO storage | 10 minutes |
| Daily aggregate counts | Supervisor CSV, outcomes O1–O4 | QueueDO storage (`aggregates`) | Last 31 days, counts only |
| Rate-limit counters keyed by a daily HMAC pseudonym of the IP | Abuse control | RateLimitDO **memory only** | 1 minute windows |

The public board stream (SSE) contains only ticket numbers, counters and times. **Every viewer gets the same stream**, so the server cannot tell which ticket a phone is watching: the phone works out its own position locally ([`packages/core/src/status.ts`](../packages/core/src/status.ts)).

Device-only settings, never sent to the server: the citizen's own ticket token (`localStorage`), the language choice (`ql.locale`) and the theme choice (`ql.theme`: light, dark or system), and the officer session (`sessionStorage`).

## What the server cannot see

- Who holds a ticket. The token (32 random bytes, 256 bits) is created by the Worker, returned once, and kept only in the phone's `localStorage`. Only its SHA-256 hash is stored, so even a full storage dump cannot be used to act as a citizen.
- A citizen's IP address after the request ends. It is never written to storage or logs.
- Anything typed by the citizen: the join request accepts only `serviceId` (and `channel`). Extra fields such as `name` or `phone` are ignored (test `[AC9] extra identity fields are ignored…`).
- Anything from yesterday at ticket level.

## IP handling and rate limiting

Every HTTP request carries an IP, so "never see it" is not possible. QueueLess makes sure it is never kept:

```text
dayKey = HMAC-SHA256(RATE_LIMIT_SECRET, "ql-rl:" + YYYY-MM-DD)   // rotates at MYT midnight
id     = first 128 bits of HMAC-SHA256(dayKey, ip)
```

**Why this approach.**

- A plain SHA-256 of an IPv4 address can be reversed by trying all 2³² addresses in minutes. A keyed HMAC cannot be reversed without the secret.
- Rotating the key daily means the same network cannot be linked across days, even by someone holding the counters.
- Counters live only in the RateLimitDO's memory, in fixed 1-minute windows, and are never written to disk. Start-up also purges any per-IP data left by the earlier QueueLess build, which stored raw IPs.
- Alternatives considered: Cloudflare's Rate Limiting binding (per-colo and eventually consistent, so less predictable for a 10-try PIN limit); storing counters in DO storage (would put pseudonyms on disk for no benefit).
- Trade-off: if the object is evicted, counters reset early. That weakens abuse control slightly, never privacy.

Limits from the plan: **5 joins per minute per network per service line** and **10 failed PIN attempts per minute per network per branch** (only failures count). A centre's public Wi-Fi puts many citizens behind one IP, so the join limit should be re-checked in the WP1 site survey and load test.

## Retention

- Each branch's Durable Object sets an alarm for the next local midnight (Asia/Kuala_Lumpur, UTC+8, no DST).
- At midnight, and also on the first request of a new day if the alarm was missed, all storage is deleted with `deleteAll()`. Only that day's aggregate counts are written back.
- Phones keep their own ticket in `localStorage` until the citizen starts a new one; a stale ticket from another day is treated as expired.

## Operator side

- **PINs are hashed.** `OPERATOR_PIN_HASHES` holds `pbkdf2-sha256:<iterations>:<salt>:<hash>` per branch (100,000 iterations, the Workers maximum; 16-byte random salt). Generate one with `node maintainer/scripts/hash-pin.mjs <branch> <pin>`. Comparison is constant time (`timingSafeEqual`, which always walks the full length).
- A legacy `OPERATOR_PIN` secret is still accepted so the existing deployment keeps working until the hash is set. It is compared as SHA-256 digests, in constant time. Moving to `OPERATOR_PIN_HASHES` is a deployment step, not done in this branch.
- **Sessions** are HMAC-SHA256-signed tokens bound to one branch, valid for **4 hours** (plan 1.5), kept in `sessionStorage` (closing the tab ends it) and sent as a Bearer header. No cookies, so no CSRF surface.

## HTTP hardening

- **CORS:** exact-origin allowlist from `ALLOWED_ORIGINS`, no wildcards and no credentials. Production allows only `https://thequeueless.pages.dev`; local origins come from `.dev.vars`. POSTs from other browser origins get 403.
- **API headers on every response:** `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, HSTS, `Permissions-Policy`, `X-Frame-Options: DENY`, `Cache-Control: no-store`.
- **Site headers** (`apps/web/public/_headers` on Pages): strict CSP with `script-src 'self'` and no inline scripts, `connect-src` limited to the Worker origin, no third-party fonts or analytics.
- **Input validation:** branch id, service id, counter id, ticket number, request id, PIN and token formats are checked by strict validators in `@queueless/core`; bodies over 2 KB get 413; malformed JSON gets 400.
- **Errors:** a generic message is returned and only the error class and message are logged, never headers, IPs or bodies.

## Threat model

| Threat | Mitigation | Residual risk |
|--------|-----------|---------------|
| Someone guesses another citizen's ticket token to cancel it | 256-bit random tokens; only hashes stored | Negligible |
| Someone reads the board and learns who is waiting | Board shows numbers only | None about identity |
| Storage or log leak | No personal data, no raw IPs, no tokens, daily deletion | Leak shows ticket numbers and times for one day |
| Flooding a line with fake tickets | 5 joins/min per network per line; 150 waiting cap per line | A distributed attacker can still add tickets; staff can see unusual volume |
| PIN brute force | 10 failures/min per network; PBKDF2 hash; 4 h branch-scoped sessions | A 4-digit PIN is weak; use 6–8 digits |
| Stolen operator session | Short TTL, tab-scoped storage | Valid until expiry; no server-side revoke list yet |
| Officer double taps Call next | Per-request idempotency + "counter busy" rule | None found in tests |
| Cloudflare itself | Trusted infrastructure: it terminates TLS and sees IPs and traffic | Accepted; out of scope |
| A malicious operator | Operators can see queue state like anyone; they cannot see identities | Accepted |

## PDPA 2010

See the plan, section 1.5. The design follows the Personal Data Protection Act 2010 principles (Notice and Choice, Security, Retention) by collecting nothing identifiable. Whether the Act binds a given centre depends on who operates it; that question is for the sponsor's legal officer at M1, not this document.
