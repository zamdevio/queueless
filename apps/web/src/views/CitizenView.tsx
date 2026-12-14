import { DEFAULT_BRANCH_NAME } from "@queueless/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ErrorState } from "../components/ErrorState";
import { IconCheck } from "../components/Icons";
import { Pagination } from "../components/Pagination";
import {
  applyEvent,
  type Board,
  errMessage,
  errRetryable,
  etaForTicket,
  findMyTicket,
  getBoard,
  joinQueue,
  leaveQueue,
  markServed,
  nowServingForService,
  type QueueEvent,
  queuePosition,
  subscribeToQueue,
  type Ticket,
  ticketLabel,
} from "../lib/api";
import { getDeviceId } from "../lib/device";

export function CitizenView({ queueId }: { queueId: string }) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [serviceTypeId, setServiceTypeId] = useState("");
  const [calledOpen, setCalledOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const [servingBusy, setServingBusy] = useState(false);
  const calledRef = useRef(false);

  const loadBoard = useCallback(async (): Promise<Board | null> => {
    try {
      const boardData = await getBoard(queueId);
      setBoard(boardData);
      if (!serviceTypeId && boardData.serviceTypes?.[0]?.id) {
        setServiceTypeId(boardData.serviceTypes[0].id);
      }
      setError(null);
      return boardData;
    } catch (err) {
      setError({
        message: errMessage(err, "Failed to load branch queue."),
        retryable: errRetryable(err),
      });
      return null;
    } finally {
      setLoading(false);
    }
  }, [queueId, serviceTypeId]);

  useEffect(() => {
    let disposed = false;
    async function restore() {
      await loadBoard();
      if (disposed) return;
      try {
        const mine = await findMyTicket(queueId, getDeviceId());
        if (mine && !disposed) setTicket(mine);
      } catch {
        // ignore
      }
    }
    restore();
    return () => {
      disposed = true;
    };
  }, [queueId, loadBoard]);

  const ticketRef = useRef<Ticket | null>(null);
  useEffect(() => {
    ticketRef.current = ticket;
  }, [ticket]);

  useEffect(() => {
    let evtSource: EventSource | null = null;

    evtSource = subscribeToQueue(queueId, (event: QueueEvent) => {
      if (event.event === "snapshot") {
        setBoard(event.data);
        setTicket((prev) => {
          if (!prev) return prev;
          const match = (event.data?.tickets || []).find((t: Ticket) => t.id === prev.id);
          if (!match) return prev;
          const changed =
            match.display !== prev.display ||
            match.state !== prev.state ||
            match.calledAt !== prev.calledAt ||
            match.name !== prev.name ||
            match.counterId !== prev.counterId;
          return changed ? { ...prev, ...match } : prev;
        });
        return;
      }

      setBoard((prev) => applyEvent(prev, event));

      if (event.event === "call" || event.event === "recall") {
        const tid = event.data?.ticketId;
        if (!tid) return;
        setTicket((prev) => {
          if (!prev || prev.id !== tid) return prev;
          if (prev.state === "called" && event.event === "call") return prev;
          return {
            ...prev,
            state: "called" as const,
            calledAt: event.data.calledAt ?? prev.calledAt ?? Date.now(),
            counterId: event.data.counterId ?? prev.counterId,
          };
        });
        if (
          ticketRef.current &&
          tid === ticketRef.current.id &&
          (event.event === "call" || event.event === "recall") &&
          !calledRef.current
        ) {
          calledRef.current = true;
          setCalledOpen(true);
        }
      }

      if (
        (event.event === "skip" ||
          event.event === "remove" ||
          event.event === "serve" ||
          event.event === "noshow") &&
        event.data?.ticketId
      ) {
        setTicket((prev) => {
          if (!prev || prev.id !== event.data.ticketId) return prev;
          const state =
            event.event === "serve"
              ? ("served" as const)
              : event.event === "remove"
                ? ("removed" as const)
                : ("skipped" as const);
          if (prev.state === state) return prev;
          return { ...prev, state };
        });
        if (
          event.event === "serve" &&
          ticketRef.current &&
          event.data.ticketId === ticketRef.current.id
        ) {
          setTicket(null);
          calledRef.current = false;
        }
      }
    });

    return () => {
      evtSource?.close();
    };
  }, [queueId]);

  const join = useCallback(async () => {
    setJoining(true);
    setError(null);
    try {
      const deviceId = getDeviceId();
      const meta = {
        userAgent: navigator.userAgent.slice(0, 300),
        language: navigator.language,
        deviceId,
      };
      const st = serviceTypeId || board?.serviceTypes?.[0]?.id;
      const newTicket = await joinQueue(queueId, meta, displayName || undefined, deviceId, st);
      setTicket(newTicket);
      const boardData = await loadBoard();
      if (newTicket.duplicateFromSameIp) {
        toast.warning("This network already has a waiting ticket for this service.");
      } else {
        const eta = boardData ? etaForTicket(boardData, newTicket) : null;
        toast.success(
          eta
            ? `Ticket ${ticketLabel(newTicket)} · est. wait ${eta}`
            : `Ticket ${ticketLabel(newTicket)} — you are in line`,
        );
      }
    } catch (err) {
      const msg = errMessage(err, "Failed to join.");
      if (msg.toLowerCase().includes("already has an active ticket")) {
        try {
          const mine = await findMyTicket(queueId, getDeviceId());
          if (mine) setTicket(mine);
        } catch {
          // ignore
        }
      }
      setError({ message: msg, retryable: errRetryable(err) });
      toast.error(msg);
    } finally {
      setJoining(false);
    }
  }, [queueId, loadBoard, displayName, serviceTypeId, board?.serviceTypes]);

  async function confirmLeave() {
    if (!ticket || leaveBusy) return;
    setLeaveBusy(true);
    setLeaveOpen(false);
    const leavingId = ticket.id;
    const label = ticketLabel(ticket);
    try {
      await leaveQueue(queueId, leavingId);
      setTicket(null);
      toast.success(`${label} left the queue`);
      await loadBoard();
    } catch (err) {
      setError({
        message: errMessage(err, "Failed to leave."),
        retryable: errRetryable(err),
      });
    } finally {
      setLeaveBusy(false);
    }
  }

  async function handleMarkServed() {
    if (!ticket) return;
    setServingBusy(true);
    try {
      await markServed(queueId, ticket.id);
      setTicket(null);
      calledRef.current = false;
      toast.success("Thank you — you may take another ticket if needed");
      await loadBoard();
    } catch (err) {
      setError({
        message: errMessage(err, "Could not mark ticket as served."),
        retryable: errRetryable(err),
      });
    } finally {
      setServingBusy(false);
    }
  }

  if (loading && !ticket && !board) {
    return <div className="loading">Loading {queueId}…</div>;
  }

  if (error && !ticket && !board) {
    return (
      <ErrorState
        title="Could not load queue"
        message={error.message}
        retryable={error.retryable}
        onRetry={loadBoard}
      />
    );
  }

  const tickets = board?.tickets ?? [];
  const waitingTickets = tickets.filter(
    (t) => t.state === "waiting" && (!ticket || t.serviceTypeId === ticket.serviceTypeId),
  );
  const maxWaiting = board?.settings?.maxWaiting ?? 50;
  const waitingCount = board?.waitingCount ?? tickets.filter((t) => t.state === "waiting").length;
  const showNames = board?.settings?.showNamesOnBoard === true;
  const branchTitle = board?.branchName ?? DEFAULT_BRANCH_NAME;

  const position = ticket && board ? queuePosition(board, ticket) : null;
  const etaForMe = ticket && board ? etaForTicket(board, ticket) : null;
  const servingNow = ticket && board ? nowServingForService(board, ticket.serviceTypeId) : null;
  const counterLabel =
    ticket?.counterId && board?.counters?.find((c) => c.id === ticket.counterId)?.label;

  return (
    <div className="student-view citizen-view">
      <div className="view-header">
        <div>
          <h1>{branchTitle}</h1>
          <p className="view-subtitle">Branch · {queueId}</p>
        </div>
        <div className="capacity-pill" aria-live="polite">
          {waitingCount}/{maxWaiting} waiting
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

      {!ticket ? (
        <div className="join-panel">
          <p className="join-hint">
            Scan the QR at the entrance, choose your service, and get a ticket on your phone.
            Optional display name is shown to staff only.
          </p>
          <form
            className="join-form"
            onSubmit={(e) => {
              e.preventDefault();
              join();
            }}
          >
            <label className="join-service-label">
              Service type
              <select
                value={serviceTypeId || board?.serviceTypes?.[0]?.id || ""}
                onChange={(e) => setServiceTypeId(e.target.value)}
                aria-label="Service type"
              >
                {(board?.serviceTypes ?? []).map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.prefix} — {st.name}
                  </option>
                ))}
              </select>
            </label>
            <input
              type="text"
              placeholder="Display name (optional)"
              value={displayName}
              maxLength={40}
              onChange={(e) => setDisplayName(e.target.value)}
              aria-label="Display name"
            />
            <button
              type="submit"
              className="btn-primary"
              disabled={joining || waitingCount >= maxWaiting}
            >
              {joining
                ? "Taking ticket…"
                : waitingCount >= maxWaiting
                  ? "Waiting area full"
                  : "Get ticket"}
            </button>
          </form>
        </div>
      ) : (
        <div className="ticket-card">
          <div className="ticket-card-main">
            <div className="ticket-number-block">
              <span className="ticket-label">Your ticket</span>
              <span className="ticket-big">{ticketLabel(ticket)}</span>
            </div>
            <div className="ticket-facts">
              {ticket.state === "waiting" && position != null && position > 0 && (
                <div className="ticket-fact">
                  <span className="ticket-fact-label">Position</span>
                  <span className="ticket-fact-value">{position}</span>
                </div>
              )}
              {etaForMe && (
                <div className="ticket-fact">
                  <span className="ticket-fact-label">Est. wait</span>
                  <span className="ticket-fact-value">{etaForMe}</span>
                </div>
              )}
              {servingNow && (
                <div className="ticket-fact">
                  <span className="ticket-fact-label">Now serving</span>
                  <span className="ticket-fact-value">{servingNow}</span>
                </div>
              )}
              {ticket.state === "waiting" && (
                <div className="ticket-fact ticket-fact-action">
                  <button
                    className="btn-secondary"
                    onClick={() => setLeaveOpen(true)}
                    disabled={leaveBusy}
                  >
                    {leaveBusy ? "Leaving…" : "Leave queue"}
                  </button>
                </div>
              )}
            </div>
          </div>
          {ticket.state === "called" && (
            <div className="ticket-called-row">
              <p className="ticket-called">
                Please proceed to {counterLabel ?? "your counter"} — it&apos;s your turn.
              </p>
              <button className="btn-primary" onClick={handleMarkServed} disabled={servingBusy}>
                {servingBusy ? "Saving…" : "I've been served"}
              </button>
            </div>
          )}
          {(ticket.state === "skipped" ||
            ticket.state === "removed" ||
            ticket.state === "left") && (
            <div className="ticket-ended">
              <p className="ticket-ended-title">
                {ticketLabel(ticket)} —{" "}
                {ticket.state === "skipped" ? "marked no-show" : ticket.state}
              </p>
              <button className="btn-primary" onClick={join}>
                Get a new ticket
              </button>
            </div>
          )}
        </div>
      )}

      <div className="queue-list">
        <div className="queue-list-header">
          <h2>Waiting (your service)</h2>
          <span className="queue-list-count">
            {waitingTickets.length}/{maxWaiting}
          </span>
        </div>
        <Pagination
          items={waitingTickets}
          searchKeys={showNames ? ["display", "name"] : ["display"]}
          sortKey="number"
          label="tickets"
        >
          {(pageItems) => (
            <ul>
              {pageItems.map((t) => (
                <li key={t.id} className={ticket && t.id === ticket.id ? "self" : ""}>
                  <span>
                    {ticketLabel(t)}
                    {showNames && t.name ? ` · ${t.name}` : ""}
                    {ticket && t.id === ticket.id ? " (you)" : ""}
                  </span>
                </li>
              ))}
              {waitingTickets.length === 0 && <li className="empty-row">No one waiting</li>}
            </ul>
          )}
        </Pagination>
      </div>

      {calledOpen && ticket && (
        <div className="dialog-backdrop" role="dialog" aria-modal="true">
          <div className="dialog-panel">
            <div className="dialog-icon dialog-icon-success">
              <IconCheck size={40} />
            </div>
            <h2>Your number is called</h2>
            <p>
              Ticket <strong>{ticketLabel(ticket)}</strong> — please go to{" "}
              {counterLabel ?? "the counter"}.
            </p>
            <button className="btn-primary" onClick={() => setCalledOpen(false)}>
              On my way
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={leaveOpen}
        title="Leave queue?"
        message={`${ticket ? ticketLabel(ticket) : "Your ticket"} will be removed from the waiting list.`}
        confirmLabel="Leave queue"
        onConfirm={confirmLeave}
        onCancel={() => setLeaveOpen(false)}
      />
    </div>
  );
}
