# Web

Surface: `apps/web` (`@queueless/web`), deployed to Pages project `thequeueless`.

- React 18 + Vite; small pushState router (`src/lib/router.tsx`).
- Routes: `/`, `/privacy`, `/survey`, `/b/:id`, `/b/:id/ticket`, `/b/:id/counter`, `/b/:id/board`, `/b/:id/kiosk`.
- API base: `VITE_API_URL`; production default `https://queueless.zamdevio.workers.dev`.
- Languages: typed EN/BM catalogs and `I18nProvider` in `src/i18n`; see `docs/i18n.md`.
- Live data: `useBoard` (SSE with backoff, live/reconnecting badge).
- Storage: citizen ticket token in `localStorage`; operator session in `sessionStorage`; language choice in `localStorage` (`ql.locale`).
- Headers: `public/_headers` (strict CSP, no inline scripts, `connect-src` = Worker only).
- `public/sw.js` unregisters the old PWA service worker.
