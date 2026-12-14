/* Operator session token + branch PIN login helpers (rate limit via RateLimitDO) */

export type Env = {
  QUEUE_DO: DurableObjectNamespace;
  RATE_LIMIT_DO: DurableObjectNamespace;
  ENVIRONMENT: string;
  OPERATOR_PIN?: string;
  /** JSON map of branchId → PIN (demo / non-secret config; production may use secrets per deploy). */
  BRANCH_OPERATOR_PINS?: string;
  SESSION_SECRET?: string;
  ALLOWED_ORIGINS?: string;
};

export const COOKIE_NAME = "ql_op_session";
const SESSION_TTL_S = 12 * 60 * 60; // 12h

function pinKey(env: Env): string {
  return env.SESSION_SECRET || env.OPERATOR_PIN || "queueless-dev-pin";
}

async function hmacSign(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

function encodeSession(exp: number, branchId: string): string {
  return `${exp}.${crypto.randomUUID()}.${branchId}`;
}

export function parseCookies(header: string | undefined | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const k = part.slice(0, eq).trim();
    if (!k) continue;
    out[k] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return out;
}

export async function signSession(env: Env, branchId: string): Promise<string> {
  const payload = encodeSession(Math.floor(Date.now() / 1000) + SESSION_TTL_S, branchId);
  const sig = await hmacSign(pinKey(env), payload);
  return `${payload}.${sig}`;
}

export async function verifySessionToken(
  env: Env,
  token: string | null | undefined,
  branchId?: string,
): Promise<boolean> {
  if (token == null || token === "") return false;
  const parts = String(token).split(".");
  if (parts.length !== 4) return false;
  const [expStr, , sessionBranch, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
  if (branchId && sessionBranch !== branchId) return false;
  const payload = `${expStr}.${parts[1]}.${sessionBranch}`;
  const expected = await hmacSign(pinKey(env), payload);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

export function sessionBranchId(token: string | null | undefined): string | null {
  if (!token) return null;
  const parts = String(token).split(".");
  if (parts.length !== 4) return null;
  return parts[2] || null;
}

/** Prefer Authorization: Bearer (cross-origin); cookie fallback. */
export async function verifySession(
  env: Env,
  request: Request,
  branchId?: string,
): Promise<boolean> {
  const authHeader = request.headers.get("Authorization") ?? "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  if (bearer) {
    return verifySessionToken(env, bearer, branchId);
  }
  const cookieHeader = request.headers.get("Cookie");
  const cookies = parseCookies(cookieHeader);
  return verifySessionToken(env, cookies[COOKIE_NAME] ?? null, branchId);
}

export function sessionCookie(value: string | null): string {
  if (value === null) {
    return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=0`;
  }
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=${SESSION_TTL_S}`;
}

function rateLimitStub(env: Env) {
  return env.RATE_LIMIT_DO.get(env.RATE_LIMIT_DO.idFromName("login-rate"));
}

export async function loginRateLimited(
  env: Env,
  ip: string,
): Promise<{ limited: boolean; retryAfterSec: number; remaining: number }> {
  try {
    const res = await rateLimitStub(env).fetch(
      new Request(`https://rate/check?ip=${encodeURIComponent(ip)}`),
    );
    return (await res.json()) as { limited: boolean; retryAfterSec: number; remaining: number };
  } catch {
    return { limited: false, retryAfterSec: 0, remaining: 99 };
  }
}

export async function recordLoginFailure(env: Env, ip: string): Promise<void> {
  try {
    await rateLimitStub(env).fetch(
      new Request(`https://rate/fail?ip=${encodeURIComponent(ip)}`, { method: "POST" }),
    );
  } catch {
    // ignore
  }
}

export async function clearLoginFailures(env: Env, ip: string): Promise<void> {
  try {
    await rateLimitStub(env).fetch(
      new Request(`https://rate/clear?ip=${encodeURIComponent(ip)}`, { method: "POST" }),
    );
  } catch {
    // ignore
  }
}

function parseBranchPins(env: Env): Record<string, string> {
  const raw = env.BRANCH_OPERATOR_PINS;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function digestPin(pin: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pin)));
}

export async function pinMatchesBranch(env: Env, pin: string, branchId: string): Promise<boolean> {
  const pins = parseBranchPins(env);
  const expected = pins[branchId] ?? env.OPERATOR_PIN;
  if (!expected) return false;
  const [a, b] = await Promise.all([digestPin(pin), digestPin(expected)]);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** @deprecated use pinMatchesBranch */
export async function pinMatches(env: Env, pin: string): Promise<boolean> {
  return pinMatchesBranch(env, pin, "district-demo");
}

export function clientIp(c: { req: { header: (name: string) => string | undefined } }): string {
  return (
    c.req.header("CF-Connecting-IP") ||
    c.req.header("X-Real-IP") ||
    c.req.header("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "0.0.0.0"
  );
}
