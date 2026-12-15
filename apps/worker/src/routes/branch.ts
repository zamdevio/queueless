import {
  aggregatesToCsv,
  getBranch,
  isChannel,
  isPin,
  isRequestId,
  isServiceId,
  isTicketToken,
  parseOperatorAction,
} from "@queueless/core";
import { Hono } from "hono";
import type { DoResult } from "../do/QueueDO";
import type { Env } from "../env";
import { randomToken, sha256 } from "../lib/crypto";
import { type AppContext, apiError, readJson } from "../lib/http";
import { pinConfigured, verifyPin } from "../lib/pin";
import { anonymizeIp, clientIp } from "../lib/privacy";
import { rateLimit } from "../lib/rate";
import { bearer, signSession, verifySession } from "../lib/session";

const branch = new Hono<{ Bindings: Env }>();

function queueStub(c: AppContext, branchId: string) {
  return c.env.QUEUE_DO.get(c.env.QUEUE_DO.idFromName(`branch:${branchId}`));
}

function send<T>(c: AppContext, r: DoResult<T>, wrap: (v: T) => unknown) {
  return r.ok ? c.json(wrap(r.value) as object) : c.json({ error: r.error, code: r.code }, r.status);
}

function tooMany(c: AppContext, retryAfterSec: number, msg: string) {
  c.header("Retry-After", String(retryAfterSec));
  return apiError(c, 429, "rate_limited", msg);
}

// Every route below needs a known branch.
branch.use("/:branchId/*", async (c, next) => {
  if (!getBranch(c.req.param("branchId"))) return apiError(c, 404, "unknown_branch", "Unknown branch.");
  await next();
});

branch.get("/:branchId", async (c) => {
  const id = c.req.param("branchId");
  const config = getBranch(id);
  if (!config) return apiError(c, 404, "unknown_branch", "Unknown branch.");
  const r = await queueStub(c, id).snapshot(id);
  return send(c, r, (snapshot) => ({ branch: config, snapshot }));
});

branch.get("/:branchId/stream", async (c) => {
  const id = c.req.param("branchId");
  const req = new Request(`https://queue/stream?branch=${encodeURIComponent(id)}`, { signal: c.req.raw.signal });
  return queueStub(c, id).fetch(req);
});

/** Join: the body carries a service id and nothing else. No name, phone or device id is accepted. */
branch.post("/:branchId/tickets", async (c) => {
  const id = c.req.param("branchId");
  const config = getBranch(id)!;
  const body = await readJson(c);
  if (!body) return apiError(c, 400, "bad_json", "Body must be a JSON object.");
  if (!isServiceId(config, body.serviceId)) return apiError(c, 400, "unknown_service", "Unknown service.");

  if (body.channel !== undefined && !isChannel(body.channel))
    return apiError(c, 400, "bad_channel", "Unknown channel.");
  const ipId = await anonymizeIp(c.env, clientIp(c.req.raw.headers));
  const rl = await rateLimit(c.env, "join", `${id}:${body.serviceId}:${ipId}`);
  if (!rl.ok) return tooMany(c, rl.retryAfterSec, "Too many tickets from this network. Please wait a moment.");

  const token = randomToken();
  const r = await queueStub(c, id).join(id, body.serviceId, await sha256(token), body.channel ?? "phone");
  // The token is returned exactly once and only its hash is stored.
  return send(c, r, (ticket) => ({ token, ticket }));
});

async function ticketHash(c: AppContext): Promise<string | null> {
  const t = bearer(c.req.header("Authorization"));
  return t && isTicketToken(t) ? sha256(t) : null;
}

branch.get("/:branchId/tickets/me", async (c) => {
  const id = c.req.param("branchId");
  const h = await ticketHash(c);
  if (!h) return apiError(c, 401, "no_ticket", "Missing or malformed ticket token.");
  return send(c, await queueStub(c, id).ticket(id, h), (ticket) => ({ ticket }));
});

branch.post("/:branchId/tickets/me/cancel", async (c) => {
  const id = c.req.param("branchId");
  const h = await ticketHash(c);
  if (!h) return apiError(c, 401, "no_ticket", "Missing or malformed ticket token.");
  return send(c, await queueStub(c, id).cancel(id, h), (ticket) => ({ ticket }));
});

branch.post("/:branchId/operator/login", async (c) => {
  const id = c.req.param("branchId");
  if (!pinConfigured(c.env, id)) return apiError(c, 503, "pin_not_configured", "Operator PIN is not configured.");
  const rlKey = `${id}:${await anonymizeIp(c.env, clientIp(c.req.raw.headers))}`;
  const rl = await rateLimit(c.env, "login", rlKey, "peek");
  if (!rl.ok) return tooMany(c, rl.retryAfterSec, "Too many wrong PINs. Try again in a minute.");
  const body = await readJson(c);
  if (!body || !isPin(body.pin)) return apiError(c, 400, "bad_pin_format", "PIN must be 4 to 8 digits.");
  if (!(await verifyPin(c.env, id, body.pin))) {
    await rateLimit(c.env, "login", rlKey, "hit");
    return apiError(c, 401, "wrong_pin", "Incorrect PIN.");
  }
  const session = await signSession(c.env, id);
  if (!session) return apiError(c, 503, "session_not_configured", "Session signing is not configured.");
  return c.json({ ok: true, ...session });
});

branch.get("/:branchId/operator/me", async (c) => {
  const token = bearer(c.req.header("Authorization"));
  const ok = token ? await verifySession(c.env, token, c.req.param("branchId")) : false;
  return ok ? c.json({ ok: true }) : apiError(c, 401, "not_signed_in", "Operator sign-in required.");
});

async function signedIn(c: AppContext, id: string): Promise<boolean> {
  const token = bearer(c.req.header("Authorization"));
  return Boolean(token && (await verifySession(c.env, token, id)));
}

/** Supervisor daily summary: aggregate counts per day (inputs for O1-O4), no ticket rows. */
branch.get("/:branchId/operator/summary.csv", async (c) => {
  const id = c.req.param("branchId");
  if (!(await signedIn(c, id))) return apiError(c, 401, "not_signed_in", "Operator sign-in required.");
  const r = await queueStub(c, id).summary(id);
  if (!r.ok) return c.json({ error: r.error, code: r.code }, r.status);
  return c.body(aggregatesToCsv(r.value), 200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="queueless-${id}-summary.csv"`,
  });
});

branch.post("/:branchId/operator/actions", async (c) => {
  const id = c.req.param("branchId");
  if (!(await signedIn(c, id))) return apiError(c, 401, "not_signed_in", "Operator sign-in required.");
  const body = await readJson(c);
  if (!body) return apiError(c, 400, "bad_json", "Body must be a JSON object.");
  const parsed = parseOperatorAction(getBranch(id)!, body);
  if (!parsed.ok) return apiError(c, 400, "bad_action", parsed.error);
  if (body.requestId !== undefined && !isRequestId(body.requestId)) {
    return apiError(c, 400, "bad_request_id", "requestId must be 8-64 url-safe characters.");
  }
  const r = await queueStub(c, id).act(id, parsed.value, body.requestId as string | undefined);
  return send(c, r, (result) => result);
});

export default branch;
