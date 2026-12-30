import type { Lang, StudentAnalysis } from "@socrates/contract";

export type LengthUnit = "characters" | "words";

export interface LengthBudget {
  readonly limit: number;
  readonly unit: LengthUnit;
}

export const STUDENT_REPORT_BUDGET: Record<Lang, LengthBudget> = {
  zh: { limit: 200, unit: "characters" },
  en: { limit: 120, unit: "words" },
  es: { limit: 120, unit: "words" },
  ja: { limit: 220, unit: "characters" },
  de: { limit: 120, unit: "words" },
  fr: { limit: 120, unit: "words" },
  pt: { limit: 120, unit: "words" },
  ko: { limit: 120, unit: "words" },
  th: { limit: 450, unit: "characters" },
};

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function lengthIn(text: string, unit: LengthUnit): number {
  if (unit === "words") return text.split(/\s+/u).filter((word) => word !== "").length;
  let count = 0;
  for (const { segment } of graphemes.segment(text)) {
    if (!/^\s+$/u.test(segment)) count += 1;
  }
  return count;
}

function textsOf(report: StudentAnalysis): string[] {
  if (!report.stated) return [report.doing.text];
  return [report.claim.text, report.reasons.text, report.tension?.text ?? ""];
}

export function studentReportLengthOf(report: StudentAnalysis, lang: Lang): number {
  const { unit } = STUDENT_REPORT_BUDGET[lang];
  return textsOf(report).reduce((total, text) => total + lengthIn(text, unit), 0);
}

export function studentReportWithinBudget(report: StudentAnalysis, lang: Lang): boolean {
  return studentReportLengthOf(report, lang) <= STUDENT_REPORT_BUDGET[lang].limit;
}
