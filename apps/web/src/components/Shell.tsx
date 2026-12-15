import type { ReactNode } from "react";
import { useI18n } from "../i18n";
import { Link } from "../lib/router";
import type { LiveStatus } from "../lib/useBoard";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="shell">
      <header className="topbar">
        <div className={`topbar__inner ${wide ? "wide" : ""}`}>
          <Link href="/" className="topbar__brand" aria-label={t("brand.home")}>
            <Logo size={30} />
          </Link>
          <nav className="topbar__nav" aria-label={t("nav.main")}>
            <LanguageSwitcher />
            <ThemeToggle />
            <Link href="/privacy">{t("nav.privacy")}</Link>
          </nav>
        </div>
      </header>
      <main className={`page ${wide ? "wide" : ""}`}>{children}</main>
      <footer className="footer">
        <span>{t("footer.demo")}</span>
        <Link href="/privacy">{t("footer.privacy")}</Link>
      </footer>
    </div>
  );
}

export function LiveBadge({ status }: { status: LiveStatus }) {
  const { t } = useI18n();
  const text =
    status === "live" ? t("live.live") : status === "connecting" ? t("live.connecting") : t("live.reconnecting");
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
