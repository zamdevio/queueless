# Acceptance criteria — government service counter prototype

Demo branch: `district-demo` (District Service Centre). Service types **A** licence, **B** payments, **C** enquiries. Four counters mapped in `@queueless/shared`.

| ID     | Criterion                                                                                                | Priority |
| ------ | -------------------------------------------------------------------------------------------------------- | -------- |
| AC-001 | A citizen selects a service type and receives a ticket with the correct prefix (e.g. A001).              | High     |
| AC-002 | A waiting citizen sees position in line for their service type only.                                     | High     |
| AC-003 | Counter staff can call the next waiting ticket for a chosen counter (service type aligned).              | High     |
| AC-004 | Staff or citizen can mark the current ticket served; counter clears and service time sample is recorded. | High     |
| AC-005 | Staff can mark a called ticket as no-show; ticket is skipped and counter clears.                         | High     |
| AC-006 | Staff can recall the ticket currently at a counter (re-announce).                                        | Medium   |
| AC-007 | ETA uses rolling average service time per service type × position.                                       | High     |
| AC-008 | Public board shows now serving per counter, live over SSE.                                               | High     |
| AC-009 | Operator signs in with a PIN scoped to the branch.                                                       | High     |
| AC-010 | Citizen receives a call dialog when their ticket is called or recalled.                                  | Medium   |
