import { isLocale, type Locale } from "./translate";

/** Device-only preference. Never sent to the server. */
export const LOCALE_KEY = "ql.locale";
/** Key used by the earlier EN/BM toggle; honoured once so an earlier choice is not lost. */
const LEGACY_KEY = "ql.lang";

export function readSavedLocale(storage: Pick<Storage, "getItem"> | null | undefined): string | null {
  try {
    return storage?.getItem(LOCALE_KEY) ?? storage?.getItem(LEGACY_KEY) ?? null;
  } catch {
    return null;
  }
}

/**
 * 1. the saved choice (ql.locale), if it is a supported locale
 * 2. otherwise the first browser language that is Malay/Indonesian (ms, ms-MY, id, ...) -> ms,
 *    or English (en, en-US, ...) -> en
 * 3. otherwise en
 */
export function detectLocale(
  saved: string | null | undefined,
  languages: readonly string[] | null | undefined,
): Locale {
  if (isLocale(saved)) return saved;
  for (const tag of languages ?? []) {
    const primary = String(tag).trim().toLowerCase().split(/[-_]/)[0];
    if (primary === "ms" || primary === "id") return "ms";
    if (primary === "en") return "en";
  }
  return "en";
}
