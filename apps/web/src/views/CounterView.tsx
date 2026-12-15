import type { BoardSnapshot, BranchConfig, CounterDef, OperatorAction } from "@queueless/core";
import { RECALLS_BEFORE_NO_SHOW } from "@queueless/core";
import { type FormEvent, useEffect, useState } from "react";
import { LiveBadge, Notice, Shell } from "../components/Shell";
import { useDocumentTitle, useI18n } from "../i18n";
import { ApiError, api } from "../lib/api";
import { toUiError, type UiError } from "../lib/errors";
import { type OperatorSession, operatorStore } from "../lib/storage";
import { useBoard } from "../lib/useBoard";

export function CounterView({ branch }: { branch: BranchConfig }) {
  useDocumentTitle("title.counter");
  const [session, setSession] = useState<OperatorSession | null>(() => operatorStore.get(branch.id));

  function update(s: OperatorSession | null) {
    if (s) operatorStore.set(branch.id, s);
    else operatorStore.clear(branch.id);
    setSession(s);
  }

  // Sign out automatically when the short-lived session expires.
  useEffect(() => {
    if (!session) return;
    const t = setTimeout(() => update(null), Math.max(0, session.expiresAt - Date.now()));
    return () => clearTimeout(t);
  });

  if (!session) return <PinLogin branch={branch} onSignedIn={(s) => update(s)} />;
  if (session.counterId === null) {
    return (
      <CounterPicker
        branch={branch}
        onPick={(id) => update({ ...session, counterId: id })}
        onSignOut={() => update(null)}
      />
    );
  }
  const counter = branch.counters.find((c) => c.id === session.counterId);
  if (!counter) return null;
  return (
    <Dashboard
      branch={branch}
      counter={counter}
      session={session}
      onSwitch={() => update({ ...session, counterId: null })}
      onSignOut={() => update(null)}
    />
  );
}

function PinLogin({ branch, onSignedIn }: { branch: BranchConfig; onSignedIn: (s: OperatorSession) => void }) {
  const { t, branchName } = useI18n();
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiError | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api.login(branch.id, pin);
      onSignedIn({ token: r.token, expiresAt: r.expiresAt, counterId: null });
    } catch (err) {
      setError(toUiError(err));
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <section className="panel narrow">
        <p className="eyebrow">{branchName(branch.id, branch.name)}</p>
        <h1>{t("op.signInTitle")}</h1>
        <p className="muted">{t("op.signInLead")}</p>
        <form onSubmit={submit} className="stack">
          <label className="field">
            <span>{t("op.pinLabel")}</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{4,8}"
              maxLength={8}
              required
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              aria-describedby="pin-help"
            />
          </label>
          <span id="pin-help" className="muted small">
            {t("op.pinHelp")}
          </span>
          {error && <Notice kind="error">{t(error.key, error.vars)}</Notice>}
          <button className="btn btn--primary btn--lg" type="submit" disabled={busy || pin.length < 4}>
            {busy ? t("op.checking") : t("op.signIn")}
          </button>
        </form>
      </section>
    </Shell>
  );
}

function useServiceNames(branch: BranchConfig) {
  const { svc } = useI18n();
  return (ids: string[]) =>
    ids
      .map((id) => {
        const s = branch.services.find((x) => x.id === id);
        return svc(id, s?.name ?? id);
      })
      .join(" · ");
}

function CounterPicker({
  branch,
  onPick,
  onSignOut,
}: {
  branch: BranchConfig;
  onPick: (id: number) => void;
  onSignOut: () => void;
}) {
  const { t, branchName, counter } = useI18n();
  const serviceNames = useServiceNames(branch);
  return (
    <Shell>
      <div className="page-head">
        <div>
          <p className="eyebrow">{branchName(branch.id, branch.name)}</p>
          <h1>{t("op.pickTitle")}</h1>
        </div>
        <button type="button" className="btn btn--ghost" onClick={onSignOut}>
          {t("op.signOut")}
        </button>
      </div>
      <ul className="services services--grid">
        {branch.counters.map((c) => (
          <li key={c.id}>
            <button type="button" className="service" onClick={() => onPick(c.id)}>
              <span className="service__prefix">{c.id}</span>
              <span className="service__body">
                <span className="service__name">{counter(c.id)}</span>
                <span className="service__desc">{serviceNames(c.services)}</span>
              </span>
              <span className="service__cta">{t("op.useCounter")}</span>
            </button>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

type Msg = { kind: "error" | "info" } & UiError;

function Dashboard({
  branch,
  counter,
  session,
  onSwitch,
  onSignOut,
}: {
  branch: BranchConfig;
  counter: CounterDef;
  session: OperatorSession;
  onSwitch: () => void;
  onSignOut: () => void;
}) {
  const { t, svc, branchName, counter: counterName, n, time } = useI18n();
  const serviceNames = useServiceNames(branch);
  const { snapshot, status, error } = useBoard(branch.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<Msg | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const since = (ts: number) => {
    const m = Math.floor((now - ts) / 60_000);
    return m < 1 ? t("op.justNow") : t("op.minutesAgo", { count: m });
  };

  const live = snapshot?.counters.find((c) => c.id === counter.id);
  const current = live?.current ?? null;
  const myServices = snapshot?.services.filter((s) => counter.services.includes(s.id)) ?? [];
  const waitingTotal = myServices.reduce((sum, s) => sum + s.waiting.length, 0);
  const missed = (snapshot?.recent ?? []).filter(
    (r) => r.outcome === "no_show" && counter.services.includes(r.serviceId),
  );

  async function downloadSummary() {
    try {
      const csv = await api.summaryCsv(branch.id, session.token);
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `queueless-${branch.id}-summary.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setMessage({ kind: "error", ...toUiError(e) });
    }
  }

  async function run(label: string, action: OperatorAction) {
    if (busy) return; // ignore taps while a request is in flight
    setBusy(label);
    setMessage(null);
    try {
      const r = await api.act(branch.id, session.token, action);
      if (action.type === "call_next" && !r.ticket) setMessage({ kind: "info", key: "op.nobodyForCounter" });
      else if (r.repeated && action.type === "call_next")
        setMessage({ kind: "info", key: "op.stillServing", vars: { n: r.ticket?.number ?? "" } });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return onSignOut();
      setMessage({ kind: "error", ...toUiError(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Shell wide>
      <div className="page-head">
        <div>
          <p className="eyebrow">{branchName(branch.id, branch.name)}</p>
          <h1>{counterName(counter.id)}</h1>
          <p className="muted small">{serviceNames(counter.services)}</p>
        </div>
        <div className="row">
          <LiveBadge status={status} />
          <button
            type="button"
            className={`btn ${live?.open === false ? "btn--primary" : "btn--ghost"}`}
            onClick={() => run("open", { type: "set_open", counterId: counter.id, open: live?.open === false })}
            disabled={!live || busy !== null}
          >
            {live?.open === false ? t("op.openCounter") : t("op.pauseCounter")}
          </button>
          <button type="button" className="btn btn--ghost" onClick={onSwitch}>
            {t("op.switchCounter")}
          </button>
          <button type="button" className="btn btn--ghost" onClick={onSignOut}>
            {t("op.signOut")}
          </button>
        </div>
      </div>

      {error && !snapshot && <Notice kind="error">{t(error.key, error.vars)}</Notice>}
      {message && <Notice kind={message.kind}>{t(message.key, message.vars)}</Notice>}

      <div className="dash">
        <section
          className={`panel serving ${current ? "serving--active" : ""}`}
          aria-live="polite"
          aria-label={t("op.currentTicketLabel")}
        >
          {current ? (
            <>
              <p className="eyebrow">{t("op.nowServing")}</p>
              <p className="serving__number">{current.number}</p>
              <p className="muted">
                {svc(current.serviceId, branch.services.find((s) => s.id === current.serviceId)?.name ?? "")} ·{" "}
                {t("op.calledAgo", { ago: since(current.calledAt) })}
                {current.recalls > 0 ? ` · ${t("op.recalledTimes", { n: current.recalls })}` : ""}
              </p>
              <div className="serving__actions">
                <button
                  type="button"
                  className="btn btn--success btn--xl"
                  disabled={busy !== null}
                  onClick={() => run("complete", { type: "complete", counterId: counter.id, number: current.number })}
                >
                  {busy === "complete" ? t("op.saving") : t("op.serve")}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--xl"
                  disabled={busy !== null}
                  onClick={() => run("recall", { type: "recall", counterId: counter.id })}
                >
                  {t("op.recall")}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--xl"
                  disabled={busy !== null}
                  onClick={() => run("skip", { type: "skip", counterId: counter.id, number: current.number })}
                  title={t("op.skipTitle")}
                >
                  {t("op.skip")}
                </button>
                <button
                  type="button"
                  className="btn btn--danger btn--xl"
                  disabled={busy !== null || current.recalls < RECALLS_BEFORE_NO_SHOW}
                  onClick={() => run("no_show", { type: "no_show", counterId: counter.id, number: current.number })}
                  aria-describedby="noshow-help"
                >
                  {t("op.noShow")}
                </button>
              </div>
              {current.recalls < RECALLS_BEFORE_NO_SHOW && (
                <p className="muted small" id="noshow-help">
                  {t("op.noShowHelp", { n: RECALLS_BEFORE_NO_SHOW, done: current.recalls })}
                </p>
              )}
            </>
          ) : (
            <>
              <p className="eyebrow">{live?.open === false ? t("op.counterPaused") : t("op.counterFree")}</p>
              <p className="serving__number serving__number--idle">—</p>
              <p className="muted">{t("op.waitingForCounter", { count: waitingTotal })}</p>
              <button
                type="button"
                className="btn btn--primary btn--xl"
                disabled={busy !== null || live?.open === false || !snapshot}
                onClick={() => run("call", { type: "call_next", counterId: counter.id })}
              >
                {busy === "call" ? t("op.calling") : t("op.callNext")}
              </button>
            </>
          )}
        </section>

        <section className="panel" aria-label={t("op.waitingLabel")}>
          <h2>{t("op.waitingTitle")}</h2>
          {myServices.map((s) => (
            <div key={s.id} className="queue-line">
              <div className="queue-line__head">
                <span className="pill">{s.prefix}</span>
                <b>{svc(s.id, s.name)}</b>
                <span className="muted small">
                  {t("op.queueMeta", {
                    count: s.waiting.length,
                    min: n(Math.max(1, Math.round(s.avgServiceSec / 60))),
                  })}
                </span>
              </div>
              <ol className="chips">
                {s.waiting.slice(0, 10).map((num) => (
                  <li key={num} className="chip">
                    {num}
                  </li>
                ))}
                {s.waiting.length === 0 && <li className="muted small">{t("op.nobodyWaiting")}</li>}
                {s.waiting.length > 10 && (
                  <li className="muted small">{t("op.more", { n: n(s.waiting.length - 10) })}</li>
                )}
              </ol>
            </div>
          ))}

          <h2>{t("op.missedTitle")}</h2>
          {missed.length === 0 ? (
            <p className="muted small">{t("op.noMissed")}</p>
          ) : (
            <ul className="missed">
              {missed.map((m) => (
                <li key={m.number}>
                  <span className="chip chip--muted">{m.number}</span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    disabled={busy !== null}
                    onClick={() => run(`requeue-${m.number}`, { type: "requeue", number: m.number })}
                  >
                    {t("op.requeue")}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="panel supervisor" aria-label={t("op.supervisorLabel")}>
        <h2>{t("op.supervisor")}</h2>
        <div className="row">
          <button type="button" className="btn btn--ghost" onClick={downloadSummary}>
            {t("op.downloadSummary")}
          </button>
          <button
            type="button"
            className={`btn ${snapshot?.fallback ? "btn--primary" : "btn--danger"}`}
            disabled={!snapshot || busy !== null}
            onClick={() => run("fallback", { type: "set_fallback", on: !snapshot?.fallback })}
          >
            {snapshot?.fallback ? t("op.resumeDigital") : t("op.switchPaper")}
          </button>
        </div>
        <p className="muted small">{t("op.supervisorNote")}</p>
      </section>
      <p className="muted small">{t("op.sessionEnds", { time: time(new Date(session.expiresAt)) })}</p>
      <BoardFootnote snapshot={snapshot} />
    </Shell>
  );
}

function BoardFootnote({ snapshot }: { snapshot: BoardSnapshot | null }) {
  const { t, n } = useI18n();
  if (!snapshot) return null;
  const busy = snapshot.counters.filter((c) => c.current).length;
  return <p className="muted small">{t("op.branchToday", { busy: n(busy), count: snapshot.counters.length })}</p>;
}
