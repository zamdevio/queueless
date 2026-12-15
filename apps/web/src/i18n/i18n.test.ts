import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { detectLocale, LOCALE_KEY, readSavedLocale } from "./detect";
import { en } from "./en";
import { ms } from "./ms";
import { formatNumber, formatTime, type Messages, translate } from "./translate";

describe("locale detection [L1]", () => {
  it("uses the saved choice before the browser languages", () => {
    expect(detectLocale("ms", ["en-US"])).toBe("ms");
    expect(detectLocale("en", ["ms-MY"])).toBe("en");
  });

  it("ignores an unknown saved value", () => {
    expect(detectLocale("fr", ["ms"])).toBe("ms");
    expect(detectLocale("", ["en-GB"])).toBe("en");
  });

  it("maps Malay and Indonesian browser languages to ms", () => {
    for (const tag of ["ms", "ms-MY", "MS-my", "ms_BN", "id", "id-ID"]) {
      expect(detectLocale(null, [tag]), tag).toBe("ms");
    }
  });

  it("respects the browser's preference order", () => {
    expect(detectLocale(null, ["en-US", "ms-MY"])).toBe("en");
    expect(detectLocale(null, ["ms-MY", "en-US"])).toBe("ms");
    expect(detectLocale(null, ["zh-CN", "id-ID", "en"])).toBe("ms");
    expect(detectLocale(null, ["fr-FR", "en-GB", "ms"])).toBe("en");
  });

  it("falls back to English when nothing matches or the list is empty", () => {
    expect(detectLocale(null, ["fr-FR", "de"])).toBe("en");
    expect(detectLocale(null, [])).toBe("en");
    expect(detectLocale(null, undefined)).toBe("en");
    expect(detectLocale(undefined, undefined)).toBe("en");
  });

  it("reads ql.locale, then the legacy ql.lang key", () => {
    const store = (data: Record<string, string>) => ({ getItem: (k: string) => data[k] ?? null });
    expect(LOCALE_KEY).toBe("ql.locale");
    expect(readSavedLocale(store({ "ql.locale": "ms", "ql.lang": "en" }))).toBe("ms");
    expect(readSavedLocale(store({ "ql.lang": "ms" }))).toBe("ms");
    expect(readSavedLocale(store({}))).toBeNull();
    expect(
      readSavedLocale({
        getItem() {
          throw new Error("blocked");
        },
      }),
    ).toBeNull();
  });

  it("the pre-paint script in public/locale-init.js agrees with detectLocale", () => {
    const src = readFileSync(new URL("../../public/locale-init.js", import.meta.url), "utf8");
    const cases: [string | null, string[]][] = [
      ["ms", ["en-US"]],
      ["en", ["ms-MY"]],
      [null, ["en-US", "ms"]],
      [null, ["id-ID"]],
      [null, ["fr", "ms-SG"]],
      [null, ["de"]],
      ["xx", ["ms"]],
    ];
    for (const [saved, languages] of cases) {
      const documentElement = { lang: "" };
      const fn = new Function("localStorage", "navigator", "document", src);
      fn({ getItem: () => saved }, { languages, language: languages[0] }, { documentElement });
      expect(documentElement.lang, JSON.stringify([saved, languages])).toBe(detectLocale(saved, languages));
    }
  });
});

describe("catalogs [L1]", () => {
  const keys = (o: object) => Object.keys(o).sort();

  it("ms has exactly the same keys as en", () => {
    expect(keys(ms)).toEqual(keys(en));
  });

  it("no message is empty", () => {
    for (const [k, v] of [...Object.entries(en), ...Object.entries(ms)]) expect(v.trim(), k).not.toBe("");
  });

  const placeholders = (s: string) =>
    [...s.matchAll(/\{\s*(\w+)\s*(,\s*plural)?/g)].map((m) => m[1] + (m[2] ? ":plural" : "")).sort();

  it("placeholders match between en and ms", () => {
    for (const k of keys(en) as (keyof typeof en)[]) {
      const names = (v: string) => [...new Set(placeholders(v).map((p) => p.replace(":plural", "")))].sort();
      expect(names((ms as Messages)[k]), k).toEqual(names(en[k]));
    }
  });

  it("every plural message has an 'other' form, and English has 'one'", () => {
    for (const [k, v] of Object.entries(en)) {
      if (v.includes(", plural,")) {
        expect(v, k).toMatch(/\bother\s*\{/);
        expect(v, k).toMatch(/\bone\s*\{/);
      }
    }
    for (const [k, v] of Object.entries(ms)) if (v.includes(", plural,")) expect(v, k).toMatch(/\bother\s*\{/);
  });

  it("no side-by-side bilingual text remains", () => {
    for (const [k, v] of Object.entries(en)) expect(v, k).not.toMatch(/ · (Sila|Nombor|Pilih|Kaunter)/);
  });
});

describe("translate [L1]", () => {
  it("interpolates values", () => {
    expect(translate(en, "en", "counter.name", { n: 3 })).toBe("Counter 3");
    expect(translate(ms, "ms", "counter.name", { n: 3 })).toBe("Kaunter 3");
    expect(translate(ms, "ms", "ticket.goTo", { counter: "Kaunter 2" })).toBe("Sila ke Kaunter 2");
  });

  it("picks plural forms with Intl.PluralRules", () => {
    expect(translate(en, "en", "ticket.ahead", { n: 2, count: 1 })).toBe("2 ahead of you · 1 counter open");
    expect(translate(en, "en", "ticket.ahead", { n: 2, count: 3 })).toBe("2 ahead of you · 3 counters open");
    expect(translate(ms, "ms", "ticket.ahead", { n: 2, count: 1 })).toBe("2 di hadapan anda · 1 kaunter dibuka");
    expect(translate(en, "en", "ticket.nearBody", { count: 1 })).toMatch(/^Only 1 person ahead/);
    expect(translate(en, "en", "ticket.nearBody", { count: 3 })).toMatch(/^Only 3 people ahead/);
  });

  it("formats numbers and times for the active locale", () => {
    expect(formatNumber("en", 1234.5)).toBe("1,234.5");
    const noon = new Date("2026-12-15T04:05:00Z"); // 12:05 in Kuala Lumpur
    expect(formatTime("en", noon)).toMatch(/12:05/);
    expect(formatTime("ms", new Date("2026-12-15T00:40:00Z"))).toMatch(/8:40/);
  });
});

describe("worker error codes [L1]", () => {
  it("maps every error code the worker can return to a message key", async () => {
    const { errorCodeKey } = await import("../lib/errors");
    const codes = [
      "too_large",
      "not_found",
      "internal",
      "origin_not_allowed",
      "unknown_branch",
      "bad_json",
      "unknown_service",
      "bad_channel",
      "rate_limited",
      "no_ticket",
      "pin_not_configured",
      "bad_pin_format",
      "wrong_pin",
      "session_not_configured",
      "not_signed_in",
      "bad_action",
      "bad_request_id",
      "ticket_not_found",
      "unknown_service",
      "paused",
      "queue_full",
      "not_cancellable",
      "counter_idle",
      "counter_closed",
      "not_requeueable",
      "counter_busy",
      "network",
    ];
    for (const c of codes) {
      const key = errorCodeKey(c);
      expect(key, c).toBeDefined();
      expect(Object.hasOwn(en, key!) && Object.hasOwn(ms, key!), c).toBe(true);
    }
    expect(errorCodeKey("something_new")).toBeUndefined();
  });
});
