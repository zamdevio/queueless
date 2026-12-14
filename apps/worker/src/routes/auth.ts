import { Hono } from "hono";
import {
  clearLoginFailures,
  clientIp,
  type Env,
  loginRateLimited,
  pinMatchesBranch,
  recordLoginFailure,
  sessionCookie,
  signSession,
  verifySession,
} from "../lib/auth";

const auth = new Hono<{ Bindings: Env }>();

auth.post("/login", async (c) => {
  const ip = clientIp(c);
  const rate = await loginRateLimited(c.env, ip);
  if (rate.limited) {
    return c.json({ error: "Too many login attempts. Try again shortly." }, 429, {
      "Retry-After": String(rate.retryAfterSec),
    } as Record<string, string>);
  }

  let pin = "";
  let branchId = "district-demo";
  try {
    const body = await c.req.json<{ pin?: string; branchId?: string }>();
    pin = (body.pin || "").trim();
    if (body.branchId?.trim()) branchId = body.branchId.trim().slice(0, 64);
  } catch {
    return c.json({ error: "Invalid JSON body." }, 400);
  }

  if (!pin) {
    return c.json({ error: "PIN is required." }, 400);
  }

  const ok = await pinMatchesBranch(c.env, pin, branchId);
  if (!ok) {
    await recordLoginFailure(c.env, ip);
    return c.json({ error: "Incorrect PIN for this branch." }, 401);
  }

  await clearLoginFailures(c.env, ip);
  const token = await signSession(c.env, branchId);
  c.header("Set-Cookie", sessionCookie(token), { append: true });
  return c.json({ ok: true, token, branchId });
});

auth.post("/logout", (c) => {
  c.header("Set-Cookie", sessionCookie(null), { append: true });
  return c.json({ ok: true });
});

auth.get("/me", async (c) => {
  const branchId = c.req.query("branchId") ?? undefined;
  const ok = await verifySession(c.env, c.req.raw, branchId);
  if (!ok) return c.json({ ok: false, error: "Not authenticated" }, 401);
  return c.json({ ok: true, role: "operator" });
});

export default auth;
