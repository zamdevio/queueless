import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = join(root, "docs/screenshots");
const artifacts = "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });
mkdirSync(artifacts, { recursive: true });

const base = process.env.WEB_URL || "http://127.0.0.1:5173";
const shots = [
  { name: "citizen-ticket-desktop", path: "/citizen/district-demo", width: 1280, height: 800 },
  { name: "citizen-ticket-mobile", path: "/citizen/district-demo", width: 390, height: 844 },
  { name: "operator-dashboard-desktop", path: "/operator/district-demo", width: 1280, height: 900 },
  { name: "operator-dashboard-mobile", path: "/operator/district-demo", width: 390, height: 844 },
  { name: "public-board-desktop", path: "/board/district-demo", width: 1280, height: 800 },
  { name: "public-board-mobile", path: "/board/district-demo", width: 390, height: 844 },
];

const browser = await chromium.launch();
for (const shot of shots) {
  const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height } });
  await page.goto(`${base}${shot.path}`, { waitUntil: "networkidle" });
  if (shot.path.includes("citizen")) {
    const select = page.locator('select[aria-label="Service type"]');
    if (await select.count()) {
      await select.selectOption({ index: 0 });
    }
    const join = page.getByRole("button", { name: /Get ticket/i });
    if (await join.isVisible()) {
      await join.click();
      await page.waitForTimeout(1500);
    }
  }
  const file = join(outDir, `${shot.name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  await page.screenshot({ path: join(artifacts, `${shot.name}.png`), fullPage: true });
  await page.close();
  console.log("wrote", file);
}
await browser.close();