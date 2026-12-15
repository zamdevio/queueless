import { useId } from "react";
import { useI18n } from "../i18n";
import type { Locale } from "../i18n/translate";

/** Inline SVG flags: emoji flags do not render on Windows. Decorative; the radio has the label. */
function FlagMY() {
  const id = useId();
  return (
    <svg className="lang__flag" viewBox="0 0 28 14" aria-hidden="true" focusable="false">
      <clipPath id={id}>
        <rect width="28" height="14" rx="2" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="28" height="14" fill="#fff" />
        {[0, 2, 4, 6, 8, 10, 12].map((y) => (
          <rect key={y} y={y} width="28" height="1" fill="#cc0001" />
        ))}
        <rect width="14" height="8" fill="#010066" />
        <circle cx="5.6" cy="4" r="2.6" fill="#ffcc00" />
        <circle cx="6.6" cy="4" r="2.15" fill="#010066" />
        <path fill="#ffcc00" d="M9.9 1.75l.5 1.5 1.58.02-1.27.95.47 1.51-1.28-.92-1.28.92.47-1.51-1.27-.95 1.58-.02z" />
      </g>
    </svg>
  );
}

function FlagGB() {
  const id = useId();
  return (
    <svg className="lang__flag" viewBox="0 0 60 30" aria-hidden="true" focusable="false">
      <clipPath id={id}>
        <rect width="60" height="30" rx="4" />
      </clipPath>
      <clipPath id={`${id}d`}>
        <path d="M30,15h30v15z v15h-30z h-30v-15z v-15h30z" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="60" height="30" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${id}d)`} stroke="#c8102e" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#c8102e" strokeWidth="6" />
      </g>
    </svg>
  );
}

const OPTIONS: { value: Locale; labelKey: "lang.ms" | "lang.en"; Flag: () => JSX.Element }[] = [
  { value: "ms", labelKey: "lang.ms", Flag: FlagMY },
  { value: "en", labelKey: "lang.en", Flag: FlagGB },
];

/** Flag switcher (Malaysia = Bahasa Melayu, UK = English). Native radios: arrow keys move between them. */
export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  const name = useId();
  return (
    <fieldset className="lang">
      <legend className="sr-only">{t("lang.label")}</legend>
      {OPTIONS.map(({ value, labelKey, Flag }) => (
        <label key={value} className="lang__opt" title={t(labelKey)} lang={value}>
          <input
            type="radio"
            name={name}
            value={value}
            checked={locale === value}
            onChange={() => setLocale(value)}
            aria-label={t(labelKey)}
          />
          <Flag />
        </label>
      ))}
    </fieldset>
  );
}
