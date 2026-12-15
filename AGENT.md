# AGENT.md — QueueLess

Coding agents: start here.

## Layout

| Path | Role |
|------|------|
| `apps/web` | React + Vite SPA (Pages project `thequeueless`) |
| `apps/worker` | Hono Worker + Durable Objects (Worker `queueless`) |
| `packages/core` | Shared pure TypeScript: queue engine, ETA, validators, types |
| `docs/` | Project plan, privacy, architecture, testing, limitations |
| `maintainer/` | Control plane (phases, systems, agents, shipped, scripts, temp) |
| `maintainer/temp/` | Scratch — **gitignored** |

## Rules

1. Queue logic goes in `packages/core` (pure, no I/O); the Worker and web only wire it up.
2. No personal data: never add name, phone, IC, email, raw IP or free-text fields. See `docs/privacy-and-security.md`.
3. `maintainer/*` is the control plane — not product code. Delivery roadmap: `maintainer/phases/`.
4. Active focus: `maintainer/phases/focus.md` (max 3).
5. Read `maintainer/agents/architecture.md` and `maintainer/agents/git.md`.
6. Keep the deploy names: Pages `thequeueless`, Worker `queueless`.
7. **Do not commit, push or deploy unless the user explicitly asks.**

## Commands

```bash
pnpm i
pnpm check      # typecheck, lint, build, test, knip, madge
pnpm dev        # wrangler dev :8787 + vite :5173
pnpm e2e        # headless Chrome journey (needs pnpm dev)
pnpm ac:report  # regenerate docs/testing.md
```
