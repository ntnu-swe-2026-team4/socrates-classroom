import type { TranscriptContext } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";
import { REPORT_CASES, SOCRATES_CASES, type EvalCase } from "./cases";
import { judgeContextOf } from "./judge";

function judgeTextOf(context: TranscriptContext): string {
  return context.messages
    .flatMap((message) =>
      typeof message.content === "string"
        ? [message.content]
        : message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])),
    )
    .join("\n");
}

function caseOf<K extends EvalCase["kind"]>(kind: K): Extract<EvalCase, { kind: K }> {
  const found = REPORT_CASES.find((testCase): testCase is Extract<EvalCase, { kind: K }> => testCase.kind === kind);
  if (!found) throw new Error(`missing ${kind} case`);
  return found;
}

describe("judgeContextOf", () => {
  it.each(REPORT_CASES.filter((item) => item.kind === "student-analysis"))(
    "includes the transcript and rubric for $caseId",
    (testCase) => {
      const text = judgeTextOf(judgeContextOf(testCase, "student response"));
      expect(text).toContain(testCase.transcript);
      expect(text).toContain(testCase.rubric);
      expect(text).toContain("student response");
    },
  );

  it("gives the judge the debate topic for every report case, so topic details are not judged as fabricated", () => {
    for (const testCase of REPORT_CASES) {
      if (testCase.kind === "dialogue") continue;
      const text = judgeTextOf(judgeContextOf(testCase, "report response"));
      expect(text).toContain(`題目：${testCase.activity.title}：${testCase.activity.statement}`);
    }
  });

  it("includes the source transcript for an indicators case", () => {
    const testCase = caseOf("indicators");
    const text = judgeTextOf(judgeContextOf(testCase, "indicator response"));
    expect(text).toContain(testCase.transcript);
  });

  it("includes every participant conversation for a class axes case", () => {
    const testCase = caseOf("class-axes");
    const text = judgeTextOf(judgeContextOf(testCase, "class response"));
    for (const conversation of testCase.conversations) {
      expect(text).toContain(conversation.id);
      expect(text).toContain(conversation.transcript);
    }
  });

  it("includes the student utterances for a dialogue case", () => {
    const testCase = SOCRATES_CASES.find((candidate) => candidate.kind === "dialogue");
    if (!testCase) throw new Error("missing dialogue case");
    const text = judgeTextOf(judgeContextOf(testCase, "dialogue response"));
    for (const utterance of testCase.utterances) {
      expect(text).toContain(utterance);
    }
  });
});
