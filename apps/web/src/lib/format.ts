import { roundUpTo5Min } from "@queueless/core";
import type { I18n } from "../i18n";

/** ETA text per plan AC3: rounded up to 5 minutes, labelled "estimate" while using the default. */
export function etaText(t: I18n["t"], sec: number | null, estimate: boolean): string {
  if (sec === null) return t("eta.noCounterOpen");
  if (sec <= 0) return t("eta.youreNext");
  const min = roundUpTo5Min(sec);
  const base = min >= 60 ? t("eta.hours", { h: Math.floor(min / 60), min: min % 60 }) : t("eta.minutes", { min });
  return estimate ? t("eta.estimate", { eta: base }) : base;
}
