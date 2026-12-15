import type { BoardSnapshot } from "@queueless/core";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { toUiError, type UiError } from "./errors";

export type LiveStatus = "connecting" | "live" | "reconnecting";

/**
 * Subscribes to the branch's public SSE stream. Every message is a complete snapshot, so a
 * reconnect (automatic, or manual with backoff if the browser gives up) simply resumes from
 * the newest state; no events can be "missed".
 */
export function useBoard(branchId: string) {
  const [snapshot, setSnapshot] = useState<BoardSnapshot | null>(null);
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [error, setError] = useState<UiError | null>(null);
  const latest = useRef<BoardSnapshot | null>(null);

  useEffect(() => {
    let es: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let disposed = false;

    const accept = (s: BoardSnapshot) => {
      const cur = latest.current;
      if (cur && cur.day === s.day && cur.version > s.version) return;
      latest.current = s;
      setSnapshot(s);
      setError(null);
    };

    const connect = () => {
      if (disposed) return;
      es?.close();
      es = new EventSource(api.streamUrl(branchId));
      es.addEventListener("open", () => {
        attempt = 0;
        setStatus("live");
      });
      es.addEventListener("snapshot", (ev) => {
        try {
          accept(JSON.parse((ev as MessageEvent<string>).data) as BoardSnapshot);
          setStatus("live");
        } catch {
          /* ignore a malformed frame; the next one replaces it */
        }
      });
      es.addEventListener("error", () => {
        setStatus("reconnecting");
        if (es?.readyState === EventSource.CLOSED) {
          const delay = Math.min(15_000, 1000 * 2 ** attempt++);
          clearTimeout(retryTimer);
          retryTimer = setTimeout(connect, delay);
        }
      });
    };

    api
      .branch(branchId)
      .then((r) => accept(r.snapshot))
      .catch((e: unknown) => setError(toUiError(e)));
    connect();

    const onVisible = () => {
      if (document.visibilityState === "visible" && (!es || es.readyState === EventSource.CLOSED)) connect();
    };
    const onOnline = () => connect();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      es?.close();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [branchId]);

  return { snapshot, status, error };
}
