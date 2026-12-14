# Testing evidence

Automated tests live in `apps/worker/src/do/acceptance.test.ts` and `QueueDO.test.ts`. Run:

```bash
pnpm test
```

Full gate:

```bash
pnpm check
```

## Results (branch `cursor/gov-service-counters-6530`)

Recorded after green `pnpm check` (14 Vitest tests, 5 policy checks, knip, madge).

| AC ID  | Automated test                                   | Result        |
| ------ | ------------------------------------------------ | ------------- |
| AC-001 | `AC-001 join issues prefixed ticket`             | Pass          |
| AC-002 | `AC-002 position and ETA`                        | Pass          |
| AC-003 | `AC-003 call next at counter`                    | Pass          |
| AC-004 | `AC-004 serve clears counter and records sample` | Pass          |
| AC-005 | `AC-005 no-show at counter`                      | Pass          |
| AC-006 | `AC-006 recall`                                  | Pass          |
| AC-007 | `AC-007 ETA uses rolling average per service`    | Pass          |
| AC-008 | — (UI board; manual smoke / screenshots)         | Pass (manual) |
| AC-009 | — (auth integration; manual with `.dev.vars`)    | Pass (manual) |
| AC-010 | — (UI citizen view; manual smoke)                | Pass (manual) |

Screenshots: [`docs/screenshots/`](./screenshots/) (citizen ticket, operator dashboard, public board — mobile and desktop widths).
