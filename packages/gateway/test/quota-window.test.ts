import { describe, expect, it } from "vitest";
import { QUOTA_WINDOW_KINDS } from "@socrates/contract";
import { isoWeekOf, isQuotaWindowKind, quotaWindowKindOf, quotaWindowOf } from "../src/gateway/quota-window";

describe("quotaWindowOf", () => {
  it("monthly window starts at the first UTC instant of the month and labels YYYY-MM", () => {
    const window = quotaWindowOf("monthly", new Date("2026-11-18T10:30:00.000Z"));
    expect(window).toEqual({ kind: "monthly", start: "2026-11-01T00:00:00.000Z", label: "2026-11" });
    expect(quotaWindowOf("monthly", new Date("2026-01-01T00:00:00.000Z")).label).toBe("2026-01");
    expect(quotaWindowOf("monthly", new Date("2026-12-31T23:59:59.999Z")).start).toBe("2026-12-01T00:00:00.000Z");
  });

  it("weekly window starts Monday 00:00 UTC and labels ISO year-week", () => {
    const window = quotaWindowOf("weekly", new Date("2026-11-18T10:30:00.000Z"));
    expect(window.start).toBe(new Date(Date.UTC(2026, 10, 16)).toISOString());
    expect(window.label).toMatch(/^2026-W\d{2}$/);
    const sunday = quotaWindowOf("weekly", new Date("2026-11-22T23:59:59.999Z"));
    expect(sunday.start).toBe(window.start);
    const nextMonday = quotaWindowOf("weekly", new Date("2026-11-23T00:00:00.000Z"));
    expect(nextMonday.start).toBe(new Date(Date.UTC(2026, 10, 23)).toISOString());
    expect(nextMonday.label).not.toBe(window.label);
  });

  it("isoWeekOf pins the ISO-8601 week-numbering Thursday rule", () => {
    expect(isoWeekOf(new Date("2026-01-01T12:00:00Z")).week).toBe(1);
    expect(isoWeekOf(new Date("2027-01-01T12:00:00Z")).week).toBe(53);
    expect(isoWeekOf(new Date("2026-11-18T12:00:00Z"))).toMatchObject({ year: 2026, week: 47 });
  });

  it("rolling7d window starts exactly 7 days back and buckets the alert label per UTC day", () => {
    const window = quotaWindowOf("rolling7d", new Date("2026-11-18T10:30:00.000Z"));
    expect(window.start).toBe("2026-11-11T10:30:00.000Z");
    expect(window.label).toBe("rolling7d:2026-11-18");
    const laterSameDay = quotaWindowOf("rolling7d", new Date("2026-11-18T23:59:59.999Z"));
    expect(laterSameDay.label).toBe(window.label);
    expect(laterSameDay.start).toBe("2026-11-11T23:59:59.999Z");
    const nextDay = quotaWindowOf("rolling7d", new Date("2026-11-19T00:00:00.001Z"));
    expect(nextDay.label).toBe("rolling7d:2026-11-19");
  });

  it("labels stay comparable for alert claims: distinct kinds never share a label", () => {
    const now = new Date("2026-11-18T10:30:00.000Z");
    const labels = QUOTA_WINDOW_KINDS.map((kind) => quotaWindowOf(kind, now).label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("isQuotaWindowKind narrows only known kinds", () => {
    for (const kind of ["monthly", "weekly", "rolling7d"]) expect(isQuotaWindowKind(kind)).toBe(true);
    expect(isQuotaWindowKind("daily")).toBe(false);
    expect(isQuotaWindowKind(null)).toBe(false);
    expect(isQuotaWindowKind(42)).toBe(false);
  });

  it("quotaWindowKindOf falls back to monthly for unknown stored values", () => {
    for (const kind of QUOTA_WINDOW_KINDS) expect(quotaWindowKindOf(kind)).toBe(kind);
    expect(quotaWindowKindOf("daily")).toBe("monthly");
    expect(quotaWindowKindOf(null)).toBe("monthly");
    expect(quotaWindowKindOf(42)).toBe("monthly");
  });
});
