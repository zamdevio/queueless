import { useCallback, useEffect, useState } from "react";
import {
  applyEvent,
  type Board,
  counterServingTicket,
  errMessage,
  getBoard,
  type QueueEvent,
  subscribeToQueue,
  ticketLabel,
} from "../lib/api";

/** Public display — now serving per counter. */
export function BoardView({ queueId }: { queueId: string }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await getBoard(queueId);
      setBoard(data);
      setError(null);
    } catch (err) {
      setError(errMessage(err, "Could not load public board."));
    }
  }, [queueId]);

  useEffect(() => {
    let disposed = false;
    let evtSource: EventSource | null = null;

    async function init() {
      await load();
      if (disposed) return;
      evtSource = subscribeToQueue(queueId, (event: QueueEvent) => {
        if (event.event === "snapshot") {
          setBoard(event.data);
          return;
        }
        setBoard((prev) => applyEvent(prev, event));
      });
    }

    init();
    return () => {
      disposed = true;
      evtSource?.close();
    };
  }, [queueId, load]);

  if (error) {
    return (
      <div className="board-view">
        <div className="error-panel">{error}</div>
      </div>
    );
  }

  const counters = board?.counters ?? [];
  const showNames = board?.settings?.showNamesOnBoard === true;
  const branchName = board?.branchName ?? "District Service Centre";

  return (
    <div className="board-view board-multi">
      <div className="board-header">
        <div>
          <h1>{branchName}</h1>
          <p className="view-subtitle">Public counter display · {queueId}</p>
        </div>
      </div>

      <div className="board-counters-grid">
        {counters.map((c) => {
          const serving = board ? counterServingTicket(board, c.id) : null;
          const serviceName =
            board?.serviceTypes?.find((s) => s.id === c.serviceTypeId)?.name ?? c.serviceTypeId;
          return (
            <div className="board-counter-card" key={c.id}>
              <div className="board-counter-head">
                <span className="board-counter-label">{c.label}</span>
                <span className="board-counter-service">{serviceName}</span>
              </div>
              <div className="board-counter-now">
                <span className="board-label">Now serving</span>
                <span className="board-number">
                  {serving && serving.state === "called" ? ticketLabel(serving) : "—"}
                </span>
                {showNames && serving?.name && (
                  <span className="board-ticket-name">{serving.name}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="board-footer">
        Live updates · {showNames ? "names visible" : "ticket numbers only"}
      </div>
    </div>
  );
}
