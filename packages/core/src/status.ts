import { estimateWaitSec, MIN_SAMPLES } from "./eta";

/** Plan AC4 (CR-01): near-turn alert when this many tickets or fewer are ahead. */
export const NEAR_TURN_AHEAD = 3;

import type { BoardSnapshot } from "./types";

export type CitizenView =
  | {
      state: "waiting";
      position: number;
      ahead: number;
      etaSec: number | null;
      openCounters: number;
      nowServing: string | null;
      /** True while the ETA still uses the configured default (fewer than 5 samples today). */
      estimate: boolean;
      nearTurn: boolean;
    }
  | { state: "called"; counterId: number; counterName: string; recalls: number }
  | { state: "served" | "no_show" | "cancelled" }
  | { state: "unknown" };

/** Latest number called for a service at any counter, or null. */
export function nowServingFor(snapshot: BoardSnapshot, serviceId: string): string | null {
  let best: { number: string; calledAt: number } | null = null;
  for (const c of snapshot.counters) {
    if (c.current?.serviceId !== serviceId) continue;
    if (!best || c.current.calledAt > best.calledAt) best = c.current;
  }
  return best?.number ?? null;
}

export function openCountersFor(snapshot: BoardSnapshot, serviceId: string): number {
  return snapshot.counters.filter((c) => c.open && c.services.includes(serviceId)).length;
}

/**
 * Works out a citizen's live status from the public board snapshot alone. Everyone receives
 * the same snapshot, so the server never learns which ticket a phone is watching.
 */
export function describeTicket(snapshot: BoardSnapshot, number: string, serviceId: string): CitizenView {
  const atCounter = snapshot.counters.find((c) => c.current?.number === number);
  if (atCounter?.current) {
    return {
      state: "called",
      counterId: atCounter.id,
      counterName: atCounter.name,
      recalls: atCounter.current.recalls,
    };
  }
  const service = snapshot.services.find((s) => s.id === serviceId);
  const idx = service ? service.waiting.indexOf(number) : -1;
  if (service && idx >= 0) {
    const openCounters = openCountersFor(snapshot, serviceId);
    return {
      state: "waiting",
      position: idx + 1,
      ahead: idx,
      etaSec: estimateWaitSec(idx, service.avgServiceSec, openCounters),
      openCounters,
      nowServing: nowServingFor(snapshot, serviceId),
      estimate: service.samples < MIN_SAMPLES,
      nearTurn: idx <= NEAR_TURN_AHEAD,
    };
  }
  const outcome = snapshot.recent.find((r) => r.number === number);
  if (outcome) return { state: outcome.outcome };
  return { state: "unknown" };
}
