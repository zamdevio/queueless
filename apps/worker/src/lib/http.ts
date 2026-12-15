import type { Context, MiddlewareHandler } from "hono";
import type { Env } from "../env";

export type AppContext = Context<{ Bindings: Env }>;

export const API_SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "X-Frame-Options": "DENY",
};

export function parseAllowedOrigins(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  );
}

/** Exact-match allowlist. No wildcards, no credentials (auth is a Bearer header, never a cookie). */
export function isAllowedOrigin(allowed: Set<string>, origin: string | undefined): boolean {
  return Boolean(origin) && allowed.has(String(origin).replace(/\/+$/, ""));
}

export const securityHeaders: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  await next();
  // Responses proxied from a Durable Object can carry immutable headers; re-wrap before editing.
  c.res = new Response(c.res.body, c.res);
  for (const [k, v] of Object.entries(API_SECURITY_HEADERS)) c.res.headers.set(k, v);
  if (!c.res.headers.has("Cache-Control")) c.res.headers.set("Cache-Control", "no-store");
};

/** Blocks state-changing requests from browsers on origins we do not serve. */
export const originGuard: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const origin = c.req.header("Origin");
  if (c.req.method === "POST" && origin && !isAllowedOrigin(parseAllowedOrigins(c.env.ALLOWED_ORIGINS), origin)) {
    return c.json({ error: "Origin not allowed.", code: "origin_not_allowed" }, 403);
  }
  await next();
};

export function apiError(
  c: AppContext,
  status: 400 | 401 | 403 | 404 | 409 | 413 | 429 | 503,
  code: string,
  error: string,
) {
  return c.json({ error, code }, status);
}

/** Reads a small JSON object body. Returns null on malformed JSON or a non-object. */
export async function readJson(c: AppContext): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await c.req.json();
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
