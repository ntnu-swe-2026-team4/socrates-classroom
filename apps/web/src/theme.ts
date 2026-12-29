import { useSyncExternalStore } from "react";
import { ButtonToneSchema, DEFAULT_BUTTON_TONE, type ButtonTone } from "@socrates/contract";
import { pushPreference } from "@/lib/preferences";
import { bootstrapButtonTone, bootstrapTheme } from "@/lib/bootstrapPreferences";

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

const TONE_KEY = "button-tone";
const toneListeners = new Set<() => void>();

export function explicitButtonTone(): ButtonTone | undefined {
  try {
    const parsed = ButtonToneSchema.safeParse(localStorage.getItem(TONE_KEY));
    if (parsed.success) return parsed.data;
  } catch {}
  return undefined;
}

let currentTone: ButtonTone = bootstrapButtonTone() ?? explicitButtonTone() ?? DEFAULT_BUTTON_TONE;

function applyTone() {
  document.documentElement.dataset.tone = currentTone;
  for (const notify of toneListeners) notify();
}

applyTone();

export function setButtonTone(tone: ButtonTone) {
  currentTone = tone;
  try {
    localStorage.setItem(TONE_KEY, tone);
  } catch {}
  applyTone();
  pushPreference({ buttonTone: tone });
}

export function resetButtonTone() {
  try {
    localStorage.removeItem(TONE_KEY);
  } catch {}
  currentTone = DEFAULT_BUTTON_TONE;
  applyTone();
}

function subscribeButtonTone(notify: () => void) {
  toneListeners.add(notify);
  return () => toneListeners.delete(notify);
}

export function buttonToneSnapshot(): ButtonTone {
  return currentTone;
}

export function useButtonTone(): ButtonTone {
  return useSyncExternalStore(subscribeButtonTone, buttonToneSnapshot);
}
