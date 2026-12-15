import type { ReactNode } from "react";
import { useI18n } from "../i18n";
import { setTheme, type ThemePref, useTheme } from "../lib/theme";

const icon = (children: ReactNode) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

const OPTIONS: { value: ThemePref; labelKey: "theme.light" | "theme.system" | "theme.dark"; icon: ReactNode }[] = [
  {
    value: "light",
    labelKey: "theme.light",
    icon: icon(
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </>,
    ),
  },
  {
    value: "system",
    labelKey: "theme.system",
    icon: icon(
      <>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" />
      </>,
    ),
  },
  {
    value: "dark",
    labelKey: "theme.dark",
    icon: icon(<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />),
  },
];

/** Three-way theme switch (light / system / dark). System is the default on a first visit. */
export function ThemeToggle() {
  const pref = useTheme();
  const { t } = useI18n();
  return (
    <fieldset className="theme">
      <legend className="sr-only">{t("theme.label")}</legend>
      {OPTIONS.map((o) => (
        <label key={o.value} className="theme__opt" title={t(o.labelKey)}>
          <input
            type="radio"
            name="ql-theme"
            value={o.value}
            checked={pref === o.value}
            onChange={() => setTheme(o.value)}
            aria-label={t(o.labelKey)}
          />
          {o.icon}
        </label>
      ))}
    </fieldset>
  );
}
