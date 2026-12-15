#!/usr/bin/env node
// End-to-end walk of the plan's core journey in headless Chrome against the local dev servers.
//   pnpm dev            (wrangler dev on :8787 + vite on :5173, fresh local state)
//   E2E_PIN=246810 SHOTS_DIR=/path pnpm e2e
// Produces PNG screenshots and e2e-results.json (one row per acceptance check).
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const WEB = process.env.E2E_WEB ?? "http://localhost:5173";
const API = process.env.E2E_API ?? "http://localhost:8787";
const PIN = process.env.E2E_PIN ?? "246810";
const SHOTS = process.env.SHOTS_DIR ?? "maintainer/temp/shots";
const CHROME = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
// Only the Durable Object storage is scanned: wrangler dev also keeps its own local request-trace
// store (v3/observability), which is a dev tool, not data the Worker writes.
const STATE_DIR = process.env.E2E_STATE_DIR ?? "apps/worker/.wrangler/state/v3/do";
const B = "dsc-demo";
mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(id, description, pass, detail = "") {
  results.push({ id, description, result: pass ? "PASS" : "FAIL", detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${description}${detail ? ` (${detail})` : ""}`);
}

async function api(path, init = {}) {
  const res = await fetch(`${API}/api/branches/${B}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const text = await res.text();
  try {
    return { status: res.status, body: JSON.parse(text) };
  } catch {
    return { status: res.status, body: text };
  }
}
const seed = async (serviceId) => (await api("/tickets", { method: "POST", body: JSON.stringify({ serviceId }) })).body;
const snapshot = async () => (await api("")).body.snapshot;
let opToken = "";
const act = (body) =>
  api("/operator/actions", {
    method: "POST",
    headers: { Authorization: `Bearer ${opToken}` },
    body: JSON.stringify(body),
  });

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});
// The journey runs in English: every context asks for en-US, so a machine set to another language
// does not switch the UI to Bahasa Melayu. The language checks (L1) set their own locales.
const mobileOpts = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: "en-US",
};
const desktopOpts = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "en-US" };
const shot = (page, name, full = false) => page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: full });
const settle = (ms = 600) => new Promise((r) => setTimeout(r, ms));

try {
  opToken = (await api("/operator/login", { method: "POST", body: JSON.stringify({ pin: PIN }) })).body.token;
  check("S1", "Operator PIN sign-in returns a short-lived session", Boolean(opToken));

  // Home + logo
  const home = await (await browser.newContext(desktopOpts)).newPage();
  await home.goto(WEB, { waitUntil: "networkidle" });
  await shot(home, "home-desktop");
  await home.locator(".topbar .logo").screenshot({ path: join(SHOTS, "logo-wordmark.png") });
  await home.goto(`${WEB}/icons/icon.svg`);
  await home.setViewportSize({ width: 512, height: 512 });
  await shot(home, "logo-icon");
  const homeM = await (await browser.newContext(mobileOpts)).newPage();
  await homeM.goto(WEB, { waitUntil: "networkidle" });
  await shot(homeM, "home-mobile");

  // Display boards open from the start so they receive live updates.
  const boardD = await (await browser.newContext(desktopOpts)).newPage();
  await boardD.goto(`${WEB}/b/${B}/board`, { waitUntil: "networkidle" });
  const boardM = await (await browser.newContext(mobileOpts)).newPage();
  await boardM.goto(`${WEB}/b/${B}/board`, { waitUntil: "networkidle" });

  // Four people already waiting for licence renewal.
  for (let i = 0; i < 4; i++) await seed("A");

  // --- Citizen on a phone (AC1)
  const citizenCtx = await browser.newContext(mobileOpts);
  const citizen = await citizenCtx.newPage();
  await citizen.goto(`${WEB}/b/${B}`, { waitUntil: "networkidle" });
  await citizen.getByRole("heading", { name: "Choose your service" }).waitFor();
  await settle();
  await shot(citizen, "customer-join-mobile");
  check(
    "AC1",
    "Join screen asks for no name, phone or IC number",
    // The header theme and language switches are radio buttons; the check is about fields that could take identity.
    (await citizen.locator("main input, main textarea, main select").count()) === 0,
  );
  const t0 = Date.now();
  await citizen.locator("button.service", { hasText: "Licence & permit renewal" }).click();
  await citizen.locator(".ticket__number").waitFor();
  await citizen.locator(".ticket__stats").waitFor();
  const joinMs = Date.now() - t0;
  const myNumber = (await citizen.locator(".ticket__number").textContent())?.trim();
  check(
    "AC1",
    "Ticket with position and ETA appears within 3 s",
    joinMs <= 3000 && myNumber === "A005",
    `${myNumber} in ${joinMs} ms`,
  );
  const etaLabel = await citizen.locator(".ticket__stats dd").nth(1).textContent();
  check(
    "AC3",
    "ETA uses the configured default and is labelled estimate (<5 samples)",
    /estimate/.test(etaLabel ?? ""),
    etaLabel ?? "",
  );
  check("AC4", "No near-turn banner while 4 tickets are ahead", (await citizen.locator(".near").count()) === 0);

  // --- Second citizen on a desktop browser + other arrivals
  const citizen2Ctx = await browser.newContext(desktopOpts);
  const citizen2 = await citizen2Ctx.newPage();
  await citizen2.goto(`${WEB}/b/${B}`, { waitUntil: "networkidle" });
  await settle();
  await shot(citizen2, "customer-join-desktop");
  await citizen2.locator("button.service", { hasText: "General enquiries" }).click();
  await citizen2.locator(".ticket__stats").waitFor();
  for (const s of ["B", "B", "B", "C", "C"]) await seed(s);

  // Assisted-join tablet
  const kiosk = await (await browser.newContext({ viewport: { width: 1024, height: 768 }, locale: "en-US" })).newPage();
  await kiosk.goto(`${WEB}/b/${B}/kiosk`, { waitUntil: "networkidle" });
  await shot(kiosk, "kiosk-tablet");
  await kiosk.locator(".kiosk__btn", { hasText: "Payments" }).click();
  await kiosk.locator(".kiosk__number").waitFor();
  await shot(kiosk, "kiosk-tablet-ticket");
  check(
    "F4",
    "Assisted-join tablet issues a ticket without a phone",
    /^B\d{3}$/.test((await kiosk.locator(".kiosk__number").textContent()) ?? ""),
  );

  await settle(800);
  await shot(citizen, "customer-ticket-mobile");
  await shot(citizen2, "customer-ticket-desktop");

  // AC8 restore
  await citizen.reload({ waitUntil: "networkidle" });
  await citizen.locator(".ticket__stats").waitFor();
  const posAfterReload = await citizen.locator(".ticket__stats dd").first().textContent();
  check(
    "AC8",
    "Reload restores the same ticket and position from the token on the phone",
    (await citizen.locator(".ticket__number").textContent())?.trim() === myNumber && posAfterReload === "5",
    `position ${posAfterReload}`,
  );

  // --- Officer at Counter 1 (desktop)
  const opCtx = await browser.newContext(desktopOpts);
  const op = await opCtx.newPage();
  await op.goto(`${WEB}/b/${B}/counter`, { waitUntil: "networkidle" });
  await shot(op, "operator-login-desktop");
  await op.locator("input[type=password]").fill(PIN);
  await op.getByRole("button", { name: "Sign in" }).click();
  await op.locator("button.service", { hasText: "Counter 1" }).click();
  await op.getByRole("button", { name: "Call next" }).waitFor();
  await settle();
  await shot(op, "operator-dashboard-idle-desktop");

  const opAction = async (name) => {
    await Promise.all([
      op.waitForResponse((r) => r.url().includes("/operator/actions")),
      op.getByRole("button", { name, exact: true }).click(),
    ]);
    await settle(400);
  };

  // R1: double tap on Call next must call exactly one citizen.
  await op.getByRole("button", { name: "Call next" }).dblclick();
  await settle(900);
  let snap = await snapshot();
  check(
    "R1",
    "Double-tapped Call next (UI) calls one ticket and skips nobody",
    snap.counters[0].current?.number === "A001" && snap.services[0].waiting.join() === "A002,A003,A004,A005",
    `counter1=${snap.counters[0].current?.number} waiting=${snap.services[0].waiting.join(" ")}`,
  );

  // AC2 + AC4: position update reaches the phone within 5 s, banner at 3 ahead.
  const tUpd = Date.now();
  await citizen.locator(".ticket__stats dd", { hasText: /^4$/ }).first().waitFor({ timeout: 5000 });
  check(
    "AC2",
    "Position and now-serving update on the phone within 5 s without refresh",
    true,
    `${Date.now() - tUpd} ms after the call`,
  );
  const nowServing = await citizen.locator(".ticket__stats dd").nth(2).textContent();
  check("AC2", "Phone shows the number now serving", nowServing === "A001", nowServing ?? "");
  await citizen.locator(".near").waitFor({ timeout: 5000 });
  check("AC4", "Near-turn banner appears when 3 tickets are ahead", true);
  await shot(citizen, "customer-near-turn-mobile");

  // Serve A001..A004, then call the citizen (A005).
  for (let i = 0; i < 3; i++) {
    await opAction("Serve");
    await opAction("Call next");
  }
  await opAction("Serve");
  const tCall = Date.now();
  await opAction("Call next");
  await citizen.locator(".callout").waitFor({ timeout: 5000 });
  const calloutText = (await citizen.locator(".callout").innerText()).replace(/\s+/g, " ");
  check(
    "AC5",
    "Phone shows full-screen 'A005 – go to Counter 1' within 5 s",
    /A005/.test(calloutText) && /go to Counter 1/.test(calloutText),
    `${Date.now() - tCall} ms`,
  );
  await boardD.locator(".bcounter", { hasText: "A005" }).waitFor({ timeout: 5000 });
  check("AC5", "Board shows A005 at Counter 1 within 5 s", true);
  await shot(citizen, "customer-called-mobile");

  // AC6: recall alerts again; no-show unlocks after 2 recalls.
  const noShowBtn = op.getByRole("button", { name: "No-show" });
  check("AC6", "No-show is disabled before any recall", await noShowBtn.isDisabled());
  await citizen.getByRole("button", { name: "OK, I'm going" }).click();
  await opAction("Recall");
  await citizen.locator(".callout").waitFor({ timeout: 5000 });
  check(
    "AC6",
    "Recall repeats the full-screen alert on the phone",
    /Called again \(1×\)/.test(await citizen.locator(".callout").innerText()),
  );
  await opAction("Recall");
  check("AC6", "No-show unlocks after 2 recalls", await noShowBtn.isEnabled());
  await settle();
  await shot(op, "operator-dashboard-desktop");

  // AC7: served
  await opAction("Serve");
  await citizen.getByText("Served – thank you").waitFor({ timeout: 5000 });
  snap = await snapshot();
  // Service-time samples under 20 s are dropped as outliers, so a fast scripted run records none;
  // sample recording itself is covered by the unit tests tagged [AC7].
  check(
    "AC7",
    "Serve removes the ticket and the phone shows 'Served – thank you' with the survey link",
    !snap.services[0].waiting.includes("A005") &&
      snap.counters[0].current === null &&
      (await citizen.getByRole("link", { name: /anonymous survey/ }).count()) === 1,
  );
  await shot(citizen, "customer-served-mobile");
  // R2: the desktop citizen drops offline, gets called meanwhile, and catches up on reconnect.
  await citizen2Ctx.setOffline(true);
  await citizen2
    .locator(".live--reconnecting")
    .waitFor({ timeout: 15000 })
    .catch(() => {});
  const sawReconnecting = (await citizen2.locator(".live--reconnecting").count()) > 0;
  await act({ type: "call_next", counterId: 4 });
  await citizen2Ctx.setOffline(false);
  await citizen2.locator(".callout").waitFor({ timeout: 25000 });
  check(
    "R2",
    "SSE reconnects after going offline and shows the call that happened meanwhile",
    true,
    sawReconnecting ? "badge showed Reconnecting…" : "reconnected",
  );
  await settle();
  await shot(citizen2, "customer-called-desktop");

  // Other counters (API) to fill the board; server-side double tap check.
  const [x, y] = await Promise.all([
    act({ type: "call_next", counterId: 3, requestId: crypto.randomUUID() }),
    act({ type: "call_next", counterId: 3, requestId: crypto.randomUUID() }),
  ]);
  check(
    "R1",
    "Two concurrent Call next requests (API) return the same ticket",
    x.body.ticket?.number === y.body.ticket?.number && y.body.ticket?.number,
    `${x.body.ticket?.number} / ${y.body.ticket?.number}`,
  );
  await act({ type: "call_next", counterId: 2 });

  await settle(7000); // let the board flash settle
  await shot(boardD, "board-desktop");
  await shot(boardM, "board-mobile", true);
  const lastCalls = await boardD.locator(".lastcalls li").count();
  check(
    "AC5",
    "Board lists now-serving per counter and the last 5 calls",
    lastCalls === 5 && (await boardD.locator(".bcounter").count()) === 4,
    `${lastCalls} last calls`,
  );

  // Officer on a phone (Counter 3)
  const opM = await (await browser.newContext(mobileOpts)).newPage();
  await opM.goto(`${WEB}/b/${B}/counter`, { waitUntil: "networkidle" });
  await opM.locator("input[type=password]").fill(PIN);
  await opM.getByRole("button", { name: "Sign in" }).click();
  await opM.locator("button.service", { hasText: "Counter 3" }).click();
  await opM.getByRole("button", { name: "Serve", exact: true }).waitFor();
  await settle();
  await shot(opM, "operator-dashboard-mobile", true);

  // F3: paper fallback reaches the board.
  await opAction("Switch hall to paper fallback");
  await boardD.locator(".board__fallback").waitFor({ timeout: 5000 });
  await settle();
  await shot(boardD, "board-fallback-desktop");
  check("F3", "Supervisor fallback switch shows 'take a paper number' on the board", true);
  await opAction("Resume digital queue");

  // U1: theme follows the device on a first visit, is set before React renders, and a choice persists.
  {
    const ctx = await browser.newContext({ colorScheme: "dark", viewport: { width: 390, height: 844 } });
    const pg = await ctx.newPage();
    await pg.goto(`${WEB}/b/dsc-demo/board`, { waitUntil: "domcontentloaded" });
    const first = await pg.evaluate(() => document.documentElement.dataset.theme);
    await pg.locator('.theme input[value="light"]').check({ force: true });
    await pg.reload({ waitUntil: "domcontentloaded" });
    const kept = await pg.evaluate(() =>
      [document.documentElement.dataset.theme, localStorage.getItem("ql.theme")].join(","),
    );
    check(
      "U1",
      "Theme defaults to the system setting and a chosen theme persists without a flash",
      first === "dark" && kept === "light,light",
      `first=${first} after=${kept}`,
    );
    await ctx.close();
  }

  // L1: language. Browser default decides on a first visit (ms/id -> BM, otherwise EN), the flag
  // switcher saves the choice in ql.locale, <html lang> follows, and the board follows the same rule.
  {
    const lang = (pg) => pg.evaluate(() => document.documentElement.lang);
    const enCtx = await browser.newContext({ ...desktopOpts, locale: "en-US" });
    const enPg = await enCtx.newPage();
    await enPg.goto(`${WEB}/b/${B}`, { waitUntil: "domcontentloaded" });
    await enPg.getByRole("heading", { name: "Choose your service" }).waitFor();
    check(
      "L1",
      "First visit with an en-US browser shows English and sets html lang=en",
      (await lang(enPg)) === "en" && (await enPg.evaluate(() => localStorage.getItem("ql.locale"))) === null,
      `lang=${await lang(enPg)}`,
    );

    const msCtx = await browser.newContext({ ...mobileOpts, locale: "ms-MY" });
    const msPg = await msCtx.newPage();
    await msPg.goto(`${WEB}/b/${B}`, { waitUntil: "domcontentloaded" });
    await msPg.getByRole("heading", { name: "Pilih perkhidmatan anda" }).waitFor();
    const msBoard = await msCtx.newPage();
    await msBoard.goto(`${WEB}/b/${B}/board`, { waitUntil: "domcontentloaded" });
    await msBoard.locator(".board__sub", { hasText: "Sila tunggu nombor anda dipaparkan" }).waitFor();
    check(
      "L1",
      "First visit with an ms-MY browser shows Bahasa Melayu on the join page and the board",
      (await lang(msPg)) === "ms" && (await lang(msBoard)) === "ms",
      `join=${await lang(msPg)} board=${await lang(msBoard)}`,
    );

    // Switch to English with the flag radio (keyboard: focus + Space), reload, and check it sticks.
    await msPg.locator('.lang input[value="en"]').focus();
    await msPg.keyboard.press("Space");
    await msPg.getByRole("heading", { name: "Choose your service" }).waitFor();
    await msPg.reload({ waitUntil: "domcontentloaded" });
    await msPg.getByRole("heading", { name: "Choose your service" }).waitFor();
    const saved = await msPg.evaluate(() => localStorage.getItem("ql.locale"));
    await msBoard.reload({ waitUntil: "domcontentloaded" });
    await msBoard.locator(".board__sub", { hasText: "Please wait for your number to be shown" }).waitFor();
    check(
      "L1",
      "Flag switcher saves the choice (ql.locale); it survives a reload and applies to the board",
      saved === "en" && (await lang(msPg)) === "en" && (await lang(msBoard)) === "en",
      `saved=${saved} join=${await lang(msPg)} board=${await lang(msBoard)}`,
    );
    const bilingual = await msBoard.locator("body").innerText();
    check(
      "L1",
      "Board shows one language at a time (no side-by-side BM · EN text)",
      !/·\s*(Please|Last calls|Next in line|Scan|Counter)/.test(bilingual),
    );
    const flags = await msPg.locator(".topbar .lang svg.lang__flag").count();
    const group = await msPg.locator(".topbar .lang legend").textContent();
    check(
      "L1",
      "Header language switcher uses two flag icons with an accessible group label",
      flags === 2 && Boolean(group),
      `flags=${flags} label=${group}`,
    );
    await enCtx.close();
    await msCtx.close();
  }

  // AC9 (storage part): no raw IP and no ticket token in local Durable Object storage.
  const token = await citizen.evaluate(() => JSON.parse(localStorage.getItem("ql.ticket.dsc-demo") ?? "{}").token);
  const files = [];
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else files.push(p);
    }
  };
  try {
    walk(STATE_DIR);
  } catch {}
  const blob = files.map((f) => readFileSync(f).toString("latin1")).join("\n");
  check(
    "AC9",
    "Local Durable Object storage holds no raw IP and no ticket token",
    files.length > 0 && Boolean(token) && !blob.includes(token) && !blob.includes("127.0.0.1") && !blob.includes("::1"),
    `${files.length} storage files scanned`,
  );
} catch (err) {
  check("E2E", "Journey ran to completion", false, String(err?.message ?? err).split("\n")[0]);
} finally {
  await browser.close();
  writeFileSync(join(SHOTS, "e2e-results.json"), `${JSON.stringify(results, null, 2)}\n`);
  const failed = results.filter((r) => r.result !== "PASS").length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}
