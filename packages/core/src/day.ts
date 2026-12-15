const DAY_MS = 86_400_000;

/** Calendar day (YYYY-MM-DD) at a fixed UTC offset. Malaysia has no DST, so a fixed offset is exact. */
export function dayKey(now: number, utcOffsetMinutes: number): string {
  return new Date(now + utcOffsetMinutes * 60_000).toISOString().slice(0, 10);
}

/** Epoch ms of the next local midnight, when all queue data for the day is deleted. */
export function nextMidnight(now: number, utcOffsetMinutes: number): number {
  const offset = utcOffsetMinutes * 60_000;
  const local = now + offset;
  return Math.floor(local / DAY_MS) * DAY_MS + DAY_MS - offset;
}
