import type { en } from "./en";

export const LOCALES = ["en", "ms"] as const;
export type Locale = (typeof LOCALES)[number];

/** BCP 47 tags used for Intl formatting and <html lang>. */
export const INTL_LOCALE: Record<Locale, string> = { en: "en-MY", ms: "ms-MY" };

export type Message = string;
export type MessageKey = keyof typeof en;

/** Same keys as English, and the same shape per key (plain string or plural forms). */
export type Messages = { readonly [K in MessageKey]: string };

export type Vars = Record<string, string | number>;

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "ms";
}

/** Index of the `}` that closes the `{` at `open`, honouring nested braces. */
function closingBrace(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "{") depth++;
    else if (s[i] === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return s.length;
}

function pluralForms(body: string): Record<string, string> {
  const forms: Record<string, string> = {};
  const re = /(zero|one|two|few|many|other)\s*\{/g;
  for (let m = re.exec(body); m !== null; m = re.exec(body)) {
    const open = m.index + m[0].length - 1;
    const close = closingBrace(body, open);
    forms[m[1]!] = body.slice(open + 1, close);
    re.lastIndex = close;
  }
  return forms;
}

function interpolate(template: string, vars: Vars, locale: Locale, hash?: number): string {
  let out = "";
  for (let i = 0; i < template.length; i++) {
    if (template[i] !== "{") {
      out += template[i] === "#" && hash !== undefined ? formatNumber(locale, hash) : template[i];
      continue;
    }
    const end = closingBrace(template, i);
    const body = template.slice(i + 1, end);
    i = end;
    const plural = body.match(/^\s*(\w+)\s*,\s*plural\s*,([\s\S]*)$/);
    if (plural) {
      const n = Number(vars[plural[1]!]);
      const forms = pluralForms(plural[2]!);
      const category = new Intl.PluralRules(INTL_LOCALE[locale]).select(n);
      const form = forms[category] ?? forms.other ?? "";
      out += interpolate(form, vars, locale, n);
    } else {
      const name = body.trim();
      const v = vars[name];
      out += v === undefined ? "" : typeof v === "number" ? formatNumber(locale, v) : v;
    }
  }
  return out;
}

/** Resolves a message in `locale`, falling back to English if a translation is somehow missing. */
export function translate(messages: Messages, locale: Locale, key: MessageKey, vars: Vars = {}): string {
  const raw: Message | undefined = messages[key];
  if (raw === undefined) return key;
  return interpolate(raw, vars, locale);
}

export function formatNumber(locale: Locale, value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], options).format(value);
}

/** Clock time in Malaysia time, in the active locale (e.g. "2:05 pm" / "2:05 PTG"). */
export function formatTime(locale: Locale, date: Date): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kuala_Lumpur",
  }).format(date);
}

export function formatDate(locale: Locale, date: Date, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    dateStyle: "medium",
    timeZone: "Asia/Kuala_Lumpur",
    ...options,
  }).format(date);
}
