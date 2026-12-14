import type { ServiceTypeDef } from "@queueless/shared";

export type QueueEvent = {
  event:
    | "join"
    | "leave"
    | "call"
    | "recall"
    | "skip"
    | "serve"
    | "remove"
    | "reset"
    | "snapshot"
    | "settings"
    | "noshow";
  data: any;
};

export type TicketMeta = {
  userAgent?: string;
  country?: string;
  city?: string;
  language?: string;
  ipHash?: string;
  deviceId?: string;
};

export type Ticket = {
  id: string;
  number: number;
  display: string;
  serviceTypeId: string;
  state: "waiting" | "called" | "served" | "skipped" | "left" | "removed";
  createdAt: number;
  meta?: TicketMeta;
  calledAt?: number;
  counterId?: string;
  name?: string;
};

export type ServiceTypeStats = {
  avgServiceMs: number | null;
  samples: number;
  waiting: number;
  issued: number;
};

export type QueueStats = {
  avgServiceMs: number | null;
  samples: number;
  lastServiceMs: number | null;
  issued: number;
  waiting: number;
  byServiceType: Record<string, ServiceTypeStats>;
};

export type JoinResult = Ticket & {
  duplicateFromSameIp?: boolean;
  existingTicketId?: string | null;
};

export type CounterState = {
  id: string;
  label: string;
  serviceTypeId: string;
  nowServingTicketId: string | null;
};

export type ServiceTypeRuntime = ServiceTypeDef & { nextSeq?: number };

export type Board = {
  branchName?: string;
  serviceTypes?: ServiceTypeRuntime[];
  counters?: CounterState[];
  tickets: Ticket[];
  nowServing?: number | null;
  nextNumber?: number;
  settings?: { maxWaiting: number; showNamesOnBoard?: boolean };
  waitingCount?: number;
  stats?: QueueStats;
  byIp?: Record<string, { ticketId: string; display: string }[]>;
};

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:8787").replace(/\/+$/, "");
const TOKEN_KEY = "queueless_operator_token";

export function getApiBase(): string {
  return API_BASE;
}

export class ApiError extends Error {
  status?: number;
  network?: boolean;
  cors?: boolean;
  retryable: boolean;
  unauthorized?: boolean;

  constructor(
    message: string,
    opts?: { status?: number; network?: boolean; cors?: boolean; unauthorized?: boolean },
  ) {
    super(message);
    this.name = "ApiError";
    this.status = opts?.status;
    this.network = opts?.network;
    this.cors = opts?.cors;
    this.unauthorized = opts?.unauthorized;
    this.retryable = opts?.network || !opts?.status || opts.status >= 500;
  }
}

export function getOperatorToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setOperatorToken(token: string): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // ignore
  }
}

export function clearOperatorToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

function networkMessage(): string {
  const base = API_BASE;
  const isRemote =
    /^https?:\/\//.test(base) && !base.includes("localhost") && !base.includes("127.0.0.1");
  if (isRemote) {
    return `Cannot reach the QueueLess API at ${base}. If this site runs on another origin, the Worker CORS allow-list may not include this domain yet — see Docs → Guide → CORS.`;
  }
  return `Cannot reach the QueueLess API at ${base}. Start the worker locally with \`pnpm worker:dev\`, or set VITE_API_URL to your deployed Worker (see Docs → Development).`;
}

async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = getOperatorToken();
  const headers = new Headers(init?.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(networkMessage(), { network: true, cors: true });
  }

  if (res.status === 401) {
    clearOperatorToken();
    let detail = "";
    try {
      const body = await res.json();
      detail = body?.error || "";
    } catch {
      // ignore
    }
    throw new ApiError(detail || "Session expired. Please sign in again.", {
      status: 401,
      unauthorized: true,
    });
  }

  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json();
      detail = body?.error || body?.message || "";
    } catch {
      // ignore
    }
    const message =
      detail ||
      (res.status === 409
        ? "The waiting area is full or the action conflicts with queue state."
        : res.status === 404
          ? "Not found — that branch or ticket does not exist."
          : res.status >= 500
            ? "Server error — the queue service had a problem."
            : `Request failed (${res.status}).`);
    throw new ApiError(message, { status: res.status });
  }

  return res;
}

export async function loginOperator(pin: string, branchId: string): Promise<void> {
  const res = await apiFetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin, branchId }),
  });
  const data = await res.json();
  if (data?.token) {
    setOperatorToken(data.token);
  }
}

export async function logoutOperator(): Promise<void> {
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } finally {
    clearOperatorToken();
  }
}

export async function operatorMe(branchId?: string): Promise<boolean> {
  try {
    const q = branchId ? `?branchId=${encodeURIComponent(branchId)}` : "";
    const res = await apiFetch(`/api/auth/me${q}`);
    const data = await res.json();
    return data.ok === true;
  } catch {
    return false;
  }
}

export async function joinQueue(
  queueId: string,
  meta?: TicketMeta,
  name?: string,
  deviceId?: string,
  serviceTypeId?: string,
): Promise<JoinResult> {
  const res = await apiFetch(`/api/queue/${queueId}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ meta, name, deviceId, serviceTypeId }),
  });
  return res.json();
}

export async function leaveQueue(queueId: string, ticketId: string): Promise<void> {
  await apiFetch(`/api/queue/${queueId}/leave/${ticketId}`, { method: "POST" });
}

export async function getBoard(queueId: string): Promise<Board> {
  const res = await apiFetch(`/api/queue/${queueId}`);
  return res.json();
}

export async function getBranchConfig(queueId: string): Promise<{
  branchName: string;
  serviceTypes: ServiceTypeDef[];
  counters: Omit<CounterState, "nowServingTicketId">[];
}> {
  const res = await apiFetch(`/api/queue/${queueId}/config`);
  return res.json();
}

export async function findMyTicket(queueId: string, deviceId: string): Promise<Ticket | null> {
  const board = await getBoard(queueId);
  return (
    board.tickets.find(
      (t) => t.meta?.deviceId === deviceId && (t.state === "waiting" || t.state === "called"),
    ) || null
  );
}

export async function callNext(
  queueId: string,
  counterId: string,
): Promise<(Ticket & { counterLabel?: string }) | null> {
  const res = await apiFetch(`/api/queue/${queueId}/call-next/${counterId}`, {
    method: "POST",
  });
  const data = await res.json();
  if (data === null) return null;
  return data;
}

export async function recallCounter(queueId: string, counterId: string): Promise<void> {
  await apiFetch(`/api/queue/${queueId}/recall/${counterId}`, { method: "POST" });
}

export async function skipTicket(queueId: string, ticketId: string): Promise<void> {
  await apiFetch(`/api/queue/${queueId}/skip/${ticketId}`, { method: "POST" });
}

export async function markNoShow(queueId: string, ticketId: string): Promise<void> {
  await apiFetch(`/api/queue/${queueId}/noshow/${ticketId}`, { method: "POST" });
}

export async function markServed(queueId: string, ticketId: string): Promise<void> {
  await apiFetch(`/api/queue/${queueId}/serve/${ticketId}`, { method: "POST" });
}

export async function removeTicket(queueId: string, ticketId: string): Promise<void> {
  await apiFetch(`/api/queue/${queueId}/remove/${ticketId}`, { method: "POST" });
}

export async function resetQueue(queueId: string): Promise<void> {
  await apiFetch(`/api/queue/${queueId}/reset`, { method: "POST" });
}

export async function updateQueueSettings(
  queueId: string,
  maxWaiting: number,
  showNamesOnBoard?: boolean,
): Promise<void> {
  await apiFetch(`/api/queue/${queueId}/settings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ maxWaiting, showNamesOnBoard }),
  });
}

export async function exportQueueHistory(
  queueId: string,
  format: "csv" | "json" | "markdown",
): Promise<string | object> {
  const res = await apiFetch(`/api/queue/${queueId}/export?format=${format}`);
  if (format === "json") return res.json();
  return res.text();
}

export function downloadExport(
  queueId: string,
  format: "csv" | "json" | "markdown",
  content: string | object,
): void {
  const ext = format === "markdown" ? "md" : format;
  const mime =
    format === "csv"
      ? "text/csv;charset=utf-8"
      : format === "markdown"
        ? "text/markdown;charset=utf-8"
        : "application/json;charset=utf-8";
  const body = typeof content === "string" ? content : JSON.stringify(content, null, 2);
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `queueless-${queueId}-export.${ext}`;
  a.click();
  URL.revokeObjectURL(url);
}

export function subscribeToQueue(
  queueId: string,
  onEvent: (event: QueueEvent) => void,
  onOpen?: () => void,
  onError?: () => void,
): EventSource {
  const evtSource = new EventSource(`${API_BASE}/api/queue/${queueId}/stream`);
  evtSource.onopen = () => onOpen?.();
  evtSource.onmessage = (e) => {
    try {
      onEvent(JSON.parse(e.data));
    } catch {
      console.error("Failed to parse SSE event", e.data);
    }
  };
  evtSource.onerror = () => onError?.();
  return evtSource;
}

export function ticketLabel(t: Pick<Ticket, "display" | "number">): string {
  return t.display || String(t.number);
}

export function queuePosition(board: Board, ticket: Ticket): number | null {
  if (ticket.state !== "waiting") return null;
  const waiting = board.tickets
    .filter((t) => t.state === "waiting" && t.serviceTypeId === ticket.serviceTypeId)
    .sort((a, b) => a.number - b.number);
  const idx = waiting.findIndex((t) => t.id === ticket.id);
  return idx >= 0 ? idx + 1 : null;
}

export function etaForTicket(board: Board, ticket: Ticket): string | null {
  const pos = queuePosition(board, ticket);
  if (pos == null || pos <= 0) return null;
  const avg =
    board.stats?.byServiceType?.[ticket.serviceTypeId]?.avgServiceMs ?? board.stats?.avgServiceMs;
  if (avg == null) return null;
  return formatEtaMs(pos * avg);
}

export function counterServingTicket(board: Board, counterId: string): Ticket | null {
  const counter = board.counters?.find((c) => c.id === counterId);
  if (!counter?.nowServingTicketId) return null;
  return board.tickets.find((t) => t.id === counter.nowServingTicketId) ?? null;
}

export function nowServingForService(board: Board, serviceTypeId: string): string | null {
  if (!board.counters) return null;
  for (const c of board.counters) {
    if (c.serviceTypeId !== serviceTypeId) continue;
    const t = counterServingTicket(board, c.id);
    if (t?.state === "called") return ticketLabel(t);
  }
  return null;
}

export function applyEvent(prev: Board | null, event: QueueEvent): Board | null {
  if (!prev) return prev;
  switch (event.event) {
    case "snapshot":
      return event.data as Board;
    case "join":
      return {
        ...prev,
        tickets: [...prev.tickets, event.data],
        waitingCount: (prev.waitingCount ?? 0) + 1,
        stats: prev.stats
          ? {
              ...prev.stats,
              waiting: (prev.stats.waiting ?? 0) + 1,
            }
          : prev.stats,
      };
    case "leave":
      return {
        ...prev,
        waitingCount: Math.max((prev.waitingCount ?? 1) - 1, 0),
        tickets: prev.tickets.map((t) =>
          t.id === event.data.ticketId ? { ...t, state: "left" as const } : t,
        ),
      };
    case "call":
      return {
        ...prev,
        stats: event.data.stats ?? prev.stats,
        waitingCount:
          typeof event.data.stats?.waiting === "number"
            ? event.data.stats.waiting
            : Math.max((prev.waitingCount ?? 1) - 1, 0),
        counters: prev.counters?.map((c) =>
          c.id === event.data.counterId ? { ...c, nowServingTicketId: event.data.ticketId } : c,
        ),
        tickets: prev.tickets.map((t) =>
          t.id === event.data.ticketId
            ? {
                ...t,
                state: "called" as const,
                calledAt: event.data.calledAt ?? Date.now(),
                counterId: event.data.counterId,
              }
            : t,
        ),
      };
    case "recall":
      return prev;
    case "skip":
    case "noshow":
      return {
        ...prev,
        waitingCount: Math.max(prev.waitingCount ?? 0, 0),
        counters: prev.counters?.map((c) =>
          c.nowServingTicketId === event.data.ticketId ? { ...c, nowServingTicketId: null } : c,
        ),
        tickets: prev.tickets.map((t) =>
          t.id === event.data.ticketId ? { ...t, state: "skipped" as const } : t,
        ),
      };
    case "serve":
      return {
        ...prev,
        waitingCount:
          typeof event.data.waitingCount === "number" ? event.data.waitingCount : prev.waitingCount,
        stats: event.data.stats ?? prev.stats,
        counters: prev.counters?.map((c) =>
          c.nowServingTicketId === event.data.ticketId ? { ...c, nowServingTicketId: null } : c,
        ),
        tickets: prev.tickets.map((t) =>
          t.id === event.data.ticketId ? { ...t, state: "served" as const } : t,
        ),
      };
    case "remove":
      return {
        ...prev,
        waitingCount: Math.max((prev.waitingCount ?? 1) - 1, 0),
        tickets: prev.tickets.map((t) =>
          t.id === event.data.ticketId ? { ...t, state: "removed" as const } : t,
        ),
      };
    case "settings":
      return { ...prev, settings: event.data };
    case "reset":
      return {
        branchName: prev.branchName,
        serviceTypes: prev.serviceTypes,
        counters: prev.counters?.map((c) => ({ ...c, nowServingTicketId: null })),
        tickets: [],
        waitingCount: 0,
        settings: prev.settings,
        stats: prev.stats
          ? {
              ...prev.stats,
              waiting: 0,
              issued: 0,
              samples: 0,
              avgServiceMs: null,
              lastServiceMs: null,
              byServiceType: {},
            }
          : prev.stats,
      };
    default:
      return prev;
  }
}

export function errMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

export function errRetryable(err: unknown): boolean {
  if (err instanceof ApiError) return err.retryable;
  return true;
}

export function isUnauthorized(err: unknown): boolean {
  return err instanceof ApiError && err.unauthorized === true;
}

export function isCorsOrNetwork(err: unknown): boolean {
  return err instanceof ApiError && err.cors === true;
}

export function formatEtaMs(ms: number | null | undefined): string | null {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return null;
  const minutes = ms / 60_000;
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return `~${Math.ceil(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  const rem = Math.round(minutes % 60);
  return `~${hours}h${rem ? ` ${rem}m` : ""}`;
}

export function formatClockTime(ts: number | null | undefined): string | null {
  if (ts == null || !Number.isFinite(ts)) return null;
  const d = new Date(ts);
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (new Date().toDateString() === d.toDateString()) return time;
  const md = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `${md} ${time}`;
}
