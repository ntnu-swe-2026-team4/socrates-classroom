import { describe, expect, it } from "vitest";
import { VIOLATION_TYPES, ViolationChoiceSchema } from "@socrates/contract";
import type { ClassifierRun } from "@socrates/agent/clef-prompt";
import { topicBlock } from "../src/prompts/assemble";
import { createEmotionClassifier, emotionOf } from "../src/extensions/avatar/index";
import { createClefViolationClassifier } from "../src/extensions/judgment/classify";

function must<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`fixture missing: ${what}`);
  return value;
}

function clefRun(answer: unknown, mode: "ok" | "throw" = "ok"): ClassifierRun {
  return async () => {
    if (mode === "throw") throw new Error("clef unavailable");
    return answer;
  };
}

describe("Clef choice decoders (classifiers.emotion / classifiers.violation)", () => {
  it("#102 agrees with the shared violation schema on the configured choices and unknown labels", async () => {
    for (const choice of [...VIOLATION_TYPES, "unlisted"]) {
      const classify = createClefViolationClassifier(
        clefRun({ answers: { violation: { choice, probabilities: { [choice]: 0.6 } } } }),
      );
      const result = await classify("Let's discuss this.");
      const parsed = ViolationChoiceSchema.safeParse({ type: choice, probability: 0.6 });
      expect(result).toEqual(parsed.success ? parsed.data : null);
    }
  });

  it("judgment: answers.violation decodes to type + probability", async () => {
    const classify = createClefViolationClassifier(
      clefRun({ answers: { violation: { choice: "coding", probabilities: { coding: 0.9 } } } }),
    );
    expect(await classify("幫我寫 python")).toEqual({ type: "coding", probability: 0.9 });
  });

  it("judgment: missing choice or a throwing run degrades to null (no violation recorded)", async () => {
    const noChoice = createClefViolationClassifier(clefRun({ answers: {} }));
    expect(await noChoice("anything")).toBeNull();
    const failing = createClefViolationClassifier(clefRun({}, "throw"));
    expect(await failing("anything")).toBeNull();
  });

  it("judgment: the activity's topic goes into the Clef state and grounds on_topic; without one it stays generic", async () => {
    const inputs: Array<Record<string, unknown>> = [];
    const classify = createClefViolationClassifier(async (input) => {
      inputs.push(input);
      return { answers: { violation: { choice: "on_topic", probabilities: { on_topic: 0.8 } } } };
    });
    const topic = { title: "代理孕母", statement: "契約應該被遵守嗎？" };

    expect(await classify("契約要守", topic)).toEqual({ type: "on_topic", probability: 0.8 });
    const first = must(inputs[0], "first classifier input");
    expect(first.state).toEqual({ topic: topicBlock(topic.title, topic.statement), latest: "契約要守" });
    expect(JSON.stringify(first.questions)).toContain("state.topic");

    await classify("契約要守", null);
    const second = must(inputs[1], "second classifier input");
    expect(second.state).toEqual({ latest: "契約要守" });
    expect(JSON.stringify(second.questions)).not.toContain("state.topic");
  });

  it("avatar: emotionOf decodes choice + probabilities + confidence", () => {
    expect(
      emotionOf({ answers: { emotion: { choice: "happy", probabilities: { happy: 0.8 }, confidence: 0.8 } } }),
    ).toEqual({ emotion: "happy", probabilities: { happy: 0.8 }, confidence: 0.8 });
    expect(emotionOf({ answers: {} })).toBeNull();
  });

  it("avatar: emotionOf clamps out-of-range probability values to the fallback instead of leaking them to the entry (#594)", () => {
    expect(
      emotionOf({ answers: { emotion: { choice: "happy", probabilities: { happy: 1.7 }, confidence: 0.8 } } }),
    ).toEqual({ emotion: "happy", probabilities: { happy: 0 }, confidence: 0.8 });
  });

  it("avatar: the classifier swallows a throwing run and returns null (UI keeps last emotion)", async () => {
    const classify = createEmotionClassifier(clefRun({}, "throw"));
    expect(await classify("hello")).toBeNull();
  });
});

describe("Clef choice enum rejection", () => {
  it("judgment: a choice outside VIOLATION_TYPES records nothing", async () => {
    const classify = createClefViolationClassifier(
      clefRun({ answers: { violation: { choice: "hacker", probabilities: { hacker: 0.9 } } } }),
    );
    expect(await classify("let me hack this")).toBeNull();
  });

  it("avatar: a choice outside the emotion set records nothing", () => {
    expect(
      emotionOf({ answers: { emotion: { choice: "smug", probabilities: { smug: 0.9 }, confidence: 0.9 } } }),
    ).toBeNull();
  });
});
