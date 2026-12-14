# UI screenshots

Captured from local dev (`pnpm worker:dev` + `pnpm web:dev`) against branch `district-demo`.

| File | View |
|------|------|
| `citizen-ticket-desktop.png` | Citizen ticket after join (1280px) |
| `citizen-ticket-mobile.png` | Citizen ticket (390px) |
| `operator-dashboard-desktop.png` | Operator demo / layout (1280px) |
| `operator-dashboard-mobile.png` | Operator (390px) |
| `public-board-desktop.png` | Public counter board (1280px) |
| `public-board-mobile.png` | Public board (390px) |

Regenerate: `WEB_URL=http://localhost:5173 node maintainer/scripts/capture-screenshots.mjs` (with dev servers running).