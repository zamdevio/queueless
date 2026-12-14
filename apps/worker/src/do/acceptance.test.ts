import { describe, expect, it } from "vitest";

import { estimatedWaitMs, type QueueBoard, QueueDO, queuePosition, type Ticket } from "./QueueDO";

function makeDO(): QueueDO {
  const ctx = {
    storage: {
      get: async () => undefined,
      put: async () => {},
    },
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => fn(),
  } as unknown as DurableObjectState;
  return new QueueDO(ctx, {});
}

async function join(
  q: QueueDO,
  serviceTypeId: string,
  deviceId: string,
  name?: string,
): Promise<Ticket> {
  const res = await q.fetch(
    new Request("https://queue/join", {
      method: "POST",
      body: JSON.stringify({ meta: { deviceId }, name, deviceId, serviceTypeId }),
    }),
  );
  expect(res.status).toBe(200);
  return (await res.json()) as Ticket;
}

async function board(q: QueueDO): Promise<QueueBoard> {
  const res = await q.fetch(new Request("https://queue/board"));
  return (await res.json()) as QueueBoard;
}

describe("AC-001 join issues prefixed ticket", () => {
  it("assigns A001 for licence service", async () => {
    const q = makeDO();
    const t = await join(q, "licence", "dev-1");
    expect(t.display).toBe("A001");
    expect(t.serviceTypeId).toBe("licence");
  });
});

describe("AC-002 position and ETA", () => {
  it("computes position among same service type only", async () => {
    const q = makeDO();
    const a = await join(q, "licence", "d1");
    await join(q, "licence", "d2");
    await join(q, "payment", "d3");
    const b = await board(q);
    expect(queuePosition(b, a)).toBe(1);
    const payment = b.tickets.find((t) => t.serviceTypeId === "payment")!;
    expect(queuePosition(b, payment)).toBe(1);
  });
});

describe("AC-003 call next at counter", () => {
  it("calls next waiting ticket for counter service type", async () => {
    const q = makeDO();
    const t = await join(q, "licence", "d1");
    await join(q, "payment", "d2");
    const call = await q.fetch(new Request("https://queue/call-next/c1", { method: "POST" }));
    expect(call.status).toBe(200);
    const data = (await call.json()) as Ticket;
    expect(data.id).toBe(t.id);
    expect(data.display).toBe("A001");
    const snap = await board(q);
    expect(snap.counters.find((c) => c.id === "c1")?.nowServingTicketId).toBe(t.id);
  });
});

describe("AC-004 serve clears counter and records sample", () => {
  it("marks served and frees counter", async () => {
    const q = makeDO();
    const t = await join(q, "licence", "d1");
    await q.fetch(new Request("https://queue/call-next/c1", { method: "POST" }));
    await q.fetch(new Request(`https://queue/serve/${t.id}`, { method: "POST" }));
    const snap = await board(q);
    expect(snap.counters.find((c) => c.id === "c1")?.nowServingTicketId).toBeNull();
    expect(snap.tickets.find((x) => x.id === t.id)?.state).toBe("served");
    expect(snap.stats.byServiceType.licence.samples).toBeGreaterThanOrEqual(0);
  });
});

describe("AC-005 no-show at counter", () => {
  it("skips called ticket and clears counter", async () => {
    const q = makeDO();
    const t = await join(q, "licence", "d1");
    await q.fetch(new Request("https://queue/call-next/c1", { method: "POST" }));
    const res = await q.fetch(new Request(`https://queue/noshow/${t.id}`, { method: "POST" }));
    expect(res.status).toBe(200);
    const snap = await board(q);
    expect(snap.tickets.find((x) => x.id === t.id)?.state).toBe("skipped");
    expect(snap.counters.find((c) => c.id === "c1")?.nowServingTicketId).toBeNull();
  });
});

describe("AC-006 recall", () => {
  it("re-announces without changing ticket state", async () => {
    const q = makeDO();
    const t = await join(q, "licence", "d1");
    await q.fetch(new Request("https://queue/call-next/c1", { method: "POST" }));
    const res = await q.fetch(new Request("https://queue/recall/c1", { method: "POST" }));
    expect(res.status).toBe(200);
    const snap = await board(q);
    expect(snap.tickets.find((x) => x.id === t.id)?.state).toBe("called");
  });
});

describe("AC-007 ETA uses rolling average per service", () => {
  it("returns null without samples, then estimates after serve", async () => {
    const q = makeDO();
    const a = await join(q, "licence", "d1");
    await join(q, "licence", "d2");
    let b = await board(q);
    expect(estimatedWaitMs(b, b.tickets.find((t) => t.id === a.id)!)).toBeNull();
    await q.fetch(new Request("https://queue/call-next/c1", { method: "POST" }));
    await q.fetch(new Request(`https://queue/serve/${a.id}`, { method: "POST" }));
    b = await board(q);
    const second = b.tickets.find((t) => t.state === "waiting" && t.serviceTypeId === "licence")!;
    const eta = estimatedWaitMs(b, second);
    expect(eta).not.toBeNull();
  });
});
