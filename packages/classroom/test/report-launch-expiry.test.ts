import { describe, expect, it } from "vitest";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { reportLaunchExpired } from "../src/report-store";

describe("report launch expiry (#737)", () => {
  const origin = "2026-01-01T00:00:00.000Z";
  const atOffset = (offset: number) => new Date(Date.parse(origin) + offset).toISOString();
  const { runTimeoutMs } = gatewayConfig.report;

  it("waits for the entire run budget after finish if the reservation was interrupted", () => {
    expect(reportLaunchExpired(null, null, atOffset(runTimeoutMs))).toBe(false);
    expect(reportLaunchExpired(origin, null, atOffset(runTimeoutMs - 1))).toBe(false);
    expect(reportLaunchExpired(origin, null, atOffset(runTimeoutMs))).toBe(true);
  });

  it("measures a retry from its own reservation even when the activity finished long ago", () => {
    expect(reportLaunchExpired(origin, atOffset(1), atOffset(runTimeoutMs))).toBe(false);
    expect(reportLaunchExpired(origin, atOffset(1), atOffset(runTimeoutMs + 1))).toBe(true);
    expect(reportLaunchExpired(atOffset(1), origin, atOffset(runTimeoutMs))).toBe(false);
  });

  it("keeps an unfinished or unverifiable reservation intact", () => {
    expect(reportLaunchExpired(null, origin, atOffset(runTimeoutMs))).toBe(false);
    expect(reportLaunchExpired(origin, "unknown", atOffset(runTimeoutMs))).toBe(false);
    expect(reportLaunchExpired("unknown", origin, atOffset(runTimeoutMs))).toBe(false);
  });
});
