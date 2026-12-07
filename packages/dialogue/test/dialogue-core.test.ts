import { createRegistry } from "@earendil-works/pi-durable";
import { describe, expect, it } from "vitest";
import { DIALOGUE_COMPACTION, dialogueHarnessSettings } from "../src/dialogue-core";

describe("dialogueHarnessSettings", () => {
  it("compacts only on a context overflow, never in the background (#680)", () => {
    const settings = dialogueHarnessSettings(createRegistry(), "btw");
    expect(settings.compaction).toEqual(DIALOGUE_COMPACTION);
    expect(settings.compaction?.backgroundTokens).toBe(0);
  });

  it("excludes the named extension from the default selection", () => {
    const registry = createRegistry();
    const settings = dialogueHarnessSettings(registry, "btw");
    expect(settings.extensions).toEqual([]);
  });

  it("keeps the run policy the dialogue harness relies on", () => {
    const settings = dialogueHarnessSettings(createRegistry(), "btw");
    expect(settings.retry).toEqual({ enabled: true, maxRetries: 5, baseDelayMs: 1000 });
    expect(settings.afterFailedRun).toBe("continue");
  });
});
