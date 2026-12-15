import type { BoardSnapshot, BranchConfig, CounterDef, OperatorAction } from "@queueless/core";
import { RECALLS_BEFORE_NO_SHOW } from "@queueless/core";
import { type FormEvent, useEffect, useState } from "react";
import { LiveBadge, Notice, Shell } from "../components/Shell";
import { ApiError, api } from "../lib/api";
import { type OperatorSession, operatorStore } from "../lib/storage";
import { useBoard } from "../lib/useBoard";

export function CounterView({ branch }: { branch: BranchConfig }) {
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
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api.login(branch.id, pin);
      onSignedIn({ token: r.token, expiresAt: r.expiresAt, counterId: null });
    } catch (err) {
      setError((err as Error).message);
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <section className="panel narrow">
        <p className="eyebrow">{branch.name}</p>
        <h1>Counter staff sign-in</h1>
        <p className="muted">Enter this branch's operator PIN. Sessions end after 4 hours or when you close the tab.</p>
        <form onSubmit={submit} className="stack">
          <label className="field">
            <span>Operator PIN</span>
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
            4 to 8 digits. After 10 wrong PINs in a minute, sign-in pauses briefly.
          </span>
          {error && <Notice kind="error">{error}</Notice>}
          <button className="btn btn--primary btn--lg" type="submit" disabled={busy || pin.length < 4}>
            {busy ? "Checking…" : "Sign in"}
          </button>
        </form>
      </section>
    </Shell>
  );
}

function serviceNames(branch: BranchConfig, ids: string[]) {
  return ids.map((id) => branch.services.find((s) => s.id === id)?.name ?? id).join(" · ");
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
  return (
    <Shell>
      <div className="page-head">
        <div>
          <p className="eyebrow">{branch.name}</p>
          <h1>Which counter are you at?</h1>
        </div>
        <button type="button" className="btn btn--ghost" onClick={onSignOut}>
          Sign out
        </button>
      </div>
      <ul className="services services--grid">
        {branch.counters.map((c) => (
          <li key={c.id}>
            <button type="button" className="service" onClick={() => onPick(c.id)}>
              <span className="service__prefix">{c.id}</span>
              <span className="service__body">
                <span className="service__name">{c.name}</span>
                <span className="service__desc">{serviceNames(branch, c.services)}</span>
              </span>
              <span className="service__cta">Use this counter</span>
            </button>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

function since(ts: number, now: number) {
  const m = Math.floor((now - ts) / 60_000);
  return m < 1 ? "just now" : `${m} min ago`;
}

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
  const { snapshot, status, error } = useBoard(branch.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const live = snapshot?.counters.find((c) => c.id === counter.id);
  const current = live?.current ?? null;
  const myServices = snapshot?.services.filter((s) => counter.services.includes(s.id)) ?? [];
  const waitingTotal = myServices.reduce((n, s) => n + s.waiting.length, 0);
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
      setMessage({ kind: "error", text: (e as Error).message });
    }
  }

  async function run(label: string, action: OperatorAction) {
    if (busy) return; // ignore taps while a request is in flight
    setBusy(label);
    setMessage(null);
    try {
      const r = await api.act(branch.id, session.token, action);
      if (action.type === "call_next" && !r.ticket)
        setMessage({ kind: "info", text: "Nobody is waiting for this counter." });
      else if (r.repeated && action.type === "call_next")
        setMessage({ kind: "info", text: `${r.ticket?.number} is still being served. Finish it first.` });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return onSignOut();
      setMessage({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Shell wide>
      <div className="page-head">
        <div>
          <p className="eyebrow">{branch.name}</p>
          <h1>{counter.name}</h1>
          <p className="muted small">{serviceNames(branch, counter.services)}</p>
        </div>
        <div className="row">
          <LiveBadge status={status} />
          <button
            type="button"
            className={`btn ${live?.open === false ? "btn--primary" : "btn--ghost"}`}
            onClick={() => run("open", { type: "set_open", counterId: counter.id, open: live?.open === false })}
            disabled={!live || busy !== null}
          >
            {live?.open === false ? "Open counter" : "Pause counter"}
          </button>
          <button type="button" className="btn btn--ghost" onClick={onSwitch}>
            Switch counter
          </button>
          <button type="button" className="btn btn--ghost" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </div>

      {error && !snapshot && <Notice kind="error">{error}</Notice>}
      {message && <Notice kind={message.kind}>{message.text}</Notice>}

      <div className="dash">
        <section
          className={`panel serving ${current ? "serving--active" : ""}`}
          aria-live="polite"
          aria-label="Current ticket"
        >
          {current ? (
            <>
              <p className="eyebrow">Now serving</p>
              <p className="serving__number">{current.number}</p>
              <p className="muted">
                {branch.services.find((s) => s.id === current.serviceId)?.name} · called {since(current.calledAt, now)}
                {current.recalls > 0 ? ` · recalled ${current.recalls}×` : ""}
              </p>
              <div className="serving__actions">
                <button
                  type="button"
                  className="btn btn--success btn--xl"
                  disabled={busy !== null}
                  onClick={() => run("complete", { type: "complete", counterId: counter.id, number: current.number })}
                >
                  {busy === "complete" ? "Saving…" : "Serve"}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--xl"
                  disabled={busy !== null}
                  onClick={() => run("recall", { type: "recall", counterId: counter.id })}
                >
                  Recall
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--xl"
                  disabled={busy !== null}
                  onClick={() => run("skip", { type: "skip", counterId: counter.id, number: current.number })}
                  title="Citizen stepped away: send to the back of the line"
                >
                  Skip
                </button>
                <button
                  type="button"
                  className="btn btn--danger btn--xl"
                  disabled={busy !== null || current.recalls < RECALLS_BEFORE_NO_SHOW}
                  onClick={() => run("no_show", { type: "no_show", counterId: counter.id, number: current.number })}
                  aria-describedby="noshow-help"
                >
                  No-show
                </button>
              </div>
              {current.recalls < RECALLS_BEFORE_NO_SHOW && (
                <p className="muted small" id="noshow-help">
                  No-show unlocks after {RECALLS_BEFORE_NO_SHOW} recalls ({current.recalls}/{RECALLS_BEFORE_NO_SHOW}).
                </p>
              )}
            </>
          ) : (
            <>
              <p className="eyebrow">{live?.open === false ? "Counter paused" : "Counter free"}</p>
              <p className="serving__number serving__number--idle">—</p>
              <p className="muted">{waitingTotal} waiting for this counter</p>
              <button
                type="button"
                className="btn btn--primary btn--xl"
                disabled={busy !== null || live?.open === false || !snapshot}
                onClick={() => run("call", { type: "call_next", counterId: counter.id })}
              >
                {busy === "call" ? "Calling…" : "Call next"}
              </button>
            </>
          )}
        </section>

        <section className="panel" aria-label="Waiting">
          <h2>Waiting for this counter</h2>
          {myServices.map((s) => (
            <div key={s.id} className="queue-line">
              <div className="queue-line__head">
                <span className="pill">{s.prefix}</span>
                <b>{s.name}</b>
                <span className="muted small">
                  {s.waiting.length} waiting · avg {Math.max(1, Math.round(s.avgServiceSec / 60))} min per citizen
                </span>
              </div>
              <ol className="chips">
                {s.waiting.slice(0, 10).map((n) => (
                  <li key={n} className="chip">
                    {n}
                  </li>
                ))}
                {s.waiting.length === 0 && <li className="muted small">Nobody waiting</li>}
                {s.waiting.length > 10 && <li className="muted small">+{s.waiting.length - 10} more</li>}
              </ol>
            </div>
          ))}

          <h2>Missed calls</h2>
          {missed.length === 0 ? (
            <p className="muted small">No missed tickets.</p>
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
                    Put back in line
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="panel supervisor" aria-label="Supervisor tools">
        <h2>Supervisor</h2>
        <div className="row">
          <button type="button" className="btn btn--ghost" onClick={downloadSummary}>
            Download daily summary (CSV)
          </button>
          <button
            type="button"
            className={`btn ${snapshot?.fallback ? "btn--primary" : "btn--danger"}`}
            disabled={!snapshot || busy !== null}
            onClick={() => run("fallback", { type: "set_fallback", on: !snapshot?.fallback })}
          >
            {snapshot?.fallback ? "Resume digital queue" : "Switch hall to paper fallback"}
          </button>
        </div>
        <p className="muted small">
          The summary holds daily counts only (tickets, phone vs tablet, served, no-shows, average wait, ETA accuracy).
          The fallback tells every phone, the tablet and the board to use paper numbers.
        </p>
      </section>
      <p className="muted small">
        Session ends at {new Date(session.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.
      </p>
      <BoardFootnote snapshot={snapshot} />
    </Shell>
  );
}

function BoardFootnote({ snapshot }: { snapshot: BoardSnapshot | null }) {
  if (!snapshot) return null;
  const busy = snapshot.counters.filter((c) => c.current).length;
  return (
    <p className="muted small">
      Branch today: {busy} of {snapshot.counters.length} counters serving · data resets at midnight.
    </p>
  );
}
