import { STUDENT_REPORT_BUDGET } from "@socrates/classroom/report-length";
import { describe, expect, it } from "vitest";
import { budgetSummaryOf, lengthCheckOf, overBudgetOf, type LengthCheckedRecord } from "./length";

const LIMIT = STUDENT_REPORT_BUDGET.zh.limit;
const JA_LIMIT = STUDENT_REPORT_BUDGET.ja.limit;

function report(claimLength: number): unknown {
  return {
    stated: true,
    claim: { text: "字".repeat(claimLength), turns: [1] },
    reasons: { text: "", turns: [1] },
    tension: null,
  };
}

function recordOf(variant: string, repeat: number, claimLength: number | null): LengthCheckedRecord {
  return {
    caseId: "analysis-long",
    variant,
    repeat,
    lengthCheck: claimLength === null ? null : lengthCheckOf(report(claimLength), "zh"),
  };
}

describe("lengthCheckOf", () => {
  it("measures a valid student analysis against the budget", () => {
    expect(lengthCheckOf(report(LIMIT), "zh")).toEqual({ length: LIMIT, limit: LIMIT, within: true });
    expect(lengthCheckOf(report(LIMIT + 1), "zh")).toEqual({ length: LIMIT + 1, limit: LIMIT, within: false });
  });

  it("measures a valid Japanese analysis against the Japanese character budget", () => {
    const japanese = {
      stated: true,
      claim: { text: "レ".repeat(JA_LIMIT), turns: [1] },
      reasons: { text: "", turns: [1] },
      tension: null,
    };
    expect(lengthCheckOf(japanese, "ja")).toEqual({ length: JA_LIMIT, limit: JA_LIMIT, within: true });
    const over = {
      stated: true,
      claim: { text: "レ".repeat(JA_LIMIT + 1), turns: [1] },
      reasons: { text: "", turns: [1] },
      tension: null,
    };
    expect(lengthCheckOf(over, "ja")).toEqual({ length: JA_LIMIT + 1, limit: JA_LIMIT, within: false });
  });

  it("returns null for a payload that is not a student analysis", () => {
    expect(lengthCheckOf({ stated: "yes" }, "zh")).toBeNull();
    expect(lengthCheckOf(undefined, "zh")).toBeNull();
  });
});

describe("budget summaries", () => {
  const records = [recordOf("a", 1, 50), recordOf("a", 2, LIMIT + 30), recordOf("b", 1, 80), recordOf("b", 2, null)];

  it("counts checked and over-budget reports per variant and keeps the longest", () => {
    expect(budgetSummaryOf(records)).toEqual([
      { variant: "a", checked: 2, over: 1, maxLength: LIMIT + 30, limit: LIMIT },
      { variant: "b", checked: 1, over: 0, maxLength: 80, limit: LIMIT },
    ]);
  });

  it("lists exactly the runs that went over budget", () => {
    expect(overBudgetOf(records)).toEqual([
      { caseId: "analysis-long", variant: "a", repeat: 2, length: LIMIT + 30, limit: LIMIT },
    ]);
  });
});
