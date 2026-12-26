import { createRegistry } from "@earendil-works/pi-durable";
import type { LlmOneShot } from "@socrates/gateway/endpoint/contract";
import { describe, expect, it, vi } from "vitest";
import {
  classifierFor,
  DIALOGUE_COMPACTION,
  dialogueHarnessSettings,
  socratesExtensionFor,
} from "../src/dialogue-core";
import { createEmotionClassifier } from "../src/extensions/avatar/index";
import { createClefViolationClassifier } from "../src/extensions/judgment/classify";

describe("socratesExtensionFor (#717)", () => {
  const langOf = async () => "zh" as const;
  const topicOf = async () => null;

  it("keeps an explicit rollback to the legacy socrates extension", () => {
    expect(socratesExtensionFor("legacy", langOf, topicOf).name).toBe("socrates");
  });

  it("defaults to a fresh posture declaration for each reply", () => {
    expect(socratesExtensionFor(undefined, langOf, topicOf).name).toBe("socrates-mode");
  });

  it("selects the mode extension when promptMode is modes", () => {
    const extension = socratesExtensionFor("modes", langOf, topicOf);
    expect(extension.name).toBe("socrates-mode");
    expect(extension.tools?.map((tool) => tool.name)).toEqual(["set_mode"]);
    expect(extension.sections?.map((section) => section.key)).toEqual(["preamble", "socrates-mode-menu", "topic"]);
  });
});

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

describe("classifier failure logging (#469)", () => {
  it.each(["emotion", "violation"] as const)("%s logs a binding failure and degrades to null", async (key) => {
    const privateMessage = "private test content";
    const studentMessage = "test student message";
    const run = vi.fn().mockRejectedValue(new TypeError(privateMessage));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const oneShot: LlmOneShot = {
      run,
      models: {
        voice: {
          stt: "test-stt",
          tts: "test-tts",
        },
        classifiers: {
          emotion: "test-emotion-model",
          violation: "test-violation-model",
        },
      },
    };

    try {
      const classifyRun = classifierFor(oneShot, key);
      if (!classifyRun) throw new Error("Expected classifier runner");

      const classify =
        key === "emotion" ? createEmotionClassifier(classifyRun) : createClefViolationClassifier(classifyRun);

      const result = await classify(studentMessage);

      expect(result).toBeNull();

      expect(run).toHaveBeenCalledTimes(1);
      expect(run).toHaveBeenCalledWith(oneShot.models.classifiers[key], expect.any(Object));

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith("[classifier] binding failed", {
        classifier: key,
        model: oneShot.models.classifiers[key],
        errorName: "TypeError",
      });

      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).not.toContain(privateMessage);
      expect(logged).not.toContain(studentMessage);
    } finally {
      warn.mockRestore();
    }
  });
});
