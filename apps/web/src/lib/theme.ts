import { useSyncExternalStore } from "react";

/** Light, dark, or follow the device. A device preference only: never sent to the server. */
export type ThemePref = "light" | "dark" | "system";

const KEY = "ql.theme";
const listeners = new Set<() => void>();
const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");

function readPref(): ThemePref {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {}
  return "system";
}

function apply(pref: ThemePref) {
  const dark = pref === "dark" || (pref === "system" && darkQuery().matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.themePref = pref;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#13212f" : "#ffffff");
}

let current: ThemePref = readPref();

function emit() {
  for (const l of listeners) l();
}

export function setTheme(pref: ThemePref) {
  current = pref;
  try {
    localStorage.setItem(KEY, pref);
  } catch {}
  apply(pref);
  emit();
}

if (typeof window !== "undefined") {
  apply(current);
  darkQuery().addEventListener("change", () => {
    if (current === "system") apply("system");
  });
  // Keep other open tabs in step.
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    current = readPref();
    apply(current);
    emit();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme(): ThemePref {
  return useSyncExternalStore(subscribe, () => current);
}
