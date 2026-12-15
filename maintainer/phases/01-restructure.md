# Phase 01 — Restructure into a pnpm monorepo

**Goal:** Move the two-app repo onto the conventions used in tableback: a shared core package, strict TypeScript, one check script and the Biome/Knip/Madge gates.

**Plan link:** Plan section 5 (prototype) and WP3 (queue core, reusing the earlier version). Supports outcome O7 by putting every change through the same gate.

**Branch:** `service-counters` (local, uncommitted until the owner reviews the screenshots).

Slice format: id · goal · files touched · acceptance · depends on · status. Tick a box only when the slice is finished and verified.

| Slice | Title | Status |
|-------|-------|--------|
| P1.1 | Workspace layout | done |
| P1.2 | Strict TypeScript base | done |
| P1.3 | Biome, Knip, Madge | done |
| P1.4 | One check script | done |
| P1.5 | Maintainer scripts folder | done |
| P1.6 | Keep deploy names | done |

## P1.1 — Workspace layout

- [x] Done

**Goal:** apps/web, apps/worker and a new packages/core in one pnpm workspace.

**Files:** `pnpm-workspace.yaml`, `package.json`, `packages/core/package.json`, `packages/core/tsconfig.json`

**Acceptance:**
- [x] `pnpm install` links `@queueless/core` into both apps
- [x] No code is duplicated between web and worker

**Depends on:** —

## P1.2 — Strict TypeScript base

- [x] Done

**Goal:** One base config with `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`.

**Files:** `tsconfig.base.json`, `apps/*/tsconfig.json`, `packages/core/tsconfig.json`

**Acceptance:**
- [x] `pnpm typecheck` passes in all three packages

**Depends on:** P1.1

## P1.3 — Biome, Knip, Madge

- [x] Done

**Goal:** Lint and format with Biome 2, find unused files/exports with Knip, block circular imports with Madge.

**Files:** `biome.json`, `knip.json`, `.madgerc`

**Acceptance:**
- [x] `pnpm lint`, `pnpm knip`, `pnpm madge` each pass
- [x] Markdown and the historical `docs/course` folder are excluded from formatting

**Depends on:** P1.1

## P1.4 — One check script

- [x] Done

**Goal:** `pnpm check` runs typecheck → lint → build → test → knip → madge and prints a summary table.

**Files:** `maintainer/scripts/check.mjs`, `package.json`

**Acceptance:**
- [x] Exits non-zero if any step fails
- [x] Prints one line per step with time

**Depends on:** P1.2, P1.3

## P1.5 — Maintainer scripts folder

- [x] Done

**Goal:** Move loose scripts under `maintainer/scripts/` (hash-pin, dev, e2e, ac-report, roadmap).

**Files:** `maintainer/scripts/*`, removed `scripts/`

**Acceptance:**
- [x] Root `scripts/` is gone
- [x] Each script is a Knip entry so it is not flagged

**Depends on:** P1.4

## P1.6 — Keep deploy names

- [x] Done

**Goal:** Pages project `thequeueless` and Worker `queueless` stay exactly as they are.

**Files:** `apps/web/wrangler.jsonc`, `apps/web/package.json`, `apps/worker/wrangler.jsonc`

**Acceptance:**
- [x] `name` is `thequeueless` / `queueless`
- [x] Durable Object migrations v1/v2 unchanged
- [x] Nothing deployed from this branch

**Depends on:** —
