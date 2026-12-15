#!/usr/bin/env node
// One gate for the whole repo: typecheck, lint, build, test, knip, madge.
// Usage: pnpm check   (exits non-zero on the first failing step, prints a summary table)
import { spawnSync } from "node:child_process";

const steps = [
  ["typecheck", "pnpm -r --if-present run typecheck"],
  ["lint", "pnpm exec biome check ."],
  ["build", "pnpm -r --if-present run build"],
  ["test", "pnpm -r --if-present run test"],
  ["knip", "pnpm exec knip"],
  ["madge", "pnpm run --silent madge"],
];

const results = [];
for (const [name, cmd] of steps) {
  const t0 = Date.now();
  process.stdout.write(`\n▶ ${name}: ${cmd}\n`);
  const r = spawnSync(cmd, { shell: true, stdio: "inherit" });
  const ok = r.status === 0;
  results.push({ step: name, result: ok ? "PASS" : "FAIL", seconds: ((Date.now() - t0) / 1000).toFixed(1) });
  if (!ok) break;
}
console.log("\nCheck summary");
console.table(results);
const failed = results.some((r) => r.result === "FAIL") || results.length < steps.length;
process.exit(failed ? 1 : 0);
