# Queue — implementation guide

The rules live in `packages/core`; `QueueDO` only loads state, calls the engine, saves and broadcasts.

## State (`QueueState`, per branch per day)

- `tickets`: number, serviceId, status (`waiting` · `called` · `served` · `no_show` · `cancelled`), tokenHash, channel, times, recalls, counterId
- `counters`: open flag, current ticket
- `nextNumber` per service, `samples` per service (service seconds), `calls` (last 5), `fallback`, idempotency records

## Actions (`applyAction`)

| Action | Rule |
|--------|------|
| `call_next` | Counter must be open and idle; takes the oldest waiting ticket among the counter's services. If the counter already has a ticket, returns it as `repeated`. |
| `recall` | Re-announces the current ticket; increments `recalls`; moves it to the top of the last-calls list. |
| `complete` | Serves the current ticket; records a service-time sample (20 s–45 min only). |
| `no_show` | Only after 2 recalls. |
| `skip` | Sends the current ticket to the back of its line. |
| `requeue` | Puts a no-show ticket back in line. |
| `set_open` / `set_fallback` | Open/pause a counter; paper fallback for the hall (joins refused). |

Every action carries a `requestId`; the result is remembered for 10 minutes.

## Day boundary

`rollover` runs on the first request of a new day and the alarm at the next MYT midnight runs `deleteAll()`; only `aggregates` (31 days) are written back.
