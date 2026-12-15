# Agent rules — QueueLess

1. Touch only `apps/web`, `apps/worker` and `packages/core`. Do not invent extra apps or packages.
2. `maintainer/*` is the control plane; `docs/` is product and project narrative; `docs/course` is a historical record — do not edit it.
3. `maintainer/temp` is scratch and gitignored — never commit it.
4. Keep `phases/focus.md` at max 3 active verticals.
5. No personal data, ever, without an explicit requirement and a privacy-doc update.
6. Every behaviour change ships with a test tagged with its AC/R/S/F id, and `pnpm check` must pass.
7. **Do not commit, push or deploy unless the user explicitly asks** — see [`git.md`](./git.md).
