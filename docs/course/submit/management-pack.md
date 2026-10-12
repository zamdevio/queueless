# QueueLess — Management Pack

**Student:** Abdisamed Mohamed Farah (the university system lists this name with the family name first, as Farah Abdisamad — same person)
**Project:** QueueLess — Digital Campus Queue
**Course:** BIC2263 Software Project Management
**Tracker end date:** 31/10/26
**Prepared:** 12/10/26 · **Submission target:** 31/10/26
**Live app:** https://thequeueless.pages.dev
**Live API:** https://queueless.zamdevio.workers.dev
**Repo:** https://github.com/zamdevio/queueless
**Submitted:** 12/10/26

Every number in this pack comes from the live product, the shipped receipts in `maintainer/shipped/README.md`, and the health gates — no invented metrics.

---

## 1. Project Charter & Overview

*This section corresponds to the INITIATION phase of the SDLC and defines the project foundation.*

### Project Objective

QueueLess is a lightweight digital queue management web app that replaces uncertain physical waiting: a customer joins from a phone, receives a ticket number, watches position / now-serving / ETA, and gets called — while staff run a PIN-protected operator dashboard on a free-tier Cloudflare stack (Workers + Durable Objects + Pages, no external database).

| Category | Definition |
|----------|------------|
| **Primary Goal** | Deliver a working MVP where a visitor can join a service queue in under a minute and an operator can call the next customer without paper lists or shared spreadsheets. |
| **Target Users** | (1) Customers/visitors waiting at counters — campus services, clinic desks, small retail/food pickup. (2) Operators/staff running the live queue at the service point. |
| **Key Deliverables** | 1) Customer SPA (join → ticket → position/ETA → call dialog → leave). 2) Operator SPA (PIN login, call next, skip/remove/reset, capacity, stats, history export). 3) Public board page. 4) Cloudflare Worker API + `QueueDO` / `RateLimitDO`. 5) In-app docs (Guide, Development, About). 6) This Management Pack. |
| **Project Sponsor** | Course module BIC2263 (Software Project Management) — individual student project; no external budget. Host: free Cloudflare tier. |
| **Success Metrics** | 1) A customer can join, see position, get called, and leave — with no account. 2) An operator can PIN-login, call next, skip/remove, and export history. 3) The public board updates live over SSE. 4) Health gates green: `pnpm typecheck`, `pnpm build`, `pnpm test` (10 passing), `pnpm knip`. 5) Rate limits enforced (login 10/min/IP; join 5/min/IP/queue). 6) The live deploy is reachable at the URLs above. |

---

## 2. Requirements & Scope Backlog

*This section corresponds to the PROJECT SCOPE and REQUIREMENTS Core Components. It is the core input for the PLANNING phase.*

Priority: **High** = must for the course MVP · **Medium** = shipped polish · **Low** = parked / out of scope.
Status vocabulary from the lecturer template: New, Backlog, Development, QA, Done.

### 2.1 Customer

| Req. ID | Feature/Requirement Name | Description / User Story | Priority | Status |
|---------|--------------------------|--------------------------|----------|--------|
| REQ-001 | Join queue | As a visitor, I want to join a queue with an optional display name and receive a ticket number so I can take a place in line without standing there. | High | Done |
| REQ-002 | Position, now-serving, ETA | As a customer, I want to see my position, the number being served, and a simple estimated wait so I know when to come back. | High | Done |
| REQ-003 | Call dialog | As a customer, I want a clear dialog when my number is called so I know to head to the counter. | High | Done |
| REQ-004 | Leave queue | As a customer, I want to leave the queue before I am called, with a confirm step, so staff are not waiting for a no-show. | High | Done |
| REQ-005 | Mark served + rejoin | As a customer, I want to confirm I have been served and join again afterwards if needed. | High | Done |
| REQ-006 | Device ticket restore | As a customer, I want my ticket restored after a reload via a private device id so I do not lose my place. | Medium | Done |
| REQ-007 | Privacy-aware waiting list | As a customer, I want the public waiting list to show ticket numbers only by default; names appear only if staff enable them. | Medium | Done |
| REQ-008 | Join toast with ETA | As a customer, I want my join confirmation to include an estimated wait when service-time data exists. | Medium | Done |

### 2.2 Operator

| Req. ID | Feature/Requirement Name | Description / User Story | Priority | Status |
|---------|--------------------------|--------------------------|----------|--------|
| REQ-009 | Operator demo mode | As a visitor, I want to preview the operator layout without a PIN so I can evaluate the product; real actions require sign-in. | Medium | Done |
| REQ-010 | PIN sign-in | As an operator, I want to sign in with a PIN so only staff can change the queue. | High | Done |
| REQ-011 | Call next + rich history | As an operator, I want to call the next customer and see history as number, name, joined, called, state, and country. | High | Done |
| REQ-012 | Skip / remove | As an operator, I want to skip or remove a waiting ticket, with a confirm step, so no-shows do not block the line. | High | Done |
| REQ-013 | Mark served (current ticket) | As an operator, I want to mark the current now-serving ticket as served — both when the queue is empty and when more tickets are waiting. | High | Done |
| REQ-014 | Capacity limit | As an operator, I want to set a maximum waiting count so the line cannot grow without bound. | High | Done |
| REQ-015 | Reset queue | As an operator, I want to reset the whole queue, with a confirm step, when a session ends. | High | Done |
| REQ-016 | History export | As an operator, I want to export history as CSV, JSON, or Markdown for records and coursework evidence. | Medium | Done |
| REQ-017 | Board names toggle | As an operator, I want a setting to show display names on the public board — off by default for privacy. | Medium | Done |

### 2.3 System

| Req. ID | Feature/Requirement Name | Description / User Story | Priority | Status |
|---------|--------------------------|--------------------------|----------|--------|
| REQ-018 | Live queue state | As a system, I want one Durable Object per `queueId` so concurrent joins and calls are serialized correctly. | High | Done |
| REQ-019 | SSE + HTTP split | As a system, I want live updates over SSE and mutations over HTTP so the board stays fresh without polling. | High | Done |
| REQ-020 | Rate limits | As a system, I want login limited to 10 failed attempts/min/IP and join to 5/min/IP/queue so abuse is contained. | High | Done |
| REQ-021 | CORS allow-list | As a system, I want CORS origins read from worker environment config so only the SPA can call the API. | High | Done |
| REQ-022 | No external database | As a system, I want all live state in Durable Objects (no D1 / KV / R2) so the free-tier path stays simple. | High | Done |
| REQ-023 | Multi-queue URLs | As a system, I want multiple queues via a `queueId` in the URL (default UI queue `main`) so different counters stay isolated. | High | Done |
| REQ-024 | Public board page | As a system, I want a read-only live board for counter monitors. | Medium | Done |
| REQ-025 | Operator list pagination | As an operator, I want custom page sizes (5/10/15/20) on the waiting and history lists. | Medium | Done |

### 2.4 Out of scope (explicit)

| Item | Why out |
|------|---------|
| Multi-counter / multi-location organisations | Course MVP: one line per `queueId` |
| Full RBAC / OAuth customer accounts | Skipped for the course MVP — PIN plus signed session only |
| D1 / external history database | Contradicts the Durable-Object-only architecture decision |
| SMS / push notifications | No paid SaaS; not required for the demo |
| Billing / SaaS onboarding | Outside the course period |

### 2.5 Intention vs shipped (honest deltas)

| Early idea in `docs/product/scope.md` | Shipped reality |
|---------------------------------------|-----------------|
| D1 as the ticket / session / account store | **No D1** — Durable Objects only |
| Staff accounts with roles | **PIN + signed session**; a demo mode for unauthenticated preview |
| Join rate limit deferred until the API existed | **Implemented** — `RateLimitDO`, 5/min/IP/queue |

---

## 3. The Practical Project-Management Pack (Delivery Roadmap)

*This section combines the SCHEDULE & TIME and COST & BUDGET Core Components into a simplified roadmap / WBS.*

| Milestone / Release | Target Date | Description & Key Features Included | Status |
|---------------------|-------------|--------------------------------------|--------|
| Milestone 0: Scaffold + control plane | 2026-10-04 | pnpm workspace, documentation split, maintainer focus system, architecture lock (Durable Object + SSE + PIN). | Completed |
| Milestone 1: Queue core | 2026-10-05 | `QueueDO` join/call/skip/remove/reset/settings, SSE board, Hono routes, CORS, operator PIN, login rate limit. | Completed |
| Milestone 2: Live deploy | 2026-10-05 | Worker + Durable Objects + Pages live on the free Cloudflare tier; SPA, auth, SEO/PWA. | Completed |
| Milestone 3: Production-ready v1 | 2026-10-05 | Capacity, ticket metadata, call dialog, in-app docs, toasts, rolling ETA, operator stats. | Completed |
| Milestone 4: Ops hardening | 2026-10-06 | `RateLimitDO`, D1 removed, device ticket restore, pagination, history export, board page, confirm dialogs, action locks. | Completed |
| Milestone 5: Demo + privacy polish | 2026-10-07 | Operator demo mode; Slice A privacy-aware lists and richer history; Slice B Mark served; Slice C board names toggle, join ETA toast, Guide rate-limits section. | Completed |
| Milestone 6: Course pack + polish | 2026-10-07 | This Management Pack draft; worker root hides `ALLOWED_ORIGINS`; `ENV=production`; MIT LICENSE; SSE reconnect fix. | Completed |
| Milestone 7: Pack v1 + repo doc clean-up | 2026-10-12 | Submission-ready pack in Markdown; stale notes in the product and architecture docs corrected; live end-to-end smoke check passed on production. | Completed |
| Milestone 8: Weekly reporting to closure | 2026-10-13 → 2026-10-26 | Genuine weekly status dashboards on elapsed course weeks — monitoring and control only, no new scope. | In Progress |
| Project Closure + final submission | 31/10/26 | Final pack submitted and formally accepted, retrospective, handover (repo + live URLs + docs). | Planned |

![QueueLess delivery roadmap](assets/roadmap.png)

*Figure 1 — Delivery roadmap. The build week is compressed into 2026-10-04 → 2026-10-07; weekly reporting then runs on real elapsed weeks through the 31/10/26 closure. Regenerate with `python3 scripts/generate-roadmap.py`.*

**Budget / cost:** zero cash. Hosting is the Cloudflare free tier (Workers, Pages, Durable Objects). One secret (`OPERATOR_PIN`). No paid APIs.

### Delivery note — schedule vs elapsed time

The build ran across **2026-10-04 to 2026-10-07**: the commit history in the public repository `https://github.com/zamdevio/queueless` (37 commits, MIT licensed) is the unedited receipt of that timeline. The course models an 11-week cycle; this project compressed implementation into a few days because it was built with an agentic coding assistant, which removed most of the time such a cycle budgets for writing, debugging, and looking things up. The honest caveats, stated plainly: what was compressed is **elapsed calendar time, not the management steps** — the charter, backlog, milestones, roles, risk register, and change log were all produced, and every scope decision is recorded in §6 — but those planning documents were written inside the same window, in part after the code existed, rather than week-by-week ahead of it. Monitoring and control therefore continue on **real elapsed weeks** from 2026-10-12 up to the 31/10/26 closure; the weekly dashboards for those weeks are genuine and unfilled in advance — see §7 and `weekly-status-log.md`.

---

## 4. Resource & Team Management

*This section corresponds to the RESOURCE & TEAM Core Component and defines who is involved in the SDLC.*

**Team model:** the lecturer tracker lists **QueueLess — Digital Campus Queue** under a **single student**, Abdisamed Mohamed Farah (the tracker records the family name first, as Farah Abdisamad). This is an **individual project**, not a four-to-five person group. Course materials describe rotating team roles; for this submission one person covers the SDLC roles below.

| Name | Core Project Role (from SDLC Roles) | Primary Responsibilities |
|------|-------------------------------------|--------------------------|
| Abdisamed Mohamed Farah | Project Manager (Delivery Plan) | Plans milestones against the 31/10/26 tracker end date, keeps `maintainer/phases/focus.md` to a maximum of three focus items, tracks risks and change control. |
| Abdisamed Mohamed Farah | Product Owner (Value & Priorities) | Owns the MVP cut (anonymous tickets, operator loop), prioritises add-on slices A → B → C, accepts shipped receipts. |
| Abdisamed Mohamed Farah | Technical Lead (Architecture & Standards) | Locks the stack: Hono Worker, `QueueDO` per `queueId`, SSE + HTTP, PIN sessions, Durable-Object-only (no D1), TypeScript and health gates. |
| Abdisamed Mohamed Farah | Developer (Build) | Implements the SPA views, worker routes, Durable Objects, rate limits, export, and board privacy toggle. |
| Abdisamed Mohamed Farah | UX/UI Designer (User Journeys) | Designs the customer join → call → leave flow, operator dashboard, public board, in-app docs, and demo mode. |
| Abdisamed Mohamed Farah | QA/Test Lead (Quality Assurance) | Maintains the Vitest worker tests (10 passing), Durable Object unit tests for serve and settings, the `pnpm typecheck && build && test && knip` gate, and the policies script. |
| Abdisamed Mohamed Farah | DevOps Engineer (CI/CD, Environments) | Owns the free Cloudflare deploy path, `wrangler.jsonc` environment config, secrets via `wrangler secret put`, and the Pages + Worker URLs. |
| Abdisamed Mohamed Farah | Security/Data Lead (Compliance) | Owns PIN plus HMAC session, login and join rate limits, hashed IP metadata, privacy-default board names, and the no-customer-PII policy. |

**Environments:** local `pnpm web:dev` (port 5173) and `pnpm worker:dev` (port 8787); production is the Pages SPA plus the Worker API at the URLs above.

---

## 5. Risk & Issues Register

*This section corresponds to the RISK Core Component and the RISK & ISSUES Management Process.*

| Risk ID | Risk Description | Prob. | Impact | Mitigation Plan | Status |
|---------|------------------|-------|--------|-----------------|--------|
| R-001 | Operator PIN brute-force login | Medium | High | `RateLimitDO`: 10 failed logins / 60s / IP → HTTP 429 with `Retry-After`; HMAC session TTL 12h. | Open (monitored) |
| R-002 | CORS misconfiguration after a Pages deploy leaves the API unreachable from the SPA | Medium | High | `ALLOWED_ORIGINS` in `wrangler.jsonc`; CORS section in the in-app Guide; redeploy the worker when the origin changes. | Open (ops step) |
| R-003 | Free-tier Cloudflare limits (CPU / Durable Object usage) | Low | Medium | Stateless HTTP mutations; the Durable Object holds only live queue state; no external database egress. | Accepted |
| R-004 | Durable Object concurrency bugs (double call-next or double serve) | Low | High | All mutations serialized in one Durable Object per `queueId`; UI action locks; unit tests for serve and settings semantics. | Mitigated |
| R-005 | Public join spam from a single network | Medium | Medium | Join rate limit of 5/min/IP/queue; `maxWaiting` capacity returns 409 when full. | Mitigated |
| R-006 | Name leakage on the public board | Low | Medium | The board and student waiting list are numbers-only by default; staff must enable `showNamesOnBoard`. | Mitigated |
| R-007 | SSE reconnect storms and client churn | Medium | Medium | The student view subscribes with `[queueId]` only; snapshot updates keep identity stable; the EventSource closes on unmount. | Mitigated |
| R-008 | Lost tickets if a Durable Object storage write fails | Low | Medium | State is persisted on every mutation; Durable Object storage is the source of truth between writes. | Mitigated |
| R-009 | Scope creep (D1, RBAC, multi-counter) | Medium | Medium | Explicit out-of-scope table; a maximum-three-focus discipline in the maintainer phase docs. | Controlled |
| R-010 | Solo contributor bus factor of 1 | High | Medium | Repository docs, `AGENT.md`, the in-app Development guide, and this pack as handover. | Accepted (course context) |

---

## 6. Change Control Log

*This section corresponds to the CHANGE MANAGEMENT Core Component and the CHANGE CONTROL Management Process.*

| Change ID | Feature Affected | Requested By | Description of Change / Scope Expansion | Impact Analysis (Cost, Schedule, Scope, Quality, Risk) | Decision |
|-----------|------------------|--------------|----------------------------------------|-------------------------------------------------------|----------|
| C-001 | Runtime / data store | Project owner (architecture lock) | Drop the planned D1 database; keep all live state in Durable Objects. | Scope: reduced. Schedule: no delay. Cost: none. Risk: lower operational surface. Quality: fewer moving parts. | Approved |
| C-002 | Operator auth | Project owner | Replace full accounts and RBAC with operator PIN plus a signed session for the course MVP. | Scope: reduced. Schedule: faster MVP. Cost: none. Risk: weaker multi-role model (accepted). Quality: adequate for a single-operator demo. | Approved |
| C-003 | Login abuse control | Project owner | Add a dedicated `RateLimitDO` for login failures (10/min/IP). | Scope: small addition. Schedule: same day. Cost: none. Risk: lower. Quality: higher. | Approved |
| C-004 | Join abuse control | Project owner | Extend rate limiting to join (5/min/IP/queue) and add a capacity 409 response. | Scope: small addition. Schedule: same day. Cost: none. Risk: lower. Quality: higher. | Approved |
| C-005 | Ticket privacy (Slice A) | Product decision | Student waiting list becomes number-only; operator history becomes richer (name, joined, called, country). | Scope: UI only. Schedule: one day of polish. Cost: none. Risk: lower (privacy). Quality: better operator value. | Approved |
| C-006 | Operator Mark served (Slice B) | Product decision | Allow the operator to mark the current now-serving ticket as served, both when the queue is empty and when further tickets are waiting; the Durable Object clears `nowServing` and records a service sample. | Scope: Durable Object behaviour plus one button. Schedule: same day. Cost: none. Risk: low (tests added). Quality: queue state is more correct. | Approved |
| C-007 | Board names gate (Slice C) | Product decision | `showNamesOnBoard` defaults to **false**; the operator gets a toggle; the student list follows the same gate; join toast ETA and the Guide rate-limits section are added. | Scope: settings plus docs. Schedule: same day. Cost: none. Risk: lower (privacy by default). Quality: clearer product story. | Approved |
| C-008 | SSE subscribe fix | Defect found in QA | The student view resubscribed on every ticket identity change, producing roughly 1,000 `/stream` requests. | Scope: bugfix. Schedule: same day. Cost: none. Risk: lower. Quality: one connection per page. | Approved |
| C-009 | Full RBAC, multi-counter, notifications | Lecturer backlog / future | Not built for the course MVP. | Scope: would expand significantly. Schedule: beyond the 31/10/26 tracker. Cost: higher. Risk: scope creep. | Deferred |

---

## 7. Weekly Status Dashboard

**Project Name:** QueueLess — Digital Campus Queue
**Week Of:** 2026-10-05 – 2026-10-12

| Metric | Status | Summary Notes |
|--------|--------|---------------|
| Overall Project Health | Green | Core system built and deployed; the MVP is complete; add-on slices A–C shipped; the Management Pack is submission-ready. |
| Schedule / Timeline | Green | Initiation, Planning, Design and Development, and Testing are complete on the lecturer tracker; Deployment and Operations are in progress toward 31/10/26. Tracker progress is 83%. |
| Budget / Costs | Green | Zero cash cost — the Cloudflare free tier only (Workers, Pages, Durable Objects, one secret). |
| Quality & QA | Green | `typecheck`, `build`, `test` (10 passing), and `knip` are green; Durable Object tests cover serve and settings; the SSE reconnect defect was found and fixed. An end-to-end production smoke check passed in this week. |
| Key Risks & Blockers | Yellow | No hard blockers. Remaining: final submission of this pack before 31/10/26, and keeping the weekly cadence through closure (the stale-doc tidy-up flagged in earlier drafts is done). |

### Key Victories (This Week)

- Full customer loop live: join → position and ETA → call dialog → leave / mark served / rejoin.
- Operator dashboard: PIN auth, demo mode, call next, skip/remove, Mark served, capacity setting, stats, history export.
- Public board and student waiting list are privacy-default (numbers only unless the operator enables names).
- Rate limits enforced through `RateLimitDO`; the architecture is Durable-Object-only with D1 removed.
- Live deploys in place: Pages SPA plus Worker API, health gates green, 10 worker tests passing.

### Critical Next Decisions

1. Submit this Management Pack on or before **31/10/26**.
2. Keep the weekly cadence running for the remaining course weeks so §7 reflects real elapsed time rather than one compressed week.
3. Confirm the production smoke check once more after any further deploy.
4. Park future work (RBAC, multi-counter, notifications) unless a focus slot frees after project closure.

### Reporting cadence to closure

| Dashboard | Week of | State |
|-----------|---------|-------|
| Build week (above) | 2026-10-05 – 2026-10-12 | Filled |
| Course week 2 | 2026-10-13 – 2026-10-19 | Real elapsed week — template in `weekly-status-log.md` |
| Course week 3 | 2026-10-20 – 2026-10-26 | Real elapsed week — template in `weekly-status-log.md` |
| Closure week | 2026-10-27 – 2026-10-31 | Formal acceptance and retrospective — template in `weekly-status-log.md` |

---

## Appendix — evidence map

| Pack section | Source of truth |
|--------------|-----------------|
| Charter / users / metrics | `docs/product/purpose.md`, `docs/course/assignment-1.md` |
| REQ backlog | This pack §2, verified against the live product |
| Milestones | `maintainer/shipped/README.md`, `maintainer/phases/focus.md` |
| Roles / tooling | Root `package.json`, lecturer tracker row (recorded there as Farah Abdisamad) |
| Build timeline | Public repo `https://github.com/zamdevio/queueless` — 37 commits, 2026-10-04 → 2026-10-07 |
| Risks | This pack §5, `docs/product/policies.md` |
| Change log | `docs/architecture/overview.md` plus shipped receipts |
| Status | Lecturer tracker (Deployment + Operations in progress) plus this §7 |

**Live smoke (manual):** open `https://thequeueless.pages.dev/student/main`, join the queue; open `https://thequeueless.pages.dev/operator/main` and sign in with the PIN; call next; confirm the board page updates.

**Health gates:** `pnpm typecheck && pnpm build && pnpm test && pnpm knip`

**Policies script:** `BASE_URL=https://queueless.zamdevio.workers.dev pnpm test:policies`
