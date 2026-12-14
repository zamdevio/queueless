#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

echo "==> typecheck"
pnpm typecheck

echo "==> lint (biome)"
pnpm lint

echo "==> build"
pnpm build

echo "==> test"
pnpm test

echo "==> knip"
pnpm knip

echo "==> madge (circular)"
pnpm madge

echo "==> policies"
if curl -sf "http://127.0.0.1:8787/" >/dev/null 2>&1; then
  pnpm test:policies
else
  echo "Starting temporary worker for policy smoke…"
  (cd apps/worker && pnpm dev -- --ip 127.0.0.1 --port 8787) >/tmp/queueless-wrangler.log 2>&1 &
  WRANGLER_PID=$!
  for _ in $(seq 1 30); do
  if curl -sf "http://127.0.0.1:8787/" >/dev/null 2>&1; then break; fi
  sleep 1
  done
  pnpm test:policies || POLICY_EXIT=$?
  kill "$WRANGLER_PID" 2>/dev/null || true
  wait "$WRANGLER_PID" 2>/dev/null || true
  if [ "${POLICY_EXIT:-0}" -ne 0 ]; then exit "${POLICY_EXIT}"; fi
fi

echo "All checks passed."