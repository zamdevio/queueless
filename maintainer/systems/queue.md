# Queue (domain)

**Status:** `packages/core`, used by `QueueDO` (one per branch, `idFromName("branch:<id>")`).

- **Branch:** `dsc-demo` — services A/B/C (defaults 6/3/4 min), Counters 1–4, 150 waiting per line max.
- **Ticket numbers:** per service, zero-padded (A001), reset daily.
- **ETA:** ahead × rolling average (last 10 samples) ÷ open counters for the service, rounded up to 5 min; default + "estimate" label below 5 samples.
- **Near turn:** 3 or fewer ahead.
- **Privacy:** token hashes only; no identity fields; deleted at MYT midnight; daily aggregates kept 31 days.

Detail: [`../agents/queue.md`](../agents/queue.md).
