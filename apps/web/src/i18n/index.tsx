import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { detectLocale, LOCALE_KEY, readSavedLocale } from "./detect";
import { en } from "./en";
import { ms } from "./ms";
import {
  formatDate,
  formatNumber,
  formatTime,
  INTL_LOCALE,
  type Locale,
  type MessageKey,
  type Messages,
  translate,
  type Vars,
} from "./translate";

const CATALOGS: Record<Locale, Messages> = { en, ms };

function browserLanguages(): readonly string[] {
  if (typeof navigator === "undefined") return [];
  return navigator.languages?.length ? navigator.languages : navigator.language ? [navigator.language] : [];
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function initialLocale(): Locale {
  return detectLocale(readSavedLocale(storage()), browserLanguages());
}

export interface I18n {
  locale: Locale;
  /** BCP 47 tag for the active locale, e.g. "ms-MY". */
  tag: string;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: Vars) => string;
  /** Localised service name / description, falling back to the branch config text. */
  svc: (id: string, fallback: string) => string;
  svcDesc: (id: string, fallback: string) => string;
  branchName: (id: string, fallback: string) => string;
  counter: (id: number) => string;
  n: (value: number, options?: Intl.NumberFormatOptions) => string;
  time: (date: Date) => string;
  date: (date: Date, options?: Intl.DateTimeFormatOptions) => string;
}

const I18nContext = createContext<I18n | null>(null);

const has = (key: string): key is MessageKey => Object.hasOwn(en, key);

export function I18nProvider({ children, initial }: { children: ReactNode; initial?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => initial ?? initialLocale());

  const apply = useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      try {
        localStorage.setItem(LOCALE_KEY, next);
      } catch {
        /* storage blocked: the choice still applies for this page view */
      }
      apply(next);
    },
    [apply],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // Keep other open tabs (e.g. the hall board) in step with a change made elsewhere.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCALE_KEY) apply(detectLocale(readSavedLocale(storage()), browserLanguages()));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [apply]);

  const value = useMemo<I18n>(() => {
    const t = (key: MessageKey, vars?: Vars) => translate(CATALOGS[locale], locale, key, vars);
    const lookup = (key: string, fallback: string) => (has(key) ? t(key) : fallback);
    return {
      locale,
      tag: INTL_LOCALE[locale],
      setLocale,
      t,
      svc: (id, fallback) => lookup(`svc.${id}`, fallback),
      svcDesc: (id, fallback) => lookup(`svcd.${id}`, fallback),
      branchName: (id, fallback) => lookup(`branch.${id}`, fallback),
      counter: (id) => t("counter.name", { n: id }),
      n: (value, options) => formatNumber(locale, value, options),
      time: (date) => formatTime(locale, date),
      date: (date, options) => formatDate(locale, date, options),
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

/** Sets the document title from a message key while the component is mounted, and on language change. */
export function useDocumentTitle(key: MessageKey): void {
  const { t, locale } = useI18n();
  // biome-ignore lint/correctness/useExhaustiveDependencies: t changes with locale
  useEffect(() => {
    document.title = t(key);
  }, [key, locale]);
}
