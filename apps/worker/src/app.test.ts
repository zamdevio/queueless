import { afterEach, describe, expect, it, vi } from "vitest";
import { RateLimitDO } from "./do/RateLimitDO";
import type { Env } from "./env";
import { app } from "./index";
import { timingSafeEqual } from "./lib/crypto";
import { verifyPin } from "./lib/pin";
import { anonymizeIp } from "./lib/privacy";
import { SESSION_TTL_MS, signSession, verifySession } from "./lib/session";
import { FakeStorage, fakeCtx, makeEnv, ORIGIN, pinHash, TEST_PIN } from "./test-env";

const B = "/api/branches/dsc-demo";
type Json = Record<string, any>;

async function call(env: Env, path: string, init: RequestInit & { json?: unknown } = {}) {
  const headers = new Headers(init.headers);
  if (init.json !== undefined) headers.set("Content-Type", "application/json");
  const res = await app.request(
    path,
    { ...init, headers, body: init.json !== undefined ? JSON.stringify(init.json) : init.body },
    env,
  );
  const text = await res.text();
  let body: Json = {};
  try {
    body = JSON.parse(text);
  } catch {
    body = { raw: text };
  }
  return { res, body };
}

async function join(env: Env, serviceId = "A", extra: Json = {}) {
  return call(env, `${B}/tickets`, { method: "POST", json: { serviceId, ...extra } });
}

async function login(env: Env, pin = TEST_PIN, ip = "203.0.113.7") {
  return call(env, `${B}/operator/login`, { method: "POST", json: { pin }, headers: { "CF-Connecting-IP": ip } });
}

async function act(env: Env, token: string, json: Json) {
  return call(env, `${B}/operator/actions`, { method: "POST", json, headers: { Authorization: `Bearer ${token}` } });
}

afterEach(() => vi.useRealTimers());

describe("[AC1] join over the API", () => {
  it("[AC1] returns a ticket number and a 256-bit token, then the token reads the ticket", async () => {
    const { env } = await makeEnv();
    const { res, body } = await join(env, "A");
    expect(res.status).toBe(200);
    expect(body.ticket.number).toBe("A001");
    expect(body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const me = await call(env, `${B}/tickets/me`, { headers: { Authorization: `Bearer ${body.token}` } });
    expect(me.body.ticket).toMatchObject({ number: "A001", status: "waiting" });
  });
  it("[AC1] the branch endpoint lists services and counters", async () => {
    const { env } = await makeEnv();
    const { body } = await call(env, B);
    expect(body.branch.services.map((s: Json) => s.prefix)).toEqual(["A", "B", "C"]);
    expect(body.snapshot.counters).toHaveLength(4);
  });
});

describe("[AC5][AC7] operator journey over the API", () => {
  it("[AC5] call next then [AC7] complete moves the citizen to served", async () => {
    const { env } = await makeEnv();
    const t = await join(env, "B");
    const { body: s } = await login(env);
    const called = await act(env, s.token, { type: "call_next", counterId: 3, requestId: crypto.randomUUID() });
    expect(called.body.ticket.number).toBe("B001");
    const me1 = await call(env, `${B}/tickets/me`, { headers: { Authorization: `Bearer ${t.body.token}` } });
    expect(me1.body.ticket).toMatchObject({ status: "called", counterId: 3 });
    const done = await act(env, s.token, { type: "complete", counterId: 3, number: "B001" });
    expect(done.body.ticket.status).toBe("served");
    const me2 = await call(env, `${B}/tickets/me`, { headers: { Authorization: `Bearer ${t.body.token}` } });
    expect(me2.body.ticket.status).toBe("served");
  });
});

describe("[R1] idempotency over the network", () => {
  it("[R1] two concurrent call-next taps never skip a citizen", async () => {
    const { env } = await makeEnv();
    await join(env, "A");
    await join(env, "A");
    const { body: s } = await login(env);
    const [a, b] = await Promise.all([
      act(env, s.token, { type: "call_next", counterId: 1, requestId: "tap-aaaa-1111" }),
      act(env, s.token, { type: "call_next", counterId: 1, requestId: "tap-bbbb-2222" }),
    ]);
    expect([a.body.ticket.number, b.body.ticket.number]).toEqual(["A001", "A001"]);
    const { body } = await call(env, B);
    expect(body.snapshot.services[0].waiting).toEqual(["A002"]);
  });
  it("[R1] a retried request with the same requestId is applied once", async () => {
    const { env } = await makeEnv();
    await join(env, "C");
    const { body: s } = await login(env);
    await act(env, s.token, { type: "call_next", counterId: 4 });
    const r1 = await act(env, s.token, { type: "complete", counterId: 4, number: "C001", requestId: "retry-xyz-01" });
    const r2 = await act(env, s.token, { type: "complete", counterId: 4, number: "C001", requestId: "retry-xyz-01" });
    expect(r1.res.status).toBe(200);
    expect(r2.body.repeated).toBe(true);
  });
});

describe("[F1] leaving the queue", () => {
  it("[F1] only the holder of the token can cancel", async () => {
    const { env } = await makeEnv();
    const mine = await join(env, "A");
    const other = await call(env, `${B}/tickets/me/cancel`, {
      method: "POST",
      headers: { Authorization: `Bearer ${"x".repeat(43)}` },
    });
    expect(other.res.status).toBe(404);
    const ok = await call(env, `${B}/tickets/me/cancel`, {
      method: "POST",
      headers: { Authorization: `Bearer ${mine.body.token}` },
    });
    expect(ok.body.ticket.status).toBe("cancelled");
  });
});

describe("[S1] operator access control", () => {
  it("[S1] actions without a session are refused", async () => {
    const { env } = await makeEnv();
    const r = await call(env, `${B}/operator/actions`, { method: "POST", json: { type: "call_next", counterId: 1 } });
    expect(r.res.status).toBe(401);
  });
  it("[S1] a wrong PIN is refused and repeated attempts are rate limited", async () => {
    const { env } = await makeEnv();
    expect((await login(env, "000000")).res.status).toBe(401);
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await login(env, "000000")).res.status;
    expect(last).toBe(429);
    // a different network is not affected
    expect((await login(env, TEST_PIN, "198.51.100.9")).res.status).toBe(200);
  });
  it("[S1] sessions are signed, branch-scoped and expire after 4 hours", async () => {
    const { env } = await makeEnv();
    const s = await signSession(env, "dsc-demo", 1_000);
    expect(s).not.toBeNull();
    expect(await verifySession(env, s!.token, "dsc-demo", 2_000)).toBe(true);
    expect(await verifySession(env, s!.token, "other-branch", 2_000)).toBe(false);
    expect(await verifySession(env, s!.token, "dsc-demo", 1_000 + SESSION_TTL_MS + 1)).toBe(false);
    const [v, body, sig] = s!.token.split(".");
    const forged = `${v}.${body.slice(0, -2)}AA.${sig}`;
    expect(await verifySession(env, forged, "dsc-demo", 2_000)).toBe(false);
  });
});

describe("[S1] PIN storage", () => {
  it("[S1] verifies against a PBKDF2 hash, never a plaintext PIN", async () => {
    const env = { OPERATOR_PIN_HASHES: JSON.stringify({ "dsc-demo": await pinHash("135790") }) } as Env;
    expect(env.OPERATOR_PIN_HASHES).not.toContain("135790");
    expect(await verifyPin(env, "dsc-demo", "135790")).toBe(true);
    expect(await verifyPin(env, "dsc-demo", "135791")).toBe(false);
    expect(await verifyPin(env, "unknown", "135790")).toBe(false);
  });
  it("[S1] constant-time compare handles different lengths without early exit", () => {
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true);
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2]))).toBe(false);
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false);
  });
});

describe("[AC9] no personal data", () => {
  it("[AC9] extra identity fields are ignored and nothing identifying reaches storage", async () => {
    const { env, storages } = await makeEnv();
    const t = await call(env, `${B}/tickets`, {
      method: "POST",
      json: { serviceId: "A", name: "Siti Aminah", phone: "+60123456789" },
      headers: { "CF-Connecting-IP": "203.0.113.50", "User-Agent": "TestPhone/1.0" },
    });
    expect(t.res.status).toBe(200);
    const dump = JSON.stringify([...storages.values()].map((s) => [...s.data]));
    for (const needle of ["Siti", "+6012", "203.0.113.50", "TestPhone", t.body.token]) {
      expect(dump).not.toContain(needle);
    }
    expect(JSON.stringify(t.body)).not.toContain("Siti");
  });
});

describe("[S2] IP pseudonyms for rate limiting", () => {
  it("[S2] the HMAC pseudonym is stable within a day, rotates daily and hides the IP", async () => {
    const env = { RATE_LIMIT_SECRET: "s1" } as Env;
    const day1 = Date.UTC(2026, 11, 15, 2);
    const a = await anonymizeIp(env, "203.0.113.7", day1);
    expect(await anonymizeIp(env, "203.0.113.7", day1 + 3600_000)).toBe(a);
    expect(await anonymizeIp(env, "203.0.113.7", day1 + 86_400_000)).not.toBe(a);
    expect(await anonymizeIp({ RATE_LIMIT_SECRET: "s2" } as Env, "203.0.113.7", day1)).not.toBe(a);
    expect(a).not.toContain("203");
    expect(a).toHaveLength(22);
  });
  it("[S2] the limiter never writes to disk and its counters expire", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 11, 15, 2));
    const storage = new FakeStorage();
    const rl = new RateLimitDO(fakeCtx(storage), {} as never);
    for (let i = 0; i < 3; i++) await rl.hit("join:k", 2, 60_000);
    expect((await rl.hit("join:k", 2, 60_000)).ok).toBe(false);
    expect(storage.writes).toEqual([]);
    vi.setSystemTime(Date.UTC(2026, 11, 15, 2, 1, 1));
    expect(await rl.size()).toBe(0);
    expect((await rl.hit("join:k", 2, 60_000)).ok).toBe(true);
  });
  it("[S2] legacy per-IP data from the old limiter is purged on start-up", async () => {
    const storage = new FakeStorage();
    storage.data.set("k:login:1.2.3.4:ip:1.2.3.4", "[1]");
    new RateLimitDO(fakeCtx(storage), {} as never);
    await new Promise((r) => setTimeout(r, 0));
    expect(storage.data.size).toBe(0);
  });
});

describe("[AC9] retention", () => {
  it("[AC9] the first ticket schedules deletion at the next Malaysian midnight, and the alarm wipes storage", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 11, 15, 2)); // 10:00 MYT
    const { env, storages } = await makeEnv();
    await join(env, "A");
    const qs = storages.get("branch:dsc-demo")!;
    expect(qs.alarm).toBe(Date.UTC(2026, 11, 15, 16)); // 00:00 MYT on the 16th
    expect([...qs.data.keys()]).toEqual(["state"]);
    await (env.QUEUE_DO.get(env.QUEUE_DO.idFromName("branch:dsc-demo")) as any).alarm();
    // Only the aggregate counts survive: no tickets, token hashes or service samples.
    expect([...qs.data.keys()]).toEqual(["aggregates"]);
    const left = JSON.stringify([...qs.data.values()]);
    expect(left).not.toContain("tokenHash");
    expect(left).not.toContain("A001");
    expect(left).toContain('"issued":1');
    const { body } = await call(env, B);
    expect(body.snapshot.services[0].waiting).toEqual([]);
  });
});

describe("[S3] security headers and CORS", () => {
  it("[S3] every response carries CSP, nosniff, no-referrer and no-store", async () => {
    const { env } = await makeEnv();
    for (const path of ["/health", B, "/nope"]) {
      const { res } = await call(env, path);
      expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }
  });
  it("[S3] CORS allows exactly the configured origins and blocks writes from others", async () => {
    const { env } = await makeEnv();
    const ok = await call(env, B, { headers: { Origin: ORIGIN } });
    expect(ok.res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect(ok.res.headers.get("Access-Control-Allow-Credentials")).toBeNull();
    const evil = await call(env, B, { headers: { Origin: "https://evil.pages.dev" } });
    expect(evil.res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    const sub = await call(env, B, { headers: { Origin: "https://x.thequeueless.pages.dev.evil.com" } });
    expect(sub.res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    const post = await call(env, `${B}/tickets`, {
      method: "POST",
      json: { serviceId: "A" },
      headers: { Origin: "https://evil.example" },
    });
    expect(post.res.status).toBe(403);
  });
});

describe("[S4] input validation", () => {
  it("[S4] rejects unknown branches, services, malformed JSON, bad actions and big bodies", async () => {
    const { env } = await makeEnv();
    expect((await call(env, "/api/branches/nowhere")).res.status).toBe(404);
    expect(
      (await call(env, "/api/branches/nowhere/tickets", { method: "POST", json: { serviceId: "A" } })).res.status,
    ).toBe(404);
    expect((await join(env, "Z")).res.status).toBe(400);
    const bad = await call(env, `${B}/tickets`, {
      method: "POST",
      body: "{not json",
      headers: { "Content-Type": "application/json" },
    });
    expect(bad.res.status).toBe(400);
    const big = await call(env, `${B}/tickets`, { method: "POST", json: { serviceId: "A", pad: "x".repeat(5000) } });
    expect(big.res.status).toBe(413);
    const { body: s } = await login(env);
    expect((await act(env, s.token, { type: "call_next", counterId: 42 })).res.status).toBe(400);
    expect((await act(env, s.token, { type: "call_next", counterId: 1, requestId: "x" })).res.status).toBe(400);
    expect((await login(env, "12ab")).res.status).toBe(400);
  });
});

describe("[AC2][R2] live updates over SSE", () => {
  it("[AC2][R2] sends retry + an id'd snapshot on connect and a newer snapshot after a change", async () => {
    const { env } = await makeEnv();
    const ac = new AbortController();
    const res = await app.request(`${B}/stream`, { signal: ac.signal }, env);
    expect(res.headers.get("Content-Type")).toContain("text/event-stream");
    expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
    const reader = res.body!.getReader();
    const dec = new TextDecoder();
    const first = dec.decode((await reader.read()).value);
    expect(first).toContain("retry: 3000");
    expect(first).toMatch(/id: \d{4}-\d{2}-\d{2}:1\nevent: snapshot\ndata: /);
    await join(env, "A");
    const second = dec.decode((await reader.read()).value);
    expect(second).toMatch(/id: \d{4}-\d{2}-\d{2}:2\n/);
    expect(second).toContain('"waiting":["A001"]');
    ac.abort();
    await reader.cancel();
  });
});

describe("[F2] supervisor daily summary CSV", () => {
  it("[F2] returns aggregate counts only, behind operator sign-in", async () => {
    const { env } = await makeEnv();
    await join(env, "A");
    await join(env, "B", { channel: "kiosk" });
    expect((await call(env, `${B}/operator/summary.csv`)).res.status).toBe(401);
    const { body: s } = await login(env);
    const r = await call(env, `${B}/operator/summary.csv`, { headers: { Authorization: `Bearer ${s.token}` } });
    expect(r.res.headers.get("Content-Type")).toContain("text/csv");
    const lines = String(r.body.raw).trim().split("\n");
    expect(lines[0]).toBe(
      "day,issued,phone,kiosk,called,served,no_show,cancelled,avg_wait_sec,avg_service_sec,eta_checked,eta_within_10min",
    );
    expect(lines[1]).toMatch(/^\d{4}-\d{2}-\d{2},2,1,1,0,0,0,0,,,0,0$/);
  });
});

describe("[S2] join rate limit from the plan", () => {
  it("[S2] allows 5 joins per minute per network per service line, then 429", async () => {
    const { env } = await makeEnv();
    const ip = { "CF-Connecting-IP": "203.0.113.80" };
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) {
      codes.push(
        (await call(env, `${B}/tickets`, { method: "POST", json: { serviceId: "A" }, headers: ip })).res.status,
      );
    }
    expect(codes).toEqual([200, 200, 200, 200, 200, 429]);
    // another service line is counted separately
    expect(
      (await call(env, `${B}/tickets`, { method: "POST", json: { serviceId: "B" }, headers: ip })).res.status,
    ).toBe(200);
    expect(
      (await call(env, `${B}/tickets`, { method: "POST", json: { serviceId: "A", channel: "fax" } })).res.status,
    ).toBe(400);
  });
});
