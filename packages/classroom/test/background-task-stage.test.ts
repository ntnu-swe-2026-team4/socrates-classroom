import { describe, expect, it } from "vitest";
import { reportTaskStageOf } from "../src/services/background-tasks";

describe("background task stage projection", () => {
  it("reports pending, failed and terminal report states with explicit stages", () => {
    expect(reportTaskStageOf("pending", null)).toBe("queued");
    expect(reportTaskStageOf("failed", null)).toBe("failed");
    expect(reportTaskStageOf("ready", null)).toBe("completed");
    expect(reportTaskStageOf("partial", null)).toBe("completed");
  });

  it("projects the persisted running stage and falls back to preparing", () => {
    expect(reportTaskStageOf("generating", "preparing")).toBe("preparing");
    expect(reportTaskStageOf("generating", "analyzing")).toBe("analyzing");
    expect(reportTaskStageOf("generating", "synthesizing")).toBe("synthesizing");
    expect(reportTaskStageOf("generating", null)).toBe("preparing");
    expect(reportTaskStageOf("generating", "bogus")).toBe("preparing");
  });
});
