# Phase 03 — Rebrand the UI

**Goal:** Keep the QueueLess name; new accessible palette, new logo and screens for citizens, officers, the hall board and the assisted tablet, in BM and English.

**Plan link:** Plan scope, AC1–AC8, CR-01 (near-turn alert), outcome O5, WP2 (UX and BM/EN copy), WP4 (citizen app), WP5 (operator dashboard), WP6 (board).

**Branch:** `service-counters` (local, uncommitted until the owner reviews the screenshots).

Slice format: id · goal · files touched · acceptance · depends on · status. Tick a box only when the slice is finished and verified.

| Slice | Title | Status |
|-------|-------|--------|
| P3.1 | Palette and logo | done |
| P3.2 | Citizen join and ticket | done |
| P3.3 | Counter officer dashboard | done |
| P3.4 | Hall board | done |
| P3.5 | Assisted-join tablet | done |
| P3.6 | BM / EN | done |
| P3.7 | Privacy page and survey placeholder | done |
| P3.8 | One theme system, theme switch, wide layouts | done |

## P3.1 — Palette and logo

- [x] Done

**Goal:** WCAG AA colour tokens (ink #0f1b2d, primary #0b5f73, accent #ffc94d, success, danger) and a new teal logo.

**Files:** `apps/web/src/styles.css`, `apps/web/src/components/Logo.tsx`, `apps/web/public/icons/*`

**Acceptance:**
- [x] Body text and buttons meet 4.5:1 contrast
- [x] Logo works at 32 px and as an app icon

**Depends on:** —

## P3.2 — Citizen join and ticket

- [x] Done

**Goal:** Choose a service with one tap; the ticket screen shows number, position, now serving and the ETA labelled as an estimate.

**Files:** `apps/web/src/views/JoinView.tsx`, `TicketView.tsx`, `lib/format.ts`

**Acceptance:**
- [x] Join asks only for the service (AC1)
- [x] Near-turn banner, sound and vibration (AC4)
- [x] Full-screen call alert with the counter number (AC5)
- [x] Served screen with survey link (AC7)
- [x] Ticket restores after reload (AC8)

**Depends on:** P3.1

## P3.3 — Counter officer dashboard

- [x] Done

**Goal:** PIN sign-in, choose counter, then Serve / Recall / Skip / No-show / Call next, missed list with requeue.

**Files:** `apps/web/src/views/CounterView.tsx`

**Acceptance:**
- [x] No-show stays disabled until 2 recalls (AC6)
- [x] Supervisor can download the daily CSV and switch paper fallback

**Depends on:** P3.1

## P3.4 — Hall board

- [x] Done

**Goal:** Bilingual board with now serving per counter, last 5 calls, next in line and a QR code to join.

**Files:** `apps/web/src/views/BoardView.tsx`, `components/QrCode.tsx`

**Acceptance:**
- [x] Readable at 1440 px and on a phone
- [x] Fallback banner when paper mode is on

**Depends on:** P3.1

## P3.5 — Assisted-join tablet

- [x] Done

**Goal:** Kiosk screen for citizens without a phone; prints nothing and keeps no token.

**Files:** `apps/web/src/views/KioskView.tsx`

**Acceptance:**
- [x] Joins are counted as channel `kiosk`
- [x] Ticket number shown big, then the screen resets

**Depends on:** P3.2

## P3.6 — BM / EN

- [x] Done

**Goal:** Language toggle for citizen screens and the board.

**Files:** `apps/web/src/lib/i18n.ts`, `components/Shell.tsx`

**Acceptance:**
- [x] Choice persists on the device

**Depends on:** P3.2

**Notes:** Operator dashboard is English only; BM text still needs a native review (see limitations).

## P3.7 — Privacy page and survey placeholder

- [x] Done

**Goal:** Plain-language privacy notice; survey page that collects nothing in the prototype.

**Files:** `apps/web/src/views/PrivacyView.tsx`, `SurveyView.tsx`

**Acceptance:**
- [x] Privacy page matches docs/privacy-and-security.md

**Depends on:** —

## P3.8 — One theme system, theme switch, wide layouts

- [x] Done

**Goal:** Every page, including the hall board and the tablet, uses the same light/dark tokens; a header switch offers light, dark and system (default); desktop layouts use the full width with grid/flex while phones stay compact.

**Files:** `apps/web/public/theme-init.js`, `apps/web/index.html`, `apps/web/src/lib/theme.ts`, `components/ThemeToggle.tsx`, `components/Shell.tsx`, `views/BoardView.tsx`, `views/KioskView.tsx`, `views/HomeView.tsx`, `views/TicketView.tsx`, `styles.css`

**Acceptance:**
- [x] Board has no separate colour scheme; it follows the chosen theme
- [x] First visit follows the device; the choice persists in `localStorage` (`ql.theme`), a device preference only
- [x] Theme is applied by a `<head>` script before first paint (no flash; CSP-safe, `script-src 'self'`)
- [x] No horizontal overflow at 320, 390, 768, 1024, 1440, 1920 px, light and dark
- [x] Bilingual BM/EN text unchanged
- [x] e2e check [U1] passes

**Depends on:** P3.1
