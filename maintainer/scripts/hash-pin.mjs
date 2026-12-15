#!/usr/bin/env node
// Prints a PBKDF2-SHA256 hash for an operator PIN, ready for OPERATOR_PIN_HASHES.
// Usage: node maintainer/scripts/hash-pin.mjs <branchId> <pin>
//        printf '%s' "$PIN" | node maintainer/scripts/hash-pin.mjs <branchId> -   (PIN from stdin, never in argv)
// Then: wrangler secret put OPERATOR_PIN_HASHES  (pipe {"<branchId>":"<hash>"} on stdin), or put it in apps/worker/.dev.vars
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const [branchId, pinArg] = process.argv.slice(2);
const pin = pinArg === "-" ? readFileSync(0, "utf8").trim() : pinArg;
if (!branchId || !/^[0-9]{4,8}$/.test(pin ?? "")) {
  console.error("Usage: hash-pin.mjs <branchId> <4-8 digit pin | - for stdin>");
  process.exit(1);
}
const iterations = 100_000; // Cloudflare Workers' PBKDF2 ceiling
const salt = randomBytes(16);
const hash = pbkdf2Sync(pin, salt, iterations, 32, "sha256");
const b64u = (b) => b.toString("base64url");
console.log(JSON.stringify({ [branchId]: `pbkdf2-sha256:${iterations}:${b64u(salt)}:${b64u(hash)}` }));
