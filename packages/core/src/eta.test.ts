import { describe, expect, it } from "vitest";
import { addSample, estimateWaitSec, formatEta, MIN_SAMPLES, ROLLING_WINDOW, rollingAverageSec } from "./eta";

describe("[AC3] rolling average ETA", () => {
  it("[AC3] uses the service default until 5 samples exist", () => {
    expect(rollingAverageSec([], 240)).toBe(240);
    expect(rollingAverageSec([60, 60, 60, 60], 240)).toBe(240);
    expect(MIN_SAMPLES).toBe(5);
    expect(rollingAverageSec([60, 60, 60, 60, 60], 240)).toBe(60);
  });
  it("[AC3] averages only the last 10 samples and drops outliers", () => {
    let s: number[] = [];
    for (let i = 0; i < 15; i++) s = addSample(s, 100 + i);
    expect(s).toHaveLength(ROLLING_WINDOW);
    expect(rollingAverageSec(s, 0)).toBe(110); // 105..114
    expect(addSample(s, 5)).toEqual(s); // too short: counter left open by mistake
    expect(addSample(s, 4 * 3600)).toEqual(s); // too long: staff break
  });
  it("[AC3] divides by open counters and rounds up to the next 5 minutes", () => {
    expect(estimateWaitSec(0, 300, 1)).toBe(0);
    expect(estimateWaitSec(4, 300, 2)).toBe(600);
    expect(estimateWaitSec(3, 300, 0)).toBeNull();
    expect(formatEta(0)).toBe("You're next");
    expect(formatEta(61)).toBe("~5 min");
    expect(formatEta(600)).toBe("~10 min");
    expect(formatEta(601)).toBe("~15 min");
    expect(formatEta(null)).toBe("No counter open");
  });
});
