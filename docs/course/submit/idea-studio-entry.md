# BIC2263 Student Idea Studio — QueueLess entry

Copy-paste source for the **Student Ideas** sheet (`BIC2263 Student Idea Studio.xlsx` → *Student Ideas1*). One idea per row: begin with columns A:G, score in H:L, put the final pitch in column N, and an optional link in column P. Stage labels are tracker choices: Proposed, Shortlisted, Selected, Parked.

The workbook says teams of 4–5 rotate roles each sprint. As an individual project, this entry covers a single student and the "team" discussion in step 3 was done solo.

---

## Row content (columns A:G)

| Column | Value |
|--------|-------|
| **Student name (A)** | Abdisamed Mohamed Farah |

| Category (B) | B Campus Life |
| Title (C) | QueueLess — Digital Campus Queue |
| Users & problem (D) | Campus service counters — clinic desks, admin and finance counters, food pickup — where students queue in person. Students lose time standing in a line with no idea how long the wait is, and staff manage order with paper slips or verbal calling that only the people nearby can hear. |
| Proposed solution (E) | A lightweight web app. A student opens a link or scans a QR for one queue, joins with an optional name, gets a ticket number, and watches their position, the number being served, and an estimated wait on their phone. Staff open a simple dashboard to call the next number, skip or remove a no-show, set a waiting limit, and reset the queue at the end of a session. The public board on a counter monitor shows the live queue for everyone waiting nearby. |
| Smallest working version (F) | One queue, one operator. Student joins and sees number, position, now-serving, and ETA; the operator calls next, skips, and removes; the board updates live. Anonymous tickets, no customer accounts, no historical database, free-tier hosting. |

> Name note: the sheet's Student name dropdown is the university system list, where this appears as **Farah Abdisamad** (family name first). Same person — pick the dropdown entry so this row joins to the tracker.

## Stage and scores (columns H:L)

Stage: **Selected**

| Criterion | Score (1–5) | Why |
|-----------|-------------|-----|
| Value | 5 | Waiting without information is a daily, visible pain for students; removing it saves real time. |
| Feasibility | 4 | React plus a small HTTP API is standard work; the live-queue core is one main screen per role. |
| Demo power | 5 | Two phones and a laptop show the whole story live: join, move up, get called. |
| Data safety | 5 | Anonymous tickets, no customer accounts, no personal data stored; only coarse, hashed request metadata. |
| Stretch | 4 | Concurrency, live updates, rate limiting, and optional notifications leave clear room to grow. |
| **Total** | **23 / 25** | |

## Pitch (column N) — five sentences

QueueLess is a lightweight web app that turns a campus waiting line into a fair digital queue a student can join from their phone. After opening a link or scanning a QR, a student receives a number and follows their position and estimated wait instead of standing at the counter the whole time. Staff run the same line from a simple dashboard where they call the next number, skip or remove a no-show, and reset the queue at the end of a session. Everyone waiting sees the same live view on a public board, so the order is clear and nobody has to ask who is next. The first version keeps to one queue and one operator with anonymous tickets and no personal data, which makes it small enough to build well and demonstrate live in class.

## Optional link (column P)

`https://thequeueless.pages.dev` — live app (student view, operator view, public board).

## Note for the lecturer-facing wording

The description column in this sheet should stay in proposal tense, so it says staff use "accounts and roles". The shipped build actually uses a PIN plus a signed session for the operator (full accounts and RBAC were deferred as out of scope for the course MVP). The Management Pack documents that change as C-002.
