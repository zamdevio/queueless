import { describe, expect, it } from "vitest";

import { QueueDO } from "./QueueDO";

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
  deviceId: string,
  name?: string,
): Promise<{ id: string; display: string }> {
  const res = await q.fetch(
    new Request("https://queue/join", {
      method: "POST",
      body: JSON.stringify({
        meta: { deviceId },
        name,
        deviceId,
        serviceTypeId: "licence",
      }),
    }),
  );
  expect(res.status).toBe(200);
  return (await res.json()) as { id: string; display: string };
}

interface TestBoard {
  counters: { id: string; nowServingTicketId: string | null }[];
  waitingCount: number;
  stats: {
    samples: number;
    avgServiceMs: number | null;
    byServiceType: Record<string, { samples: number }>;
  };
  tickets: { id: string; state: string; display: string }[];
  settings: { maxWaiting: number; showNamesOnBoard: boolean };
}

async function board(q: QueueDO): Promise<TestBoard> {
  const res = await q.fetch(new Request("https://queue/board"));
  return (await res.json()) as TestBoard;
}

describe("QueueDO serve (operator mark-served)", () => {
  it("clears counter nowServing and keeps waiting tickets", async () => {
    const q = makeDO();
    const a = await join(q, "dev-a", "Amina");
    await join(q, "dev-b");

    await q.fetch(new Request("https://queue/call-next/c1", { method: "POST" }));

    const serve = await q.fetch(new Request(`https://queue/serve/${a.id}`, { method: "POST" }));
    expect(serve.status).toBe(200);

    const b = await board(q);
    expect(b.counters.find((c) => c.id === "c1")?.nowServingTicketId).toBeNull();
    expect(b.tickets.find((t) => t.id === a.id)?.state).toBe("served");
    expect(b.waitingCount).toBe(1);
  });

  it("records a service sample when the called ticket is marked served", async () => {
    const q = makeDO();
    const a = await join(q, "dev-a");
    await q.fetch(new Request("https://queue/call-next/c1", { method: "POST" }));
    await q.fetch(new Request(`https://queue/serve/${a.id}`, { method: "POST" }));

    const b = await board(q);
    expect(b.stats.byServiceType.licence?.samples ?? b.stats.samples).toBeGreaterThanOrEqual(1);
  });
});

describe("QueueDO settings showNamesOnBoard", () => {
  it("defaults to false (numbers-only public board)", async () => {
    const q = makeDO();
    const b = await board(q);
    expect(b.settings.showNamesOnBoard).toBe(false);
  });

  it("toggles showNamesOnBoard via settings route", async () => {
    const q = makeDO();
    const on = await q.fetch(
      new Request("https://queue/settings", {
        method: "POST",
        body: JSON.stringify({ maxWaiting: 50, showNamesOnBoard: true }),
      }),
    );
    expect(on.status).toBe(200);
    expect(
      ((await on.json()) as { settings: TestBoard["settings"] }).settings.showNamesOnBoard,
    ).toBe(true);
  });
});
