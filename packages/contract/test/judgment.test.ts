import { describe, expect, it } from "vitest";
import { JUDGMENT_KINDS, JudgmentQuestionSchema, JudgmentResponseSchema, JudgmentTaskSchema } from "../src/judgment";

const choice = {
  type: "choice" as const,
  instructions: "Classify the student's latest message.",
  criteria: { off_topic: "Off-topic work", on_topic: "On-topic dialogue" },
};

describe("judgment question/task schemas", () => {
  it("accepts the choice and score question types and the violation choice task", () => {
    expect(JudgmentQuestionSchema.parse(choice)).toEqual(choice);
    expect(
      JudgmentQuestionSchema.parse({ type: "score", instructions: "Rate the argument.", scale: { min: 0, max: 1 } }),
    ).toMatchObject({ type: "score" });
    expect(
      JudgmentTaskSchema.parse({ state: { latest: "幫我寫 python" }, questions: { violation: choice } }),
    ).toMatchObject({ questions: { violation: choice } });
  });

  it("rejects malformed or empty task definitions", () => {
    expect(JudgmentTaskSchema.safeParse({ state: { latest: "x" }, questions: {} }).success).toBe(false);
    expect(
      JudgmentTaskSchema.safeParse({ state: { latest: "x" }, questions: { violation: { type: "choice" } } }).success,
    ).toBe(false);
    expect(
      JudgmentQuestionSchema.safeParse({ type: "choice", instructions: "x", criteria: {}, extra: true }).success,
    ).toBe(false);
  });

  it("encodes structured choice and score responses, and pins the classifier kinds", () => {
    expect(typeof JUDGMENT_KINDS[0]).toBe("string");
    expect(
      JudgmentResponseSchema.parse({
        answers: {
          violation: { choice: "off_topic", probability: 0.9, probabilities: { off_topic: 0.9 }, confidence: 0.8 },
        },
      }),
    ).toMatchObject({ answers: { violation: { choice: "off_topic" } } });
    expect(
      JudgmentResponseSchema.safeParse({
        answers: {
          violation: { choice: "off_topic", probability: 1.4, probabilities: {}, confidence: 0.8 },
        },
      }).success,
    ).toBe(false);
  });
});
