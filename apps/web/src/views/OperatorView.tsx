import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ErrorState } from "../components/ErrorState";
import { Pagination } from "../components/Pagination";
import {
  applyEvent,
  type Board,
  callNext,
  counterServingTicket,
  downloadExport,
  errMessage,
  errRetryable,
  exportQueueHistory,
  formatClockTime,
  getBoard,
  isUnauthorized,
  markNoShow,
  markServed,
  type QueueEvent,
  recallCounter,
  removeTicket,
  resetQueue,
  skipTicket,
  subscribeToQueue,
  type Ticket,
  ticketLabel,
  updateQueueSettings,
} from "../lib/api";
import { useAuth } from "../lib/auth";
import { OperatorDemoView } from "./OperatorDemoView";
import { OperatorLogin } from "./OperatorLogin";

type ConfirmKind = "reset" | "skip" | "remove";

interface ConfirmState {
  kind: ConfirmKind;
  ticketId?: string;
  number?: number;
}

export function OperatorView({ queueId }: { queueId: string }) {
  const { isOperator, loading: authLoading, logout, resetSession, checkBranch } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [maxInput, setMaxInput] = useState("");
  const [showNamesOnBoard, setShowNamesOnBoard] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  /** Locks mutating actions while a request is in flight. */
  const [busy, setBusy] = useState(false);

  const handleAuthFailure = useCallback(
    (err: unknown) => {
      if (isUnauthorized(err)) {
        resetSession();
        toast.error("Session expired — please sign in again.");
        return true;
      }
      return false;
    },
    [resetSession],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const boardData = await getBoard(queueId);
      setBoard(boardData);
      setMaxInput(String(boardData.settings?.maxWaiting ?? 50));
      setShowNamesOnBoard(boardData.settings?.showNamesOnBoard === true);
    } catch (err) {
      if (handleAuthFailure(err)) {
        setLoading(false);
        return;
      }
      setError({
        message: errMessage(err, "Failed to load queue."),
        retryable: errRetryable(err),
      });
    } finally {
      setLoading(false);
    }
  }, [queueId, handleAuthFailure]);

  useEffect(() => {
    void checkBranch(queueId);
  }, [queueId, checkBranch]);

  useEffect(() => {
    let disposed = false;
    let evtSource: EventSource | null = null;

    async function init() {
      await load();
      if (disposed) return;
      evtSource = subscribeToQueue(queueId, (event: QueueEvent) => {
        setBoard((prev) => applyEvent(prev, event));
        if (event.event === "settings") {
          setMaxInput(String(event.data?.maxWaiting ?? ""));
          setShowNamesOnBoard(event.data?.showNamesOnBoard === true);
        }
      });
    }

    init();
    return () => {
      disposed = true;
      evtSource?.close();
    };
  }, [queueId, load]);

  function reportError(err: unknown) {
    if (handleAuthFailure(err)) return;
    setError({
      message: errMessage(err, "Action failed."),
      retryable: errRetryable(err),
    });
    toast.error(errMessage(err, "Action failed."));
  }

  async function handleCallNext(counterId: string) {
    if (busy) return;
    setBusy(true);
    try {
      const called = await callNext(queueId, counterId);
      if (called)
        toast.success(`Called ${ticketLabel(called)} at ${called.counterLabel ?? counterId}`);
      else toast.info("No one waiting for this counter's service.");
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleRecall(counterId: string) {
    if (busy) return;
    setBusy(true);
    try {
      await recallCounter(queueId, counterId);
      toast.success("Ticket re-announced on display");
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkServed(ticket: Ticket) {
    if (busy) return;
    setBusy(true);
    try {
      await markServed(queueId, ticket.id);
      toast.success(`${ticketLabel(ticket)} marked served`);
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleNoShow(ticket: Ticket) {
    if (busy) return;
    setBusy(true);
    try {
      await markNoShow(queueId, ticket.id);
      toast.success(`${ticketLabel(ticket)} marked no-show`);
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleSettings() {
    if (busy) return;
    const max = Number(maxInput);
    if (!Number.isFinite(max) || max < 0) {
      toast.error("Max waiting must be a number ≥ 0");
      return;
    }
    const waitingCount = board?.waitingCount ?? 0;
    if (max < waitingCount) {
      toast.error(
        `Cannot set max to ${max} — ${waitingCount} customers are already in line. Serve or remove some first, or Reset queue to start fresh.`,
      );
      return;
    }
    setBusy(true);
    try {
      await updateQueueSettings(queueId, max, showNamesOnBoard);
      toast.success(
        showNamesOnBoard
          ? `Queue limit set to ${max} · names visible on board`
          : `Queue limit set to ${max} · board shows numbers only`,
      );
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleExport(format: "csv" | "json" | "markdown") {
    try {
      const data = await exportQueueHistory(queueId, format);
      downloadExport(queueId, format, data);
      toast.success(`Exported ${format.toUpperCase()}`);
    } catch (err) {
      reportError(err);
    }
  }

  async function handleLogout() {
    try {
      await logout();
      toast.success("Signed out");
    } catch {
      resetSession();
    }
  }

  async function runConfirmed() {
    if (!confirm || busy) return;
    setConfirm(null);
    setBusy(true);
    try {
      if (confirm.kind === "reset") {
        await resetQueue(queueId);
        toast.success("Queue reset");
      } else if (confirm.kind === "skip" && confirm.ticketId) {
        await skipTicket(queueId, confirm.ticketId);
        toast.success(`Ticket #${confirm.number ?? ""} skipped`);
      } else if (confirm.kind === "remove" && confirm.ticketId) {
        await removeTicket(queueId, confirm.ticketId);
        toast.success(`Ticket #${confirm.number ?? ""} removed`);
      }
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  }

  if (authLoading) return <div className="loading">Checking operator session…</div>;
  if (!isOperator) {
    if (showLogin) return <OperatorLogin branchId={queueId} />;
    return <OperatorDemoView queueId={queueId} onSignIn={() => setShowLogin(true)} />;
  }
  if (loading && !board) return <div className="loading">Loading queue {queueId}…</div>;
  if (error && !board) {
    return (
      <ErrorState
        title="Could not load queue"
        message={error.message}
        retryable={error.retryable}
        onRetry={load}
      />
    );
  }

  const tickets = board?.tickets ?? [];
  const waitingTickets = tickets.filter((t) => t.state === "waiting");
  const historyTickets = tickets.filter((t) => t.state !== "waiting");
  const counters = board?.counters ?? [];
  const maxWaiting = board?.settings?.maxWaiting ?? 50;
  const waitingCount = board?.waitingCount ?? waitingTickets.length;
  const stats = board?.stats;

  const confirmTitle =
    confirm?.kind === "reset"
      ? "Reset queue?"
      : confirm?.kind === "skip"
        ? "Skip ticket?"
        : "Remove ticket?";
  const confirmMsg =
    confirm?.kind === "reset"
      ? `All tickets in "${queueId}" will be cleared. Waiting customers will lose their place. This cannot be undone.`
      : confirm?.kind === "skip"
        ? `Ticket #${confirm?.number} will be marked skipped and removed from the waiting list.`
        : `Ticket #${confirm?.number} will be removed from the queue and marked removed.`;

  return (
    <div className="operator-view">
      <div className="view-header">
        <div>
          <h1>{board?.branchName ?? "District Service Centre"}</h1>
          <p className="view-subtitle">Operator · branch {queueId}</p>
        </div>
      </div>

      {error && (
        <ErrorState
          title="Action failed"
          message={error.message}
          retryable={error.retryable}
          onRetry={() => setError(null)}
        />
      )}

      <div className="ops-grid">
        <div className="ops-primary">
          <div className="ops-counters">
            <div className="ops-counters-head">
              <h2>Counters</h2>
              <button
                className="btn-secondary"
                type="button"
                onClick={() => {
                  if (!busy) setConfirm({ kind: "reset" });
                }}
                disabled={busy}
              >
                Reset branch day
              </button>
            </div>
            <div className="ops-counters-grid">
              {counters.map((c) => {
                const serving = board ? counterServingTicket(board, c.id) : null;
                const serviceName =
                  board?.serviceTypes?.find((s) => s.id === c.serviceTypeId)?.name ?? "";
                const waitingForService = waitingTickets.filter(
                  (t) => t.serviceTypeId === c.serviceTypeId,
                ).length;
                return (
                  <div className="ops-counter-card" key={c.id}>
                    <div className="ops-counter-title">
                      <strong>{c.label}</strong>
                      <span>{serviceName}</span>
                    </div>
                    <div className="ops-counter-now">
                      Now serving{" "}
                      <span className="ops-hero-number">
                        {serving && serving.state === "called" ? ticketLabel(serving) : "—"}
                      </span>
                    </div>
                    <div className="ops-counter-actions">
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={busy || waitingForService === 0}
                        onClick={() => handleCallNext(c.id)}
                      >
                        Call next ({waitingForService})
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={busy || !serving}
                        onClick={() => handleRecall(c.id)}
                      >
                        Recall
                      </button>
                      {serving && serving.state === "called" && (
                        <>
                          <button
                            type="button"
                            className="btn-secondary"
                            disabled={busy}
                            onClick={() => handleMarkServed(serving)}
                          >
                            Served
                          </button>
                          <button
                            type="button"
                            className="btn-secondary"
                            disabled={busy}
                            onClick={() => handleNoShow(serving)}
                          >
                            No-show
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="queue-list ops-panel">
            <div className="queue-list-header">
              <h2>Waiting customers</h2>
              <span className="queue-list-count">
                {waitingCount}/{maxWaiting}
              </span>
            </div>
            <Pagination
              items={waitingTickets}
              searchKeys={["name"]}
              sortKey="number"
              label="waiting tickets"
            >
              {(pageItems) => (
                <ul>
                  {pageItems.map((t: Ticket) => (
                    <li key={t.id}>
                      <div className="ticket-row">
                        <span className="ticket-num">
                          {ticketLabel(t)}
                          {t.name ? ` · ${t.name}` : ""}
                        </span>
                        <span className="ticket-meta">
                          {[
                            formatClockTime(t.createdAt)
                              ? `joined ${formatClockTime(t.createdAt)}`
                              : null,
                            t.meta?.country,
                            t.meta?.city,
                            t.meta?.language,
                            t.meta?.userAgent?.slice(0, 40),
                          ]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </span>
                      </div>
                      <div className="actions">
                        <button
                          disabled={busy}
                          onClick={() => {
                            if (busy) return;
                            setConfirm({ kind: "skip", ticketId: t.id, number: t.number });
                          }}
                        >
                          Skip
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => {
                            if (busy) return;
                            setConfirm({ kind: "remove", ticketId: t.id, number: t.number });
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                  {waitingTickets.length === 0 && <li className="empty-row">No one waiting</li>}
                </ul>
              )}
            </Pagination>
          </div>

          <div className="history ops-panel">
            <div className="queue-list-header">
              <h2>History</h2>
              <span className="queue-list-count">{historyTickets.length}</span>
            </div>
            <Pagination
              items={historyTickets}
              searchKeys={["name"]}
              sortKey="number"
              sortDir="desc"
              label="history tickets"
            >
              {(pageItems) => (
                <ul>
                  {pageItems.map((t) => (
                    <li key={t.id} className={`history-row ${t.state}`}>
                      <div className="ticket-row">
                        <span className="ticket-num">
                          #{t.number}
                          {t.name ? ` · ${t.name}` : ""} · {t.state}
                        </span>
                        <span className="ticket-meta">
                          {[
                            formatClockTime(t.createdAt)
                              ? `joined ${formatClockTime(t.createdAt)}`
                              : null,
                            t.calledAt ? `called ${formatClockTime(t.calledAt)}` : null,
                            t.meta?.country,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </span>
                      </div>
                    </li>
                  ))}
                  {historyTickets.length === 0 && <li className="empty-row">No history yet</li>}
                </ul>
              )}
            </Pagination>
          </div>
        </div>

        <aside className="ops-side">
          <div className="ops-side-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                const url = `${window.location.origin}/board/${queueId}`;
                navigator.clipboard.writeText(url).then(
                  () => toast.success("Board link copied"),
                  () => toast.error("Could not copy link"),
                );
              }}
            >
              Copy board link
            </button>
            <button type="button" className="btn-secondary" onClick={handleLogout}>
              Sign out
            </button>
          </div>

          <div className="ops-stats">
            <div className="stat-card">
              <div className="stat-content">
                <div className="stat-value">
                  {stats?.avgServiceMs != null ? `${Math.round(stats.avgServiceMs / 1000)}s` : "—"}
                </div>
                <div className="stat-label">Avg service</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-content">
                <div className="stat-value">{stats?.samples ?? 0}</div>
                <div className="stat-label">Samples</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-content">
                <div className="stat-value">{stats?.issued ?? waitingCount}</div>
                <div className="stat-label">Issued</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-content">
                <div className="stat-value">
                  {waitingCount}/{maxWaiting}
                </div>
                <div className="stat-label">In line</div>
              </div>
            </div>
          </div>

          <div className="ops-settings ops-panel">
            <h2>Queue settings</h2>
            <label className="ops-setting-row" htmlFor="maxWaiting">
              Max waiting
              <input
                id="maxWaiting"
                type="number"
                min={0}
                max={10000}
                value={maxInput}
                onChange={(e) => setMaxInput(e.target.value)}
              />
            </label>
            <label className="ops-setting-row" htmlFor="showNamesOnBoard">
              Show names on board
              <input
                id="showNamesOnBoard"
                type="checkbox"
                checked={showNamesOnBoard}
                onChange={(e) => setShowNamesOnBoard(e.target.checked)}
              />
            </label>
            <p className="ops-setting-hint">
              Off by default — public board shows ticket numbers only.
            </p>
            <button
              type="button"
              className="btn-primary ops-save"
              onClick={handleSettings}
              disabled={busy}
            >
              {busy ? "Saving…" : "Save settings"}
            </button>

            <div className="ops-export-block">
              <span className="export-label">Export</span>
              <div className="ops-export-btns">
                <button type="button" className="btn-secondary" onClick={() => handleExport("csv")}>
                  CSV
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => handleExport("json")}
                >
                  JSON
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => handleExport("markdown")}
                >
                  MD
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={confirmTitle}
        message={confirmMsg}
        confirmLabel={
          confirm?.kind === "reset"
            ? "Reset queue"
            : confirm?.kind === "skip"
              ? "Skip ticket"
              : "Remove ticket"
        }
        onConfirm={runConfirmed}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
