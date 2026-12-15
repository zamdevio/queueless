/** How many recent service times feed the rolling average. */
export const ROLLING_WINDOW = 10;
/** Service times outside this range are treated as outliers (left open, staff break...). */
export const MIN_SAMPLE_SEC = 20;
export const MAX_SAMPLE_SEC = 45 * 60;
/** Below this many samples today the ETA uses the configured default and is labelled "estimate" (plan AC3). */
export const MIN_SAMPLES = 5;

export function rollingAverageSec(samples: readonly number[], fallbackSec: number): number {
  const recent = samples.slice(-ROLLING_WINDOW);
  if (recent.length < MIN_SAMPLES) return fallbackSec;
  return Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
}

export function addSample(samples: readonly number[], durationSec: number): number[] {
  if (!Number.isFinite(durationSec)) return [...samples];
  if (durationSec < MIN_SAMPLE_SEC || durationSec > MAX_SAMPLE_SEC) return [...samples];
  return [...samples, Math.round(durationSec)].slice(-ROLLING_WINDOW);
}

/**
 * Estimated wait for a citizen with `ahead` tickets in front of them in the same service line.
 * Plan AC3: tickets ahead x rolling average service time / open counters for that service.
 * Returns null when no counter for the service is open (no honest estimate possible).
 */
export function estimateWaitSec(ahead: number, avgServiceSec: number, openCounters: number): number | null {
  if (openCounters <= 0) return null;
  if (ahead <= 0) return 0;
  return Math.round((ahead * avgServiceSec) / openCounters);
}

/** Plan AC3: shown rounded up to the next 5 minutes. */
export function roundUpTo5Min(sec: number): number {
  return Math.max(5, Math.ceil(sec / 300) * 5);
}

export function formatEta(sec: number | null): string {
  if (sec === null) return "No counter open";
  if (sec <= 0) return "You're next";
  const min = roundUpTo5Min(sec);
  return min >= 60 ? `~${Math.floor(min / 60)} h ${min % 60} min` : `~${min} min`;
}
