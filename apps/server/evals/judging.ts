export interface JudgeVerdict {
  readonly caseId: string;
  readonly label: string;
  readonly score: number | null;
  readonly unavailable: boolean;
  readonly notes: string;
}

export interface ScoreInput {
  readonly caseId: string;
  readonly variant: string;
  readonly repeat: number;
  readonly failure: string | null;
}

export function runKeyOf(caseId: string, variant: string, repeat: number): string {
  return `${caseId}|${variant}|${repeat}`;
}

export function verdictPayloadOf(value: unknown): Omit<JudgeVerdict, "caseId" | "label"> | null {
  if (value === null || typeof value !== "object") return null;
  const score = Reflect.get(value, "score");
  const unavailable = Reflect.get(value, "unavailable");
  const notes = Reflect.get(value, "notes");
  if (typeof score !== "number" || !Number.isInteger(score) || score < 1 || score > 5) return null;
  if (typeof unavailable !== "boolean") return null;
  return { score, unavailable, notes: typeof notes === "string" ? notes : "" };
}

export function scoresOf<R extends ScoreInput>(
  records: readonly R[],
  assignments: ReadonlyMap<string, string>,
  verdicts: readonly JudgeVerdict[],
): Array<R & { readonly score: number | null }> {
  const verdictBy = new Map(verdicts.map((verdict) => [`${verdict.caseId}|${verdict.label}`, verdict]));
  return records.map((record) => {
    const label = assignments.get(runKeyOf(record.caseId, record.variant, record.repeat)) ?? "";
    const verdict = verdictBy.get(`${record.caseId}|${label}`);
    if (record.failure !== null) return { ...record, score: null };
    if (!verdict || verdict.unavailable) return { ...record, score: null };
    return { ...record, score: verdict.score };
  });
}
