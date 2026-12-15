import { type BranchConfig, type CitizenView, describeTicket } from "@queueless/core";
import { useEffect, useRef, useState } from "react";
import { LiveBadge, Notice, Shell } from "../components/Shell";
import { useDocumentTitle, useI18n } from "../i18n";
import { alertCitizen } from "../lib/alert";
import { api } from "../lib/api";
import { toUiError, type UiError } from "../lib/errors";
import { etaText } from "../lib/format";
import { Link, navigate } from "../lib/router";
import { ticketStore } from "../lib/storage";
import { useBoard } from "../lib/useBoard";

export function TicketView({ branch }: { branch: BranchConfig }) {
  const { t, svc, counter, branchName } = useI18n();
  useDocumentTitle("title.ticket");
  // Plan AC8: the ticket is restored from the token kept on this phone after a reload.
  const [stored] = useState(() => ticketStore.get(branch.id));
  const { snapshot, status } = useBoard(branch.id);
  const [expired, setExpired] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState<UiError | null>(null);
  const [fallbackView, setFallbackView] = useState<CitizenView | null>(null);
  const [dismissedCall, setDismissedCall] = useState<string | null>(null);
  const alerted = useRef<{ near: boolean; call: string | null }>({ near: false, call: null });

  useEffect(() => {
    if (!stored) navigate(`/b/${branch.id}`, true);
  }, [stored, branch.id]);

  const service = branch.services.find((s) => s.id === stored?.serviceId);
  let view: CitizenView = { state: "unknown" };
  if (stored && snapshot) {
    view =
      snapshot.day !== stored.day ? { state: "unknown" } : describeTicket(snapshot, stored.number, stored.serviceId);
  }
  if (view.state === "unknown" && fallbackView) view = fallbackView;

  // Snapshot does not mention us (old ticket or new day): ask the API with our token.
  useEffect(() => {
    if (!stored || !snapshot || view.state !== "unknown" || expired) return;
    api
      .myTicket(branch.id, stored.token)
      .then(({ ticket }) => {
        if (ticket.status === "served" || ticket.status === "no_show" || ticket.status === "cancelled") {
          setFallbackView({ state: ticket.status });
        }
      })
      .catch((e: { status?: number }) => {
        if (e.status === 404 || e.status === 401) setExpired(true);
      });
  }, [stored, snapshot, view.state, expired, branch.id]);

  const nearTurn = view.state === "waiting" && view.nearTurn && view.ahead > 0;
  // A new key on every call and every recall, so a recall alerts again (plan AC6).
  const callKey = view.state === "called" ? `${view.counterId}:${view.recalls}` : null;
  const counterName = view.state === "called" ? counter(view.counterId) : "";

  useEffect(() => {
    if (nearTurn && !alerted.current.near) {
      alerted.current.near = true;
      alertCitizen([200, 100, 200]);
    }
  }, [nearTurn]);

  useEffect(() => {
    if (callKey && alerted.current.call !== callKey) {
      alerted.current.call = callKey;
      alertCitizen([400, 150, 400, 150, 400]);
    }
    // While called, the tab title shows the ticket and counter; otherwise the page title.
    document.title = callKey ? `${stored?.number} → ${counterName}` : t("title.ticket");
  }, [callKey, counterName, stored?.number, t]);

  async function leave() {
    if (!stored || !window.confirm(t("ticket.leaveConfirm", { n: stored.number }))) return;
    setLeaving(true);
    setLeaveError(null);
    try {
      await api.cancel(branch.id, stored.token);
    } catch (e) {
      setLeaveError(toUiError(e));
      setLeaving(false);
      return;
    }
    ticketStore.clear(branch.id);
    navigate(`/b/${branch.id}`);
  }

  function newTicket() {
    ticketStore.clear(branch.id);
    navigate(`/b/${branch.id}`);
  }

  if (!stored) return null;

  return (
    <Shell>
      {view.state === "called" && dismissedCall !== callKey && (
        <div className="callout" role="alertdialog" aria-modal="true" aria-labelledby="callout-title">
          <p className="callout__label" id="callout-title">
            {t("ticket.yourTurn")}
          </p>
          <p className="callout__number">{stored.number}</p>
          <p className="callout__arrow" aria-hidden="true">
            ↓
          </p>
          <p className="callout__counter">{t("ticket.goTo", { counter: counterName.replace(" ", "\u00a0") })}</p>
          {view.recalls > 0 && <p className="callout__note">{t("ticket.recalled", { n: view.recalls })}</p>}
          <button type="button" className="btn btn--dark btn--xl" onClick={() => setDismissedCall(callKey)}>
            {t("ticket.imGoing")}
          </button>
        </div>
      )}

      <div className="page-head">
        <div>
          <p className="eyebrow">{branchName(branch.id, branch.name)}</p>
          <h1>{t("ticket.title")}</h1>
        </div>
        <LiveBadge status={status} />
      </div>

      {snapshot?.fallback && <Notice kind="error">{t("fallback.notice")}</Notice>}
      <div className="ticket-layout">
        <div className="ticket-layout__main">
          {nearTurn && view.state === "waiting" && (
            <div className="near" role="alert">
              <b>{t("ticket.nearTitle")}</b>
              <span>{t("ticket.nearBody", { count: view.ahead })}</span>
            </div>
          )}

          <article className={`ticket ticket--${expired ? "expired" : view.state}`} aria-live="polite">
            <p className="ticket__service">{service ? svc(service.id, service.name) : ""}</p>
            <p className="ticket__number">{stored.number}</p>
            {expired ? <p className="ticket__headline">{t("ticket.expired")}</p> : <TicketStatus view={view} />}
          </article>
        </div>
        <div className="ticket-layout__side">
          {leaveError && <Notice kind="error">{t(leaveError.key, leaveError.vars)}</Notice>}

          <div className="stack">
            {view.state === "served" && (
              <Link className="btn btn--primary" href="/survey">
                {t("ticket.survey")}
              </Link>
            )}
            {view.state === "waiting" && !expired && (
              <button type="button" className="btn btn--ghost" onClick={leave} disabled={leaving}>
                {leaving ? t("ticket.leaving") : t("ticket.leave")}
              </button>
            )}
            {(expired || view.state === "served" || view.state === "cancelled") && (
              <button type="button" className="btn btn--ghost" onClick={newTicket}>
                {t("ticket.newTicket")}
              </button>
            )}
            <Link className="btn btn--ghost" href={`/b/${branch.id}/board`}>
              {t("ticket.seeBoard")}
            </Link>
          </div>
          <p className="muted small center">{t("ticket.keepOpen")}</p>
        </div>
      </div>
    </Shell>
  );
}

function TicketStatus({ view }: { view: CitizenView }) {
  const { t, counter, n } = useI18n();
  switch (view.state) {
    case "waiting":
      return (
        <dl className="ticket__stats">
          <div>
            <dt>{t("ticket.position")}</dt>
            <dd>{n(view.position)}</dd>
          </div>
          <div>
            <dt>{t("ticket.estWait")}</dt>
            <dd>{etaText(t, view.etaSec, view.estimate)}</dd>
          </div>
          <div>
            <dt>{t("ticket.nowServing")}</dt>
            <dd>{view.nowServing ?? "—"}</dd>
          </div>
          <p className="ticket__note">
            {view.ahead === 0
              ? t("ticket.nextNote")
              : t("ticket.ahead", { n: n(view.ahead), count: view.openCounters })}
          </p>
        </dl>
      );
    case "called":
      return (
        <div className="ticket__called">
          <p className="ticket__headline">{t("ticket.yourTurn")}</p>
          <p className="ticket__counter">{t("ticket.goTo", { counter: counter(view.counterId) })}</p>
          {view.recalls > 0 && <p className="ticket__note">{t("ticket.recalled", { n: view.recalls })}</p>}
        </div>
      );
    case "served":
      return <p className="ticket__headline">{t("ticket.served")}</p>;
    case "no_show":
      return (
        <div>
          <p className="ticket__headline">{t("ticket.missed")}</p>
          <p className="ticket__note">{t("ticket.missedBody")}</p>
        </div>
      );
    case "cancelled":
      return <p className="ticket__headline">{t("ticket.left")}</p>;
    default:
      return <p className="ticket__note">{t("ticket.checking")}</p>;
  }
}
