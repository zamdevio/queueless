# QueueLess — Management Pack (working notes)

**Submission copy:** [`submit/management-pack.md`](./submit/management-pack.md) — this is the file to convert to PDF and hand in.
**Idea Studio entry:** [`submit/idea-studio-entry.md`](./submit/idea-studio-entry.md)
**Lecturer tracker note:** [`submit/tracker-note.md`](./submit/tracker-note.md)
**Weekly status log (to closure):** [`submit/weekly-status-log.md`](./submit/weekly-status-log.md)

Phase record and goal: [`../../maintainer/phases/course-management-pack.md`](../../maintainer/phases/course-management-pack.md)

---

## Status (2026-10-12)

| Item             | State                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| Pack document    | Written and submission-ready at `docs/course/submit/management-pack.md`                                  |
| Format           | The lecturer's 7 numbered sections, in order, with honest evidence                                       |
| Team model       | **Solo** — tracker row: Farah Abdisamad · QueueLess — Digital Campus Queue                               |
| Lecturer tracker | Deployment + Operations in progress; 83% on the tracker formula                                          |
| Remaining action | Convert the submit copy to PDF (mdtoword.org/markdown-to-pdf) and hand it in before the tracker end date |

## Submission checklist

1. Convert [`submit/management-pack.md`](./submit/management-pack.md) to PDF.
2. Check the rendered PDF: the seven section headings in order, tables not clipped, code spans readable.
3. Confirm the student name and ID line matches the lecturer tracker row.
4. Submit before the **31/10/26** tracker end date.
5. Optional: paste the Idea Studio row content from [`submit/idea-studio-entry.md`](./submit/idea-studio-entry.md) into `BIC2263 Student Idea Studio.xlsx` → _Student Ideas1_, and update the tracker note from [`submit/tracker-note.md`](./submit/tracker-note.md).

## Stale-doc ledger

The pack originally flagged four stale lines in the repository. All four are now corrected:

| Item                                                                                       | State                                                    |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `docs/product/scope.md` still listed D1 and staff roles as the plan                        | Fixed — both lines marked superseded with pointers       |
| `maintainer/systems/queue.md` said a D1 binding existed for future history                 | Fixed — states Durable-Object-only, no external database |
| `docs/architecture/overview.md` said public join was not rate-limited                      | Fixed — records the join limit as implemented            |
| `maintainer/phases/add-ons.md` still read "Planned — next product slice" after A–C shipped | Fixed — reads Shipped                                    |

## Align with the live product

| Pack section              | Source of truth                                              |
| ------------------------- | ------------------------------------------------------------ |
| Charter / users / metrics | `docs/product/purpose.md`, `docs/course/assignment-1.md`     |
| REQ backlog               | Live product, cross-checked against `docs/product/scope.md`  |
| Milestones                | `maintainer/shipped/README.md`, `maintainer/phases/focus.md` |
| Risks                     | `docs/product/policies.md`, worker rate limits               |
| Change log                | `docs/architecture/overview.md` plus shipped receipts        |
| Status                    | Lecturer tracker row plus the weekly dashboard in the pack   |

## Working rules

- Numbers stay honest — no invented metrics.
- Product code changes only if the pack needs a missing evidence artifact.
- No product features added for the pack alone.

## Out

- New product features for the pack alone
- Redesigning the lecturer template
