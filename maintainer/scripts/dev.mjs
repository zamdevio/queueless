#!/usr/bin/env node
// Starts wrangler dev (API on :8787) and vite (web on :5173) together. Ctrl+C stops both.
import { spawn } from "node:child_process";

const procs = [
  spawn("pnpm", ["--filter", "@queueless/worker", "dev"], { stdio: "inherit" }),
  spawn("pnpm", ["--filter", "@queueless/web", "dev"], { stdio: "inherit" }),
];
const stop = () => {
  for (const p of procs) p.kill("SIGTERM");
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
