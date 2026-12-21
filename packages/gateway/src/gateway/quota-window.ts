import type { QuotaWindowKind } from "@socrates/contract";
import { QUOTA_WINDOW_KINDS } from "@socrates/contract";

export const DEFAULT_QUOTA_WINDOW: QuotaWindowKind = "monthly";

export interface QuotaWindow {
  kind: QuotaWindowKind;
  start: string;
  label: string;
}

export function isQuotaWindowKind(value: unknown): value is QuotaWindowKind {
  return typeof value === "string" && QUOTA_WINDOW_KINDS.some((kind) => kind === value);
}

export function quotaWindowKindOf(value: unknown): QuotaWindowKind {
  return isQuotaWindowKind(value) ? value : DEFAULT_QUOTA_WINDOW;
}

const pad2 = (value: number): string => String(value).padStart(2, "0");

export function isoWeekOf(now: Date): { year: number; week: number; start: Date } {
  const utc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const day = new Date(utc).getUTCDay();
  const monday = new Date(utc - ((day + 6) % 7) * 86_400_000);
  const thursday = new Date(monday.getTime() + 3 * 86_400_000);
  const year = thursday.getUTCFullYear();
  const weekStart = Date.UTC(year, 0, 1);
  const week = Math.floor((thursday.getTime() - weekStart) / (7 * 86_400_000)) + 1;
  return { year, week, start: monday };
}

export function quotaWindowOf(kind: QuotaWindowKind, now: Date = new Date()): QuotaWindow {
  if (kind === "monthly") {
    const label = `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}`;
    return { kind, start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(), label };
  }
  if (kind === "weekly") {
    const { year, week, start } = isoWeekOf(now);
    return { kind, start: start.toISOString(), label: `${year}-W${pad2(week)}` };
  }
  const start = new Date(now.getTime() - 7 * 86_400_000);
  const bucket = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return { kind, start: start.toISOString(), label: `rolling7d:${bucket.toISOString().slice(0, 10)}` };
}
