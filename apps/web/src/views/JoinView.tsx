import { type BranchConfig, estimateWaitSec, MIN_SAMPLES, openCountersFor } from "@queueless/core";
import { useState } from "react";
import { LiveBadge, Notice, Shell } from "../components/Shell";
import { api } from "../lib/api";
import { etaText } from "../lib/format";
import { useLang } from "../lib/i18n";
import { Link, navigate } from "../lib/router";
import { ticketStore, todayIn } from "../lib/storage";
import { useBoard } from "../lib/useBoard";

export function JoinView({ branch }: { branch: BranchConfig }) {
  const { t, svc, svcDesc } = useLang();
  const { snapshot, status, error } = useBoard(branch.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const existing = ticketStore.get(branch.id);
  const active = existing && existing.day === todayIn(branch.utcOffsetMinutes) ? existing : null;
  const fallback = snapshot?.fallback === true;

  async function join(serviceId: string) {
    setBusy(serviceId);
    setJoinError(null);
    try {
      const r = await api.join(branch.id, serviceId);
      ticketStore.set(branch.id, {
        token: r.token,
        number: r.ticket.number,
        serviceId,
        day: snapshot?.day ?? todayIn(branch.utcOffsetMinutes),
        joinedAt: r.ticket.joinedAt,
      });
      navigate(`/b/${branch.id}/ticket`);
    } catch (e) {
      setJoinError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Shell>
      <div className="page-head">
        <div>
          <p className="eyebrow">{branch.name}</p>
          <h1>{t("chooseService")}</h1>
        </div>
        <LiveBadge status={status} />
      </div>

      {fallback && <Notice kind="error">{t("fallback")}</Notice>}
      {active && (
        <Notice kind="success">
          {t("alreadyHave", { n: active.number })} <Link href={`/b/${branch.id}/ticket`}>{t("viewTicket")}</Link>
        </Notice>
      )}
      {error && !snapshot && <Notice kind="error">{error}</Notice>}
      {joinError && <Notice kind="error">{joinError}</Notice>}

      <ul className="services services--grid">
        {branch.services.map((s) => {
          const live = snapshot?.services.find((x) => x.id === s.id);
          const waiting = live?.waiting.length ?? 0;
          const open = snapshot ? openCountersFor(snapshot, s.id) : 0;
          const eta = live ? estimateWaitSec(waiting, live.avgServiceSec, open) : null;
          return (
            <li key={s.id}>
              <button
                type="button"
                className="service"
                onClick={() => join(s.id)}
                disabled={busy !== null || Boolean(active) || fallback}
                aria-describedby={`svc-${s.id}`}
              >
                <span className="service__prefix" aria-hidden="true">
                  {s.prefix}
                </span>
                <span className="service__body">
                  <span className="service__name">{svc(s.id, s.name)}</span>
                  <span className="service__desc" id={`svc-${s.id}`}>
                    {svcDesc(s.id, s.description)}
                  </span>
                  <span className="service__meta">
                    {snapshot ? (
                      <>
                        <b>{waiting}</b> {t("waiting")} · {etaText(t, eta, (live?.samples ?? 0) < MIN_SAMPLES)}
                      </>
                    ) : (
                      t("loading")
                    )}
                  </span>
                </span>
                <span className="service__cta">{busy === s.id ? t("joining") : t("takeNumber")}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <p className="muted small center">{t("privacyLine")}</p>
    </Shell>
  );
}
