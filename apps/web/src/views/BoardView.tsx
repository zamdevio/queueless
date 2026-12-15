import type { BranchConfig } from "@queueless/core";
import { useEffect, useRef, useState } from "react";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { LogoMark } from "../components/Logo";
import { QrCode } from "../components/QrCode";
import { ThemeToggle } from "../components/ThemeToggle";
import { useDocumentTitle, useI18n } from "../i18n";
import { useBoard } from "../lib/useBoard";

/**
 * Hall display. Follows the same language rule as every page (saved choice, else browser
 * language, else English) and has the same flag switcher in its header.
 */
export function BoardView({ branch }: { branch: BranchConfig }) {
  const { t, svc, counter, branchName, time } = useI18n();
  useDocumentTitle("title.board");
  const { snapshot, status, error } = useBoard(branch.id);
  const [clock, setClock] = useState(() => new Date());
  const seen = useRef(new Map<number, string>());
  const [flash, setFlash] = useState<Set<number>>(new Set());

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 10_000);
    return () => clearInterval(id);
  }, []);

  // Highlight a counter for a few seconds when it calls a new number or recalls (plan AC5/AC6).
  useEffect(() => {
    if (!snapshot) return;
    const changed = new Set<number>();
    for (const c of snapshot.counters) {
      const key = c.current ? `${c.current.number}:${c.current.recalls}` : "";
      if (key && seen.current.has(c.id) && seen.current.get(c.id) !== key) changed.add(c.id);
      seen.current.set(c.id, key);
    }
    if (changed.size) {
      setFlash(changed);
      const id = setTimeout(() => setFlash(new Set()), 6000);
      return () => clearTimeout(id);
    }
  }, [snapshot]);

  const joinUrl = `${window.location.origin}/b/${branch.id}`;
  const liveText =
    status === "live" ? `● ${t("live.live")}` : status === "connecting" ? t("live.connecting") : t("live.reconnecting");

  return (
    <div className="board">
      <header className="board__head">
        <div className="board__brand">
          <LogoMark size={44} />
          <div>
            <p className="board__title">{branchName(branch.id, branch.name)}</p>
            <p className="board__sub">{t("board.subtitle")}</p>
          </div>
        </div>
        <div className="board__clock">
          <span className={`board__live board__live--${status}`}>{liveText}</span>
          <time>{time(clock)}</time>
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>

      {error && !snapshot && <p className="board__error">{t(error.key, error.vars)}</p>}
      {snapshot?.fallback && (
        <p className="board__fallback" role="alert">
          {t("fallback.notice")}
        </p>
      )}

      <div className="board__body">
        <div className="board__main">
          <section className="board__counters" aria-label={t("board.nowServingLabel")}>
            {(snapshot?.counters ?? branch.counters.map((c) => ({ ...c, open: true, current: null }))).map((c) => (
              <article
                key={c.id}
                className={`bcounter ${flash.has(c.id) ? "bcounter--flash" : ""} ${c.open ? "" : "bcounter--closed"}`}
              >
                <p className="bcounter__name">{counter(c.id)}</p>
                <p className="bcounter__number" aria-live="polite">
                  {c.current?.number ?? (c.open ? "—" : t("board.closed"))}
                </p>
                <p className="bcounter__svc">{c.current ? svc(c.current.serviceId, "") : " "}</p>
              </article>
            ))}
          </section>
          <section className="board__qr">
            <QrCode value={joinUrl} size={150} label={t("board.qrLabel", { url: joinUrl })} />
            <div>
              <p className="board__qrtitle">{t("board.qrTitle")}</p>
              <p className="board__qrurl">{joinUrl.replace(/^https?:\/\//, "")}</p>
              <p className="board__qrnote">{t("board.qrNote")}</p>
            </div>
          </section>
        </div>

        <aside className="board__side">
          <section className="board__next" aria-label={t("board.lastCalls")}>
            <h2>{t("board.lastCalls")}</h2>
            <ol className="lastcalls">
              {(snapshot?.lastCalls ?? []).map((c) => (
                <li key={`${c.number}-${c.at}`}>
                  <span className="lastcalls__num">{c.number}</span>
                  <span>{t("board.toCounter", { counter: counter(c.counterId) })}</span>
                </li>
              ))}
              {snapshot && snapshot.lastCalls.length === 0 && <li className="lastcalls__empty">—</li>}
            </ol>
          </section>
          <section className="board__next" aria-label={t("board.nextInLine")}>
            <h2>{t("board.nextInLine")}</h2>
            {(snapshot?.services ?? []).map((s) => (
              <div key={s.id} className="bnext">
                <p className="bnext__name">
                  <span className="bnext__prefix">{s.prefix}</span> {svc(s.id, s.name)}
                </p>
                <p className="bnext__nums">{s.waiting.slice(0, 4).join("  ") || "—"}</p>
              </div>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}
