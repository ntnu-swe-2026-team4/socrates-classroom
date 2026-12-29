import { studentReportLengthOf, STUDENT_REPORT_BUDGET } from "@socrates/classroom/report-length";
import { StudentAnalysisSchema, type Lang } from "@socrates/contract";

export interface LengthCheck {
  readonly length: number;
  readonly limit: number;
  readonly within: boolean;
}

export interface LengthCheckedRecord {
  readonly caseId: string;
  readonly variant: string;
  readonly repeat: number;
  readonly lengthCheck: LengthCheck | null;
}

export interface BudgetSummary {
  readonly variant: string;
  readonly checked: number;
  readonly over: number;
  readonly maxLength: number;
  readonly limit: number;
}

export interface OverBudgetRun {
  readonly caseId: string;
  readonly variant: string;
  readonly repeat: number;
  readonly length: number;
  readonly limit: number;
}

export function lengthCheckOf(report: unknown, lang: Lang): LengthCheck | null {
  const parsed = StudentAnalysisSchema.safeParse(report);
  if (!parsed.success) return null;
  const length = studentReportLengthOf(parsed.data, lang);
  const { limit } = STUDENT_REPORT_BUDGET[lang];
  return { length, limit, within: length <= limit };
}

export function budgetSummaryOf(records: readonly LengthCheckedRecord[]): BudgetSummary[] {
  const byVariant = new Map<string, BudgetSummary>();
  for (const { variant, lengthCheck } of records) {
    if (!lengthCheck) continue;
    const current = byVariant.get(variant) ?? { variant, checked: 0, over: 0, maxLength: 0, limit: lengthCheck.limit };
    byVariant.set(variant, {
      variant,
      checked: current.checked + 1,
      over: current.over + (lengthCheck.within ? 0 : 1),
      maxLength: Math.max(current.maxLength, lengthCheck.length),
      limit: lengthCheck.limit,
    });
  }
  return [...byVariant.values()];
}

export function overBudgetOf(records: readonly LengthCheckedRecord[]): OverBudgetRun[] {
  return records.flatMap(({ caseId, variant, repeat, lengthCheck }) =>
    lengthCheck && !lengthCheck.within
      ? [{ caseId, variant, repeat, length: lengthCheck.length, limit: lengthCheck.limit }]
      : [],
  );
}
