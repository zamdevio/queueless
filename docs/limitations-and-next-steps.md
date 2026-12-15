# Limitations and next steps

The prototype is a working demonstration of the plan's core journey. It is not a pilot-ready system. These limitations match section 5 of the plan.

## Limitations

- **One demo centre.** One branch (`dsc-demo`, "District Service Centre (Demo)") with sample counters (1–4) and service types (A, B, C). It is not a real centre and no agency is involved.
- **Demo service times.** The ETA uses the configured defaults (6, 3 and 4 minutes) until 5 real service times exist for a service that day, and says "estimate" while it does. Samples under 20 s or over 45 min are ignored as outliers.
- **Near-turn and call alerts work only while the page is open.** There are no push or SMS notifications (SMS deferred to Release 2 by CR-01). Sound needs the browser to allow audio; vibration does not work on iPhone Safari. The full-screen call alert and banner always show.
- **Not load-tested at pilot scale.** The plan's load test (100 joins in 10 minutes, 60 SSE connections, p95 under 5 s) has not been run. One Durable Object per branch is the single writer, which is simple and consistent but a hard ceiling per centre.
- **Rate limiting is per network.** Many citizens on the centre's Wi-Fi share one IP, so the plan's 5 joins/min limit may need tuning after the WP1 site survey.
- **No accessibility audit with real users** and no UAT with real officers. Contrast was designed to WCAG AA and checked by hand, not audited.
- **BM/EN copy** now covers every screen, including the operator dashboard, through the i18n catalogs ([i18n.md](./i18n.md)). The BM text has not been reviewed by a native editor.
- **Sessions cannot be revoked** before they expire (4 h). There is no admin console, multi-centre management or PIN rotation UI.
- **Exit survey** is a placeholder page; the prototype collects no answers.
- **Daily summary** holds counts for the last 31 days in the branch's Durable Object. There is no separate analytics store, by design.
- **Legacy PIN secret still present.** Production now has `OPERATOR_PIN_HASHES`, `SESSION_SECRET` and `RATE_LIMIT_SECRET`. The old `OPERATOR_PIN` secret is still on the Worker but is ignored for `dsc-demo` because a hash exists; it can be deleted with `wrangler secret delete OPERATOR_PIN` once nobody needs the fallback.

## Next steps (from the plan)

1. WP1 baseline counts at the pilot centre (average wait, no-show rate, daily volume) to confirm assumptions A1–A2.
2. Load test to the plan's numbers and fix anything above the 5 s p95 target.
3. Accessibility review with older citizens and a BM copy review (M2 design sign-off).
4. Run the daily privacy check on the deployed `queueless` Worker and `thequeueless` Pages project (both deployed 15 Dec 2026).
5. UAT with 3 officers and the floor supervisor (40 scripted tickets, including recall, no-show and the fallback drill).
6. Go/no-go (M4), pilot (M5), evaluation against O1–O7 (M6).
