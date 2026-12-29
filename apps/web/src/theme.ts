import { useSyncExternalStore } from "react";
import { ButtonColorSchema, DEFAULT_BUTTON_COLOR, type ButtonColor } from "@socrates/contract";
import { inkOn } from "@/lib/buttonColor";
import { pushPreference } from "@/lib/preferences";
import { bootstrapButtonColor, bootstrapTheme } from "@/lib/bootstrapPreferences";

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

let current: Theme = bootstrapTheme() ?? explicitTheme() ?? systemTheme();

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

const COLOR_KEY = "button-color";
const colorListeners = new Set<() => void>();

export function explicitButtonColor(): ButtonColor | undefined {
  try {
    const parsed = ButtonColorSchema.safeParse(localStorage.getItem(COLOR_KEY));
    if (parsed.success) return parsed.data;
  } catch {}
  return undefined;
}

let currentColor: ButtonColor | undefined = bootstrapButtonColor() ?? explicitButtonColor();

function applyColor() {
  const root = document.documentElement.style;
  if (currentColor === undefined) {
    root.removeProperty("--color-ht-accent");
    root.removeProperty("--color-ht-on-accent");
  } else {
    root.setProperty("--color-ht-accent", currentColor);
    root.setProperty("--color-ht-on-accent", inkOn(currentColor));
  }
  for (const notify of colorListeners) notify();
}

applyColor();

export function setButtonColor(color: ButtonColor) {
  currentColor = color;
  try {
    localStorage.setItem(COLOR_KEY, color);
  } catch {}
  applyColor();
  pushPreference({ buttonColor: color });
}

export function resetButtonColor() {
  try {
    localStorage.removeItem(COLOR_KEY);
  } catch {}
  currentColor = undefined;
  applyColor();
}

function subscribeButtonColor(notify: () => void) {
  colorListeners.add(notify);
  return () => colorListeners.delete(notify);
}

export function buttonColorSnapshot(): ButtonColor {
  return currentColor ?? DEFAULT_BUTTON_COLOR;
}

export function useButtonColor(): ButtonColor {
  return useSyncExternalStore(subscribeButtonColor, buttonColorSnapshot);
}
