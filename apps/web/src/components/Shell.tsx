import type { ReactNode } from "react";
import { setLang, useLang } from "../lib/i18n";
import { Link } from "../lib/router";
import type { LiveStatus } from "../lib/useBoard";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { lang } = useLang();
  return (
    <div className="shell">
      <header className="topbar">
        <div className={`topbar__inner ${wide ? "wide" : ""}`}>
          <Link href="/" className="topbar__brand" aria-label="QueueLess home">
            <Logo size={30} />
          </Link>
          <nav className="topbar__nav" aria-label="Main">
            <button
              type="button"
              className="lang"
              onClick={() => setLang(lang === "en" ? "ms" : "en")}
              aria-label={lang === "en" ? "Tukar ke Bahasa Melayu" : "Switch to English"}
            >
              {lang === "en" ? "BM" : "EN"}
            </button>
            <ThemeToggle />
            <Link href="/privacy">Privacy</Link>
          </nav>
        </div>
      </header>
      <main className={`page ${wide ? "wide" : ""}`}>{children}</main>
      <footer className="footer">
        <span>QueueLess demo · not affiliated with any government agency</span>
        <Link href="/privacy">No names. No phone numbers. Deleted every midnight.</Link>
      </footer>
    </div>
  );
}

export function LiveBadge({ status }: { status: LiveStatus }) {
  const { t } = useLang();
  const text = status === "live" ? t("live") : status === "connecting" ? t("connecting") : t("reconnecting");
  return (
    <span className={`live live--${status}`} role="status" aria-live="polite">
      <span className="live__dot" aria-hidden="true" />
      {text}
    </span>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "success"; children: ReactNode }) {
  return (
    <div className={`notice notice--${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}
