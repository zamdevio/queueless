# Operator auth

**Status:** branch `service-counters` — hashed PIN + signed 4 h Bearer session, no cookies.

## Flow

1. `POST /api/branches/:branchId/operator/login` `{ pin }` — 10 **failed** attempts per minute per network pseudonym per branch, then 429.
2. Success → `{ token, expiresAt }`. Token = `v1.<base64url payload>.<HMAC-SHA256>`, payload has branch id and expiry (4 h).
3. The SPA keeps it in `sessionStorage` and sends `Authorization: Bearer`.
4. `GET /operator/me` checks it; actions and the CSV require it and must match the branch.

## Secrets

| Name | Purpose |
|------|---------|
| `OPERATOR_PIN_HASHES` | JSON `{ "<branchId>": "pbkdf2-sha256:<iter>:<salt>:<hash>" }`; make with `node maintainer/scripts/hash-pin.mjs` |
| `SESSION_SECRET` | HMAC key for sessions |
| `RATE_LIMIT_SECRET` | HMAC key for daily IP pseudonyms |
| `OPERATOR_PIN` | Legacy plain PIN, still accepted (constant-time) until the hash is set |

Local values in `apps/worker/.dev.vars` (gitignored); production via `wrangler secret put` by the owner.
