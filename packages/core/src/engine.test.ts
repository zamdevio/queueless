import { describe, expect, it } from "vitest";
import { DEMO_BRANCH as cfg } from "./branches";
import { dayKey, nextMidnight } from "./day";
import {
  aggregate,
  aggregatesToCsv,
  applyAction,
  cancelTicket,
  createState,
  joinQueue,
  QueueError,
  rollover,
  toSnapshot,
} from "./engine";
import { describeTicket } from "./status";
import type { QueueState } from "./types";

// 2026-12-15 09:00 in Kuala Lumpur (UTC+8)
const T0 = Date.UTC(2026, 11, 15, 1, 0, 0);
const MIN = 60_000;

function fresh() {
  return createState(cfg, T0);
}

/** Call, then recall twice, so a no-show is allowed (plan AC6). */
function callAndRecallTwice(s: QueueState, counterId: number) {
  applyAction(s, cfg, { type: "call_next", counterId }, undefined, T0);
  applyAction(s, cfg, { type: "recall", counterId }, undefined, T0 + MIN);
  applyAction(s, cfg, { type: "recall", counterId }, undefined, T0 + 2 * MIN);
}

describe("[AC1] join gives a service-prefixed ticket", () => {
  it("[AC1] issues A001 for the first licence ticket and B001 for the first payment", () => {
    const s = fresh();
    expect(joinQueue(s, cfg, "A", "h1", T0).number).toBe("A001");
    expect(joinQueue(s, cfg, "B", "h2", T0).number).toBe("B001");
    expect(joinQueue(s, cfg, "A", "h3", T0).number).toBe("A002");
  });
  it("[AC1] rejects an unknown service", () => {
    expect(() => joinQueue(fresh(), cfg, "Z", "h", T0)).toThrow(QueueError);
  });
  it("[AC1] refuses to join a full service line", () => {
    const s = fresh();
    for (let i = 0; i < cfg.maxWaitingPerService; i++) joinQueue(s, cfg, "C", `h${i}`, T0);
    expect(() => joinQueue(s, cfg, "C", "extra", T0)).toThrow(/full/);
  });
  it("[AC1] numbering starts again at A001 the next local day", () => {
    let s = fresh();
    joinQueue(s, cfg, "A", "h1", T0);
    joinQueue(s, cfg, "A", "h2", T0);
    s = rollover(s, cfg, T0 + 24 * 60 * MIN);
    expect(joinQueue(s, cfg, "A", "h3", T0 + 24 * 60 * MIN).number).toBe("A001");
  });
});

describe("[AC2] live position and now serving", () => {
  it("[AC2] reports position and people ahead from the public snapshot", () => {
    const s = fresh();
    for (let i = 0; i < 6; i++) joinQueue(s, cfg, "A", `h${i}`, T0);
    const v = describeTicket(toSnapshot(s, cfg, T0), "A006", "A");
    expect(v).toMatchObject({ state: "waiting", position: 6, ahead: 5 });
  });
  it("[AC2] position drops by one when a counter for the service calls next", () => {
    const s = fresh();
    for (let i = 0; i < 6; i++) joinQueue(s, cfg, "A", `h${i}`, T0);
    applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0);
    const v = describeTicket(toSnapshot(s, cfg, T0), "A006", "A");
    expect(v).toMatchObject({ state: "waiting", ahead: 4, nowServing: "A001" });
  });
});

describe("[AC3] ETA", () => {
  it("[AC3] ETA = tickets ahead x default service time / open counters, labelled estimate below 5 samples", () => {
    const s = fresh();
    for (let i = 0; i < 5; i++) joinQueue(s, cfg, "B", `h${i}`, T0);
    const v = describeTicket(toSnapshot(s, cfg, T0), "B005", "B");
    // B is handled by counters 2 and 3, default 180 s: 4 ahead x 180 / 2
    expect(v).toMatchObject({ state: "waiting", openCounters: 2, etaSec: 360, estimate: true });
  });
  it("[AC3] uses the rolling average once 5 service times are recorded today", () => {
    const s = fresh();
    for (let i = 0; i < 8; i++) joinQueue(s, cfg, "C", `h${i}`, T0);
    for (let i = 1; i <= 5; i++) {
      applyAction(s, cfg, { type: "call_next", counterId: 4 }, undefined, T0);
      applyAction(s, cfg, { type: "complete", counterId: 4, number: `C00${i}` }, undefined, T0 + 2 * MIN);
    }
    const snap = toSnapshot(s, cfg, T0 + 2 * MIN);
    expect(snap.services.find((x) => x.id === "C")?.avgServiceSec).toBe(120);
    const v = describeTicket(snap, "C008", "C");
    // 2 ahead (C006, C007) x 120 s / 2 open counters (3 and 4)
    expect(v).toMatchObject({ state: "waiting", etaSec: 120, estimate: false });
  });
  it("[AC3] gives no ETA when no counter for the service is open", () => {
    const s = fresh();
    joinQueue(s, cfg, "C", "h1", T0);
    joinQueue(s, cfg, "C", "h2", T0);
    applyAction(s, cfg, { type: "set_open", counterId: 3, open: false }, undefined, T0);
    applyAction(s, cfg, { type: "set_open", counterId: 4, open: false }, undefined, T0);
    const v = describeTicket(toSnapshot(s, cfg, T0), "C002", "C");
    expect(v.state === "waiting" && v.etaSec).toBeNull();
  });
});

describe("[AC4] near-turn alert (CR-01)", () => {
  it("[AC4] flags near turn when 3 or fewer tickets are ahead", () => {
    const s = fresh();
    for (let i = 0; i < 5; i++) joinQueue(s, cfg, "A", `h${i}`, T0);
    const snap = toSnapshot(s, cfg, T0);
    expect(describeTicket(snap, "A005", "A")).toMatchObject({ ahead: 4, nearTurn: false });
    expect(describeTicket(snap, "A004", "A")).toMatchObject({ ahead: 3, nearTurn: true });
  });
});

describe("[AC5] called to a counter", () => {
  it("[AC5] call next takes the oldest waiting ticket among the counter's services", () => {
    const s = fresh();
    joinQueue(s, cfg, "B", "h1", T0); // B001 seq 1
    joinQueue(s, cfg, "A", "h2", T0); // A001 seq 2
    expect(applyAction(s, cfg, { type: "call_next", counterId: 2 }, undefined, T0).ticket?.number).toBe("B001");
    expect(applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0).ticket?.number).toBe("A001");
  });
  it("[AC5] the citizen sees which counter to go to and the board lists it", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "h1", T0);
    joinQueue(s, cfg, "C", "h2", T0);
    applyAction(s, cfg, { type: "call_next", counterId: 2 }, undefined, T0);
    applyAction(s, cfg, { type: "call_next", counterId: 4 }, undefined, T0);
    const snap = toSnapshot(s, cfg, T0);
    expect(describeTicket(snap, "A001", "A")).toMatchObject({
      state: "called",
      counterId: 2,
      counterName: "Counter 2",
    });
    expect(snap.counters.map((c) => c.current?.number ?? null)).toEqual([null, "A001", null, "C001"]);
    expect(snap.lastCalls.map((c) => `${c.number}->${c.counterId}`)).toEqual(["C001->4", "A001->2"]);
  });
  it("[AC5] returns no ticket when nobody is waiting, and a closed counter cannot call", () => {
    const s = fresh();
    expect(applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0).ticket).toBeNull();
    applyAction(s, cfg, { type: "set_open", counterId: 1, open: false }, undefined, T0);
    expect(() => applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0)).toThrow(/Open the counter/);
  });
  it("[AC5] the board keeps only the last 5 calls", () => {
    const s = fresh();
    for (let i = 0; i < 7; i++) joinQueue(s, cfg, "A", `h${i}`, T0);
    for (let i = 1; i <= 7; i++) {
      applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0);
      applyAction(s, cfg, { type: "complete", counterId: 1, number: `A00${i}` }, undefined, T0 + MIN);
    }
    expect(toSnapshot(s, cfg, T0).lastCalls.map((c) => c.number)).toEqual(["A007", "A006", "A005", "A004", "A003"]);
  });
});

describe("[AC6] recall and no-show", () => {
  it("[AC6] recall re-announces the current ticket without changing the order", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "h1", T0);
    joinQueue(s, cfg, "A", "h2", T0);
    applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0);
    expect(applyAction(s, cfg, { type: "recall", counterId: 1 }, undefined, T0 + MIN).ticket?.number).toBe("A001");
    const snap = toSnapshot(s, cfg, T0);
    expect(snap.counters[0].current?.recalls).toBe(1);
    expect(snap.services[0].waiting).toEqual(["A002"]);
    expect(snap.lastCalls[0]).toMatchObject({ number: "A001", counterId: 1 });
    expect(snap.lastCalls.filter((c) => c.number === "A001")).toHaveLength(1);
  });
  it("[AC6] no-show is only allowed after 2 recalls", () => {
    const s = fresh();
    joinQueue(s, cfg, "B", "h1", T0);
    applyAction(s, cfg, { type: "call_next", counterId: 3 }, undefined, T0);
    applyAction(s, cfg, { type: "recall", counterId: 3 }, undefined, T0);
    expect(() => applyAction(s, cfg, { type: "no_show", counterId: 3, number: "B001" }, undefined, T0)).toThrow(
      /Recall B001 at least 2 times/,
    );
  });
  it("[AC6] after 2 recalls the ticket leaves the queue as a no-show and frees the counter", () => {
    const s = fresh();
    joinQueue(s, cfg, "B", "h1", T0);
    joinQueue(s, cfg, "B", "h2", T0);
    callAndRecallTwice(s, 3);
    applyAction(s, cfg, { type: "no_show", counterId: 3, number: "B001" }, undefined, T0 + 3 * MIN);
    const snap = toSnapshot(s, cfg, T0);
    expect(describeTicket(snap, "B001", "B").state).toBe("no_show");
    expect(snap.counters[2].current).toBeNull();
    expect(snap.services[1].waiting).toEqual(["B002"]);
    expect(s.samples.B).toEqual([]); // no-shows do not pollute the service-time average
  });
  it("[AC6] a requeued no-show goes back ahead of later arrivals", () => {
    const s = fresh();
    joinQueue(s, cfg, "B", "h1", T0);
    joinQueue(s, cfg, "B", "h2", T0);
    callAndRecallTwice(s, 3);
    applyAction(s, cfg, { type: "no_show", counterId: 3, number: "B001" }, undefined, T0);
    applyAction(s, cfg, { type: "requeue", number: "B001" }, undefined, T0 + MIN);
    expect(toSnapshot(s, cfg, T0).services[1].waiting).toEqual(["B001", "B002"]);
  });
  it("[AC6] skip sends the called ticket to the back of its line", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "h1", T0);
    joinQueue(s, cfg, "A", "h2", T0);
    applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0);
    applyAction(s, cfg, { type: "skip", counterId: 1, number: "A001" }, undefined, T0);
    const snap = toSnapshot(s, cfg, T0);
    expect(snap.services[0].waiting).toEqual(["A002", "A001"]);
    expect(snap.counters[0].current).toBeNull();
  });
});

describe("[AC7] served", () => {
  it("[AC7] marks served, frees the counter and records the service time", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "h1", T0);
    applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0);
    const r = applyAction(s, cfg, { type: "complete", counterId: 1, number: "A001" }, undefined, T0 + 5 * MIN);
    expect(r.ticket?.status).toBe("served");
    expect(s.counters["1"].currentSeq).toBeNull();
    expect(s.samples.A).toEqual([300]);
    expect(describeTicket(toSnapshot(s, cfg, T0), "A001", "A").state).toBe("served");
  });
  it("[AC7] completing twice is a harmless no-op", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "h1", T0);
    applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0);
    applyAction(s, cfg, { type: "complete", counterId: 1, number: "A001" }, undefined, T0 + MIN);
    const again = applyAction(s, cfg, { type: "complete", counterId: 1, number: "A001" }, undefined, T0 + MIN);
    expect(again.repeated).toBe(true);
    expect(s.samples.A).toHaveLength(1);
  });
  it("[AC7] cannot complete a ticket that is not at this counter", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "h1", T0);
    applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0);
    expect(() => applyAction(s, cfg, { type: "complete", counterId: 2, number: "A001" }, undefined, T0)).toThrow(
      /not the ticket/,
    );
  });
});

describe("[R1] idempotent operator actions", () => {
  it("[R1] a double tap with the same requestId calls only one citizen", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "h1", T0);
    joinQueue(s, cfg, "A", "h2", T0);
    const a = applyAction(s, cfg, { type: "call_next", counterId: 1 }, "req-12345678", T0);
    const b = applyAction(s, cfg, { type: "call_next", counterId: 1 }, "req-12345678", T0 + 50);
    expect(a.ticket?.number).toBe("A001");
    expect(b.ticket?.number).toBe("A001");
    expect(b.repeated).toBe(true);
    expect(toSnapshot(s, cfg, T0).services[0].waiting).toEqual(["A002"]);
  });
  it("[R1] a second call next while the counter is busy returns the current ticket, not the next one", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "h1", T0);
    joinQueue(s, cfg, "A", "h2", T0);
    applyAction(s, cfg, { type: "call_next", counterId: 1 }, "tap-one-aaaa", T0);
    const second = applyAction(s, cfg, { type: "call_next", counterId: 1 }, "tap-two-bbbb", T0 + 100);
    expect(second.ticket?.number).toBe("A001");
    expect(second.repeated).toBe(true);
    expect(s.tickets.find((t) => t.number === "A002")?.status).toBe("waiting");
  });
});

describe("[F1] leaving the queue", () => {
  it("[F1] cancels by token hash and rejects an unknown token", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "mine", T0);
    expect(() => cancelTicket(s, "someone-else", T0)).toThrow(/not found/);
    expect(cancelTicket(s, "mine", T0).status).toBe("cancelled");
    expect(toSnapshot(s, cfg, T0).services[0].waiting).toEqual([]);
  });
  it("[F1] a ticket that was already called cannot be cancelled", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "mine", T0);
    applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0);
    expect(() => cancelTicket(s, "mine", T0)).toThrow(/already been called/);
  });
});

describe("[AC9] privacy and expiry", () => {
  it("[AC9] stored tickets hold only number, service, times, ETA, channel and a token hash", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "hash-only", T0);
    expect(Object.keys(s.tickets[0]).sort()).toEqual(
      ["channel", "etaAtJoinSec", "joinedAt", "number", "recalls", "seq", "serviceId", "status", "tokenHash"].sort(),
    );
  });
  it("[AC9] the public snapshot never contains token hashes", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "secret-hash-value", T0);
    expect(JSON.stringify(toSnapshot(s, cfg, T0))).not.toContain("secret-hash-value");
  });
  it("[AC9] wipes every ticket when the Malaysian day changes", () => {
    let s = fresh();
    joinQueue(s, cfg, "A", "h1", T0);
    const before = s.version;
    s = rollover(s, cfg, Date.UTC(2026, 11, 15, 15, 59)); // 23:59 MYT
    expect(s.tickets).toHaveLength(1);
    s = rollover(s, cfg, Date.UTC(2026, 11, 15, 16, 0)); // 00:00 MYT next day
    expect(s.tickets).toHaveLength(0);
    expect(s.samples.A).toEqual([]);
    expect(s.version).toBeGreaterThan(before);
  });
  it("[AC9] computes the next local midnight for the expiry alarm", () => {
    expect(dayKey(T0, 480)).toBe("2026-12-15");
    expect(nextMidnight(T0, 480)).toBe(Date.UTC(2026, 11, 15, 16, 0));
  });
  it("[AC9] the daily aggregate keeps counts only", () => {
    const s = fresh();
    joinQueue(s, cfg, "A", "tok-a", T0);
    joinQueue(s, cfg, "A", "tok-b", T0, "kiosk");
    applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0 + 10 * MIN);
    applyAction(s, cfg, { type: "complete", counterId: 1, number: "A001" }, undefined, T0 + 14 * MIN);
    const a = aggregate(s, cfg);
    expect(a).toMatchObject({ issued: 2, byChannel: { phone: 1, kiosk: 1 }, called: 1, served: 1, avgWaitSec: 600 });
    expect(a.avgServiceSec).toBe(240);
    const dump = JSON.stringify(a);
    expect(dump).not.toContain("tok-");
    expect(dump).not.toContain("A001");
    expect(aggregatesToCsv([a]).split("\n")[1]).toBe("2026-12-15,2,1,1,1,1,0,0,600,240,1,1");
  });
});

describe("[F2] ETA accuracy for outcome O3", () => {
  it("[F2] stores the rounded ETA shown at join and counts calls within 10 minutes of it", () => {
    const s = fresh();
    for (const tok of ["t0", "t1", "t2", "t3"]) joinQueue(s, cfg, "A", tok, T0);
    // Counters 1 and 2 serve A with a 6 min default: A004 has 3 ahead -> 3 x 6 / 2 = 9 min -> shown as 10 min.
    expect(s.tickets.map((t) => t.etaAtJoinSec)).toEqual([0, 300, 600, 600]);
    applyAction(s, cfg, { type: "call_next", counterId: 1 }, undefined, T0 + 5 * MIN); // A001: 5 min after its ETA
    applyAction(s, cfg, { type: "call_next", counterId: 2 }, undefined, T0 + 30 * MIN); // A002: 25 min after its ETA
    const a = aggregate(s, cfg);
    expect(a).toMatchObject({ etaChecked: 2, etaWithin10Min: 1 });
  });
});

describe("[F3] paper fallback", () => {
  it("[F3] the supervisor can switch the hall to paper tickets and back", () => {
    const s = fresh();
    applyAction(s, cfg, { type: "set_fallback", on: true }, undefined, T0);
    expect(toSnapshot(s, cfg, T0).fallback).toBe(true);
    expect(applyAction(s, cfg, { type: "set_fallback", on: true }, undefined, T0).repeated).toBe(true);
    applyAction(s, cfg, { type: "set_fallback", on: false }, undefined, T0);
    expect(toSnapshot(s, cfg, T0).fallback).toBe(false);
  });
  it("[F3] new joins are refused while the hall is on paper", () => {
    const s = fresh();
    applyAction(s, cfg, { type: "set_fallback", on: true }, undefined, T0);
    expect(() => joinQueue(s, cfg, "A", "h", T0)).toThrow(/paused/);
  });
});
