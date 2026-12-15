import type { BranchConfig, PublicTicket } from "@queueless/core";
import { useEffect, useState } from "react";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { LogoMark } from "../components/Logo";
import { ThemeToggle } from "../components/ThemeToggle";
import { useDocumentTitle, useI18n } from "../i18n";
import { api } from "../lib/api";
import { toUiError, type UiError } from "../lib/errors";
import { useBoard } from "../lib/useBoard";

const RESET_MS = 20_000;

/**
 * Assisted-join tablet at the entrance for citizens without a phone (plan scope).
 * The ticket token is discarded: the citizen follows their number on the display board.
 */
export function KioskView({ branch }: { branch: BranchConfig }) {
  const { t, svc, branchName } = useI18n();
  useDocumentTitle("title.kiosk");
  const { snapshot } = useBoard(branch.id);
  const [ticket, setTicket] = useState<PublicTicket | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiError | null>(null);

  useEffect(() => {
    if (!ticket) return;
    const id = setTimeout(() => setTicket(null), RESET_MS);
    return () => clearTimeout(id);
  }, [ticket]);

  async function join(serviceId: string) {
    setBusy(true);
    setError(null);
    try {
      const r = await api.join(branch.id, serviceId, "kiosk");
      setTicket(r.ticket);
    } catch (e) {
      setError(toUiError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="kiosk">
      <header className="kiosk__head">
        <LogoMark size={48} />
        <div>
          <p className="kiosk__title">{branchName(branch.id, branch.name)}</p>
          <p className="kiosk__sub">{t("kiosk.subtitle")}</p>
        </div>
        <div className="kiosk__tools">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>
      {ticket ? (
        <section className="kiosk__ticket" aria-live="assertive">
          <p>{t("kiosk.yourNumber")}</p>
          <p className="kiosk__number">{ticket.number}</p>
          <p>{t("kiosk.remember")}</p>
          <button type="button" className="btn btn--primary btn--xl" onClick={() => setTicket(null)}>
            {t("kiosk.done")}
          </button>
        </section>
      ) : (
        <ul className="kiosk__services">
          {snapshot?.fallback && <li className="board__fallback">{t("fallback.notice")}</li>}
          {branch.services.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="kiosk__btn"
                disabled={busy || snapshot?.fallback === true}
                onClick={() => join(s.id)}
              >
                <span className="service__prefix">{s.prefix}</span>
                <span className="kiosk__svc">{svc(s.id, s.name)}</span>
              </button>
            </li>
          ))}
          {error && <li className="notice notice--error">{t(error.key, error.vars)}</li>}
        </ul>
      )}
    </div>
  );
}
