import { useMemo, useSyncExternalStore } from "react";
import type { BackgroundTask } from "@socrates/contract";

export type BackgroundTaskBadgeState = "unseen" | "running" | null;

const EVENT_NAME = "socrates:background-tasks-seen";
const STORAGE_PREFIX = "socrates:bg-tasks-seen:";

function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

function isTerminalTask(task: BackgroundTask): boolean {
  return task.status === "ready" || task.status === "failed";
}

function taskKey(task: BackgroundTask): string {
  return `${task.kind}:${task.id}:${task.updatedAt}`;
}

function parseKeys(raw: string): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed: unknown = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : []);
  } catch {
    return new Set();
  }
}

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(STORAGE_PREFIX)) onChange();
  };
  window.addEventListener(EVENT_NAME, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT_NAME, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function snapshotOf(userId: string | undefined): string {
  if (!userId || typeof localStorage === "undefined") return "";
  return localStorage.getItem(storageKey(userId)) ?? "";
}

export function useSeenTaskKeys(userId: string | undefined): ReadonlySet<string> {
  const raw = useSyncExternalStore(
    subscribe,
    () => snapshotOf(userId),
    () => "",
  );
  return useMemo(() => parseKeys(raw), [raw]);
}

export function markBackgroundTasksSeen(userId: string, tasks: readonly BackgroundTask[]): void {
  if (typeof localStorage === "undefined" || typeof window === "undefined") return;
  const keys = [...new Set(tasks.filter(isTerminalTask).map(taskKey))].sort((a, b) => a.localeCompare(b));
  const next = JSON.stringify(keys);
  if (localStorage.getItem(storageKey(userId)) === next) return;
  localStorage.setItem(storageKey(userId), next);
  window.dispatchEvent(new Event(EVENT_NAME));
}

export function backgroundTaskBadge(
  tasks: readonly BackgroundTask[],
  seen: ReadonlySet<string>,
): BackgroundTaskBadgeState {
  if (tasks.some((task) => isTerminalTask(task) && !seen.has(taskKey(task)))) return "unseen";
  if (tasks.some((task) => task.status === "pending" || task.status === "running")) return "running";
  return null;
}
