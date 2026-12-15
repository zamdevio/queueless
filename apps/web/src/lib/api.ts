import type { ActionResult, BoardSnapshot, BranchConfig, OperatorAction, PublicTicket } from "@queueless/core";

const PROD_API = "https://queueless.zamdevio.workers.dev";

export const API_BASE = (
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? PROD_API : "http://localhost:8787")
).replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit & { token?: string; json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.json !== undefined) headers.set("Content-Type", "application/json");
  if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  } catch {
    throw new ApiError(0, "network", "Can't reach the queue service.");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (!res.ok) throw new ApiError(res.status, data.code ?? "error", data.error ?? `Request failed (${res.status}).`);
  return data as T;
}

const b = (id: string) => `/api/branches/${encodeURIComponent(id)}`;

export const api = {
  branch: (id: string) => request<{ branch: BranchConfig; snapshot: BoardSnapshot }>(b(id)),
  streamUrl: (id: string) => `${API_BASE}${b(id)}/stream`,
  join: (id: string, serviceId: string, channel: "phone" | "kiosk" = "phone") =>
    request<{ token: string; ticket: PublicTicket }>(`${b(id)}/tickets`, {
      method: "POST",
      json: { serviceId, channel },
    }),
  myTicket: (id: string, token: string) => request<{ ticket: PublicTicket }>(`${b(id)}/tickets/me`, { token }),
  cancel: (id: string, token: string) =>
    request<{ ticket: PublicTicket }>(`${b(id)}/tickets/me/cancel`, { method: "POST", token }),
  login: (id: string, pin: string) =>
    request<{ token: string; expiresAt: number }>(`${b(id)}/operator/login`, { method: "POST", json: { pin } }),
  summaryCsv: async (id: string, token: string): Promise<string> => {
    let res: Response;
    try {
      res = await fetch(`${API_BASE}${b(id)}/operator/summary.csv`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "omit",
      });
    } catch {
      throw new ApiError(0, "network", "Can't reach the queue service.");
    }
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { code?: string };
      throw new ApiError(res.status, data.code ?? "summary", "Could not download the summary.");
    }
    return res.text();
  },
  act: (id: string, token: string, action: OperatorAction) =>
    request<ActionResult>(`${b(id)}/operator/actions`, {
      method: "POST",
      token,
      // A fresh id per tap: the server applies each id once, so a retried request is harmless.
      json: { ...action, requestId: crypto.randomUUID() },
    }),
};
