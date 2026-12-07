import { useSyncExternalStore } from "react";
import { pushPreference } from "@/lib/preferences";

export type Theme = "light" | "dark";

const KEY = "theme";
const listeners = new Set<() => void>();

export function explicitTheme(): Theme | undefined {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return undefined;
}

function systemTheme(): Theme {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function bootstrapTheme(): Theme | undefined {
  const bootstrap = window.__PREFS__;
  return bootstrap?.preferences?.theme;
}

let current: Theme = explicitTheme() ?? bootstrapTheme() ?? systemTheme();

function apply() {
  document.documentElement.dataset.theme = current;
}

apply();

if (typeof matchMedia === "function") {
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => {
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {}
    current = event.matches ? "dark" : "light";
    apply();
    for (const notify of listeners) notify();
  });
}

export function setTheme(theme: Theme) {
  current = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {}
  apply();
  for (const notify of listeners) notify();
  pushPreference({ theme });
}

export function followSystemTheme() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  current = systemTheme();
  apply();
  for (const notify of listeners) notify();
}

export function toggleTheme() {
  setTheme(current === "dark" ? "light" : "dark");
}

export function subscribeTheme(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function themeSnapshot(): Theme {
  return current;
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, themeSnapshot);
}
