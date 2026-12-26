import { describe, expect, it } from "vitest";
import type { StudentAnalysis } from "@socrates/contract";
import STUDENT_REPORT_RAW from "../src/prompts/student-report.md?raw";
import { STUDENT_REPORT_BUDGET, studentReportLengthOf, studentReportWithinBudget } from "../src/report-length";

function stated(claim: string, reasons: string, tension: string | null): StudentAnalysis {
  return {
    stated: true,
    claim: { text: claim, turns: [1] },
    reasons: { text: reasons, turns: [1] },
    tension: tension === null ? null : { text: tension, turns: [1] },
  };
}

function wordsOf(count: number): string {
  return Array.from({ length: count }, () => "w").join(" ");
}

describe("student report length budget (#924)", () => {
  it("counts every visible Chinese character across claim, reasons and tension, ignoring whitespace", () => {
    expect(studentReportLengthOf(stated("會拉桿。", "救五個人 比較多。", "沒說家人怎麼辦"), "zh")).toBe(4 + 8 + 7);
  });

  it("counts a missing tension as zero", () => {
    expect(studentReportLengthOf(stated("會拉。", "人多。", null), "zh")).toBe(6);
  });

  it("counts an unstated report by what the student did", () => {
    const unstated: StudentAnalysis = { stated: false, doing: { text: "一直問 AI 答案", turns: [1, 2] } };
    expect(studentReportLengthOf(unstated, "zh")).toBe(7);
  });

  it("counts English and Spanish by words, not characters", () => {
    const report = stated("They would pull the lever.", "Five lives outweigh one.", null);
    expect(studentReportLengthOf(report, "en")).toBe(9);
    expect(studentReportLengthOf(stated("Tiraría la palanca.", "Cinco vidas valen más.", null), "es")).toBe(7);
  });

  it("passes a report at the limit and fails one a single unit over", () => {
    const limit = STUDENT_REPORT_BUDGET.zh.limit;
    expect(studentReportWithinBudget(stated("字".repeat(limit), "", null), "zh")).toBe(true);
    expect(studentReportWithinBudget(stated("字".repeat(limit + 1), "", null), "zh")).toBe(false);
    const words = STUDENT_REPORT_BUDGET.en.limit;
    expect(studentReportWithinBudget(stated(wordsOf(words), "", null), "en")).toBe(true);
    expect(studentReportWithinBudget(stated(wordsOf(words + 1), "", null), "en")).toBe(false);
  });

  it("the prompt states the same limits the check enforces", () => {
    expect(STUDENT_REPORT_RAW).toContain(`${STUDENT_REPORT_BUDGET.zh.limit} characters when writing Chinese`);
    expect(STUDENT_REPORT_RAW).toContain(`${STUDENT_REPORT_BUDGET.en.limit} words when writing English`);
    expect(STUDENT_REPORT_RAW).toContain(`${STUDENT_REPORT_BUDGET.es.limit} words when writing Spanish`);
  });
});
