import type { PreferencesPatch } from "@socrates/contract";
import { useCallback, useSyncExternalStore } from "react";

export const PREFERENCE_WRITE_DELAY_MS = 500;

type SendPreferences = (patch: PreferencesPatch) => Promise<unknown>;

let account: { userId: string; send: SendPreferences } | null = null;
let adoptedFor: string | null = null;
let pending: PreferencesPatch = {};
let timer: ReturnType<typeof setTimeout> | undefined;
let applying = 0;
let writes: Promise<void> = Promise.resolve();

export function pushPreference(patch: PreferencesPatch): void {
  if (applying > 0 || account === null) return;
  pending = { ...pending, ...patch };
  clearTimeout(timer);
  timer = setTimeout(() => void flushPreferences(), PREFERENCE_WRITE_DELAY_MS);
}

export function flushPreferences(): Promise<void> {
  clearTimeout(timer);
  timer = undefined;
  const target = account;
  const patch = pending;
  pending = {};
  if (target === null || Object.keys(patch).length === 0) return writes;
  writes = writes
    .then(() => target.send(patch))
    .then(
      () => undefined,
      () => undefined,
    );
  return writes;
}

export function withoutPreferenceWrites(apply: () => void): void {
  applying += 1;
  try {
    apply();
  } finally {
    applying -= 1;
  }
}

export function claimPreferenceAdoption(userId: string): boolean {
  if (adoptedFor === userId) return false;
  adoptedFor = userId;
  return true;
}

export function connectPreferences(userId: string, send: SendPreferences): void {
  if (account?.userId !== userId) {
    clearTimeout(timer);
    timer = undefined;
    pending = {};
  }
  account = { userId, send };
}

export function disconnectPreferences(): Promise<void> {
  const done = flushPreferences();
  account = null;
  adoptedFor = null;
  return done;
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushPreferences();
  });
}

const fallbackStore = new Map<string, string | null>();
const settingListeners = new Map<string, Set<() => void>>();

export function readLocalSetting(key: string): string | null {
  if (fallbackStore.has(key)) return fallbackStore.get(key) ?? null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocalSetting(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    fallbackStore.delete(key);
  } catch {
    fallbackStore.set(key, value);
  }
  for (const notify of settingListeners.get(key) ?? []) notify();
}

function subscribeSetting(key: string, notify: () => void): () => void {
  const listeners = settingListeners.get(key) ?? new Set<() => void>();
  settingListeners.set(key, listeners);
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function useLocalSetting(key: string): string | null {
  const subscribe = useCallback((notify: () => void) => subscribeSetting(key, notify), [key]);
  return useSyncExternalStore(
    subscribe,
    () => readLocalSetting(key),
    () => null,
  );
}

export const PREFERENCE_FLAG_KEYS = {
  uxSound: "socrates:ux-sound",
  chatSidebarOpen: "chat_sidebar_open",
  companionPanelOpen: "socrates_panel_open",
} as const;
export type PreferenceFlag = keyof typeof PREFERENCE_FLAG_KEYS;

export const PREFERENCE_NUMBER_KEYS = {
  uxSoundVolume: "socrates:ux-sound-volume",
} as const;
export type PreferenceNumber = keyof typeof PREFERENCE_NUMBER_KEYS;

export function readPreferenceFlag(name: PreferenceFlag): boolean | undefined {
  const raw = readLocalSetting(PREFERENCE_FLAG_KEYS[name]);
  return raw === "1" ? true : raw === "0" ? false : undefined;
}

export function writePreferenceFlag(name: PreferenceFlag, value: boolean | null): void {
  writeLocalSetting(PREFERENCE_FLAG_KEYS[name], value === null ? null : value ? "1" : "0");
  if (value === null) return;
  const patch: PreferencesPatch = {};
  patch[name] = value;
  pushPreference(patch);
}

export function usePreferenceFlag(name: PreferenceFlag, fallback: boolean): [boolean, (next: boolean) => void] {
  const raw = useLocalSetting(PREFERENCE_FLAG_KEYS[name]);
  const value = raw === "1" ? true : raw === "0" ? false : fallback;
  const update = useCallback((next: boolean) => writePreferenceFlag(name, next), [name]);
  return [value, update];
}

function parsePreferenceNumber(raw: string | null): number | undefined {
  if (raw === null) return undefined;
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : undefined;
}

export function readPreferenceNumber(name: PreferenceNumber): number | undefined {
  return parsePreferenceNumber(readLocalSetting(PREFERENCE_NUMBER_KEYS[name]));
}

export function writePreferenceNumber(name: PreferenceNumber, value: number | null): void {
  writeLocalSetting(PREFERENCE_NUMBER_KEYS[name], value === null ? null : String(value));
  if (value === null) return;
  const patch: PreferencesPatch = {};
  patch[name] = value;
  pushPreference(patch);
}

export function usePreferenceNumber(name: PreferenceNumber, fallback: number): [number, (next: number) => void] {
  const raw = useLocalSetting(PREFERENCE_NUMBER_KEYS[name]);
  const value = parsePreferenceNumber(raw) ?? fallback;
  const update = useCallback((next: number) => writePreferenceNumber(name, next), [name]);
  return [value, update];
}

export const COMPANION_PANEL_Y_KEY = "socrates_window_y";

export function parsePanelY(raw: string | null): number | undefined {
  const value = Number.parseFloat(raw ?? "");
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : undefined;
}

export function writeCompanionPanelY(value: number | null): void {
  writeLocalSetting(COMPANION_PANEL_Y_KEY, value === null ? null : String(value));
  if (value !== null) pushPreference({ companionPanelY: value });
}
