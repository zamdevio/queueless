import type { BranchConfig } from "@queueless/core";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "../components/Logo";
import { QrCode } from "../components/QrCode";
import { ThemeToggle } from "../components/ThemeToggle";
import { translate } from "../lib/i18n";
import { useBoard } from "../lib/useBoard";

/** Both languages at once: a hall screen cannot ask who is reading it. */
const bi = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => (
  <>
    {translate("ms", key, vars)}
    <span className="bi"> · {translate("en", key, vars)}</span>
  </>
);

export function BoardView({ branch }: { branch: BranchConfig }) {
  const { snapshot, status, error } = useBoard(branch.id);
  const [clock, setClock] = useState(() => new Date());
  const seen = useRef(new Map<number, string>());
  const [flash, setFlash] = useState<Set<number>>(new Set());

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 10_000);
    return () => clearInterval(t);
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
      const t = setTimeout(() => setFlash(new Set()), 6000);
      return () => clearTimeout(t);
    }
  }, [snapshot]);

  const joinUrl = `${window.location.origin}/b/${branch.id}`;
  const svcName = (id: string) => `${translate("ms", `svc.${id}` as Parameters<typeof translate>[1])}`;

  return (
    <div className="board">
      <header className="board__head">
        <div className="board__brand">
          <LogoMark size={44} />
          <div>
            <p className="board__title">{branch.name}</p>
            <p className="board__sub">Sila tunggu nombor anda dipaparkan · Please wait for your number</p>
          </div>
        </div>
        <div className="board__clock">
          <span className={`board__live board__live--${status}`}>{status === "live" ? "● Live" : "Reconnecting…"}</span>
          <time>{clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
          <ThemeToggle />
        </div>
      </header>

      {error && !snapshot && <p className="board__error">{error}</p>}
      {snapshot?.fallback && (
        <p className="board__fallback" role="alert">
          Sila ambil nombor kertas di pintu masuk · Please take a paper number at the entrance
        </p>
      )}

      <div className="board__body">
        <div className="board__main">
          <section className="board__counters" aria-label="Now serving">
            {(snapshot?.counters ?? branch.counters.map((c) => ({ ...c, open: true, current: null }))).map((c) => (
              <article
                key={c.id}
                className={`bcounter ${flash.has(c.id) ? "bcounter--flash" : ""} ${c.open ? "" : "bcounter--closed"}`}
              >
                <p className="bcounter__name">{bi("counter", { n: c.id })}</p>
                <p className="bcounter__number" aria-live="polite">
                  {c.current?.number ?? (c.open ? "—" : "Ditutup")}
                </p>
                <p className="bcounter__svc">{c.current ? svcName(c.current.serviceId) : " "}</p>
              </article>
            ))}
          </section>
          <section className="board__qr">
            <QrCode value={joinUrl} size={150} label={`QR code to join the queue at ${joinUrl}`} />
            <div>
              <p className="board__qrtitle">Imbas untuk ambil nombor</p>
              <p className="board__qrsub">Scan to take a number</p>
              <p className="board__qrurl">{joinUrl.replace(/^https?:\/\//, "")}</p>
              <p className="board__qrnote">Tiada nama atau nombor telefon · No name or phone number</p>
            </div>
          </section>
        </div>

        <aside className="board__side">
          <section className="board__next" aria-label="Last calls">
            <h2>Panggilan terakhir · Last calls</h2>
            <ol className="lastcalls">
              {(snapshot?.lastCalls ?? []).map((c) => (
                <li key={`${c.number}-${c.at}`}>
                  <span className="lastcalls__num">{c.number}</span>
                  <span>→ Kaunter {c.counterId}</span>
                </li>
              ))}
              {snapshot && snapshot.lastCalls.length === 0 && <li className="lastcalls__empty">—</li>}
            </ol>
          </section>
          <section className="board__next" aria-label="Next in line">
            <h2>Seterusnya · Next in line</h2>
            {(snapshot?.services ?? []).map((s) => (
              <div key={s.id} className="bnext">
                <p className="bnext__name">
                  <span className="bnext__prefix">{s.prefix}</span> {svcName(s.id)}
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
