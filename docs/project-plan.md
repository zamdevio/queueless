# Project plan: QueueLess for Service Counters (Release 1)

BIC2263 Software Project Management final project (UCSI University, Dr. Caroline Ang). Final Project Group 07 is a solo group: Abdisamed Mohamed Farah (1002577491). Plan version v1.1 (baseline v1.0 plus approved change CR-01).

The sponsor is hypothetical: a Branch Manager of a generic District Service Centre. No real agency has sponsored, approved or partnered with this project.

## Documents

| What | Link |
|------|------|
| Plan (Google Doc, editable source) | [Google Doc](https://docs.google.com/document/d/1Y0G_eaFSLrcM7ixHy6P22qKOIVHKf502V54tI7Rvyf0/edit) |
| Slides (Google Slides, editable source) | [Google Slides](https://docs.google.com/presentation/d/1YCIGBZ96Ypwc1Z-0utX5G5zFQX4IU9Spq2cQvKaxQ9E/edit) |
| Plan, PDF export | [`assets/spm/BIC2263_Plan.pdf`](./assets/spm/BIC2263_Plan.pdf) |
| Slides, PDF export | [`assets/spm/BIC2263_Slides.pdf`](./assets/spm/BIC2263_Slides.pdf) |
| Combined submission PDF (plan, slides, peer evaluation, AI declaration) | [`assets/spm/BIC2263_Final_Project_1002577491.pdf`](./assets/spm/BIC2263_Final_Project_1002577491.pdf) |
| Baseline schedule (v1.0) | [`assets/spm/gantt_baseline.png`](./assets/spm/gantt_baseline.png) |
| Updated schedule (v1.1, after CR-01) | [`assets/spm/gantt_updated.png`](./assets/spm/gantt_updated.png) |
| Cost breakdown | [`assets/spm/cost_breakdown.png`](./assets/spm/cost_breakdown.png) |

The PDFs are exports from 15 Dec 2026. If the Google Doc changes later, the Doc is the source of truth.

## The plan in one page

**Problem.** Walk-in citizens at a District Service Centre take a paper number and must stay in the hall, because the hall display is the only place to see the queue. Nobody can tell how long the wait will be.

**Release 1.** Scan a QR code, choose a service (A licence/permit renewal, B payments, C enquiries), get a ticket like A012 on your phone, and watch your position, the number now serving and an ETA live. Officers at Counters 1–4 call, recall, skip, mark no-show and serve from a PIN-protected dashboard. A public board shows now-serving per counter and the last 5 calls. An assisted-join tablet serves citizens without a phone.

**Users.** Walk-in citizens (including elderly people and people without a smartphone), counter officers, the floor supervisor, centre IT/admin, and the sponsor.

**Privacy.** No personal data collected: tickets are random tokens on the citizen's phone, the join screen asks only for the service, no raw IPs are stored or logged (daily-rotating HMAC rate limiting), all queue data expires daily, PINs are hashed, sessions are short. The plan describes this as "no personal data collected", not as zero-knowledge cryptography.

**Approach.** Hybrid: dated milestones M1–M6 with three two-week build iterations inside. 12 work packages, 392 hours (v1.1), budget RM 36,153 including contingency.

**Change CR-01.** The sponsor asked for SMS alerts. Option B was approved: an in-app near-turn alert now (AC4), SMS reconsidered for Release 2. No personal data is added.

**Outcome measures (pilot week 4).** O1 ≥ 60% of tickets joined by phone · O2 average wait no worse than baseline · O3 ≥ 70% of tickets called within ±10 min of the ETA · O4 no-show rate ≤ 8% · O5 satisfaction ≥ 4.0/5 · O6 zero personal-data fields stored · O7 ≥ 99% availability in opening hours.

**Acceptance criteria (section 4.2).** AC1 Join · AC2 Live position · AC3 ETA · AC4 Near-turn alert · AC5 Called · AC6 Recall and no-show · AC7 Served · AC8 Restore · AC9 Privacy and expiry. How the prototype meets each one is in [`testing.md`](./testing.md).

## How this repository maps to the plan

| Plan item | Where |
|-----------|-------|
| Section 5, prototype (bonus) | This branch (`service-counters`), see [README](../README.md) |
| AC1–AC9 test evidence | [`testing.md`](./testing.md) |
| Section 1.5, privacy design | [`privacy-and-security.md`](./privacy-and-security.md) |
| Architecture | [`architecture/overview.md`](./architecture/overview.md) |
| Limitations and next steps | [`limitations-and-next-steps.md`](./limitations-and-next-steps.md) |
| Delivery phases for the rework | [`../maintainer/phases/`](../maintainer/phases/) |
| Plan-vs-prototype checklist | [`../maintainer/phases/99-final-checklist.md`](../maintainer/phases/99-final-checklist.md) |
