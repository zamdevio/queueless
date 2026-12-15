import { formatEta } from "@queueless/core";
import type { useLang } from "./i18n";

/** ETA text per plan AC3: rounded up to 5 minutes, labelled "estimate" while using the default. */
export function etaText(t: ReturnType<typeof useLang>["t"], sec: number | null, estimate: boolean): string {
  if (sec === null) return t("noCounterOpen");
  if (sec <= 0) return t("youreNext");
  const base = formatEta(sec);
  return estimate ? `${base} (${t("estimate")})` : base;
}
