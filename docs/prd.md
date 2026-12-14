# PRD — QueueLess public service counters (Malaysia)

## Problem

Citizens at district service centres wait without reliable information on turn order or wait time. Staff call numbers verbally or with paper slips; only people near the counter hear updates.

## Solution

QueueLess lets citizens join a **branch queue** from a phone (QR at entrance), choose a **service type**, and follow **position**, **now serving**, and **ETA**. Counter staff run a **PIN-protected dashboard** per branch: call next, recall, mark served, and no-show. A **public board** shows now serving at each counter.

## Users

| User          | Need                                           |
| ------------- | ---------------------------------------------- |
| Citizen       | Ticket, wait transparency, clear call signal   |
| Counter staff | Fair order per service type, fast desk actions |
| Hall monitor  | Read-only multi-counter display                |

## MVP scope (this prototype)

- Branch `district-demo` with three service types and four counters
- Ticket format `A012` (prefix + sequence)
- ETA from rolling average service time per service type
- SSE live updates; Cloudflare Workers + Durable Objects only

## Out of scope

Campus/university positioning, real agency branding, external databases, citizen accounts, SMS.
