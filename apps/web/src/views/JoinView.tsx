import { type BranchConfig, estimateWaitSec, MIN_SAMPLES, openCountersFor } from "@queueless/core";
import { useState } from "react";
import { LiveBadge, Notice, Shell } from "../components/Shell";
import { useDocumentTitle, useI18n } from "../i18n";
import { api } from "../lib/api";
import { toUiError, type UiError } from "../lib/errors";
import { etaText } from "../lib/format";
import { Link, navigate } from "../lib/router";
import { ticketStore, todayIn } from "../lib/storage";
import { useBoard } from "../lib/useBoard";

export function JoinView({ branch }: { branch: BranchConfig }) {
  const { t, svc, svcDesc, branchName, n } = useI18n();
  useDocumentTitle("title.join");
  const { snapshot, status, error } = useBoard(branch.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<UiError | null>(null);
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
      setJoinError(toUiError(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Shell>
      <div className="page-head">
        <div>
          <p className="eyebrow">{branchName(branch.id, branch.name)}</p>
          <h1>{t("join.title")}</h1>
        </div>
        <LiveBadge status={status} />
      </div>

      {fallback && <Notice kind="error">{t("fallback.notice")}</Notice>}
      {active && (
        <Notice kind="success">
          {t("join.alreadyHave", { n: active.number })}{" "}
          <Link href={`/b/${branch.id}/ticket`}>{t("join.viewTicket")}</Link>
        </Notice>
      )}
      {error && !snapshot && <Notice kind="error">{t(error.key, error.vars)}</Notice>}
      {joinError && <Notice kind="error">{t(joinError.key, joinError.vars)}</Notice>}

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
                        <b>{n(waiting)}</b> {t("join.waiting")} · {etaText(t, eta, (live?.samples ?? 0) < MIN_SAMPLES)}
                      </>
                    ) : (
                      t("join.loading")
                    )}
                  </span>
                </span>
                <span className="service__cta">{busy === s.id ? t("join.joining") : t("join.takeNumber")}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <p className="muted small center">{t("join.privacyLine")}</p>
    </Shell>
  );
}
