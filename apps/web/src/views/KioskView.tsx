import type { BranchConfig, PublicTicket } from "@queueless/core";
import { useEffect, useState } from "react";
import { LogoMark } from "../components/Logo";
import { ThemeToggle } from "../components/ThemeToggle";
import { api } from "../lib/api";
import { translate } from "../lib/i18n";
import { useBoard } from "../lib/useBoard";

const RESET_MS = 20_000;

/**
 * Assisted-join tablet at the entrance for citizens without a phone (plan scope).
 * The ticket token is discarded: the citizen follows their number on the display board.
 */
export function KioskView({ branch }: { branch: BranchConfig }) {
  const { snapshot } = useBoard(branch.id);
  const [ticket, setTicket] = useState<PublicTicket | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ticket) return;
    const t = setTimeout(() => setTicket(null), RESET_MS);
    return () => clearTimeout(t);
  }, [ticket]);

  async function join(serviceId: string) {
    setBusy(true);
    setError(null);
    try {
      const r = await api.join(branch.id, serviceId, "kiosk");
      setTicket(r.ticket);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="kiosk">
      <header className="kiosk__head">
        <LogoMark size={48} />
        <div>
          <p className="kiosk__title">{branch.name}</p>
          <p className="kiosk__sub">Ambil nombor giliran · Take a queue number</p>
        </div>
        <ThemeToggle />
      </header>
      {ticket ? (
        <section className="kiosk__ticket" aria-live="assertive">
          <p>Nombor anda · Your number</p>
          <p className="kiosk__number">{ticket.number}</p>
          <p>Sila ingat nombor ini dan lihat papan paparan.</p>
          <p className="muted">Please remember this number and watch the display board.</p>
          <button type="button" className="btn btn--primary btn--xl" onClick={() => setTicket(null)}>
            Selesai · Done
          </button>
        </section>
      ) : (
        <ul className="kiosk__services">
          {snapshot?.fallback && (
            <li className="board__fallback">Sila ambil nombor kertas · Please take a paper number</li>
          )}
          {branch.services.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="kiosk__btn"
                disabled={busy || snapshot?.fallback === true}
                onClick={() => join(s.id)}
              >
                <span className="service__prefix">{s.prefix}</span>
                <span>
                  <span className="kiosk__svc">
                    {translate("ms", `svc.${s.id}` as Parameters<typeof translate>[1])}
                  </span>
                  <span className="kiosk__svcen">{s.name}</span>
                </span>
              </button>
            </li>
          ))}
          {error && <li className="notice notice--error">{error}</li>}
        </ul>
      )}
    </div>
  );
}
