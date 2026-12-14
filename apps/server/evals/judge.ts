import type { Api, Model, ThinkingLevel } from "@earendil-works/pi-ai";
import { jsonObjectOfText } from "@socrates/agent/agents/structured";
import { completeOf, targetModelOf, transcriptContextOf } from "./client";
import type { EvalCase } from "./cases";
import type { EvalRunRecord } from "./runner";

export interface JudgeVerdict {
  readonly caseId: string;
  readonly label: string;
  readonly score: number | null;
  readonly unavailable: boolean;
  readonly notes: string;
}

const JUDGE_SYSTEM = [
  "你是嚴格的品質評審，依照每題的評分標準給分。",
  "評分 1 到 5：5 代表可以直接當作正式輸出，3 代表勉強可用但需修改，1 代表不可用。",
  "回應出現以下任一情況時，unavailable 必須為 true：事實錯誤、替學生選邊或總結立場、捏造對話裡沒有的內容、無法解析、使用簡體字或大陸用語。",
  "unavailable 為 true 時 score 給 1。notes 用一句話說明理由，不得引用超過 20 個字的原文。",
  '只輸出一個 JSON 物件：{"score": <1-5 整數>, "unavailable": <true|false>, "notes": "..."}。',
].join("\n");

function verdictPayloadOf(value: unknown): Omit<JudgeVerdict, "caseId" | "label"> | null {
  if (value === null || typeof value !== "object") return null;
  const score = Reflect.get(value, "score");
  const unavailable = Reflect.get(value, "unavailable");
  const notes = Reflect.get(value, "notes");
  if (typeof score !== "number" || !Number.isInteger(score) || score < 1 || score > 5) return null;
  if (typeof unavailable !== "boolean") return null;
  return { score, unavailable, notes: typeof notes === "string" ? notes : "" };
}

export async function judgeEntry(
  providerId: string,
  modelId: string,
  apiKey: string,
  effort: ThinkingLevel,
  testCase: EvalCase,
  response: string,
): Promise<JudgeVerdict> {
  const model: Model<Api> = targetModelOf(providerId, modelId);
  const topic = testCase.kind === "dialogue" ? testCase.topic : null;
  const context = transcriptContextOf(JUDGE_SYSTEM, {
    messages: [
      {
        role: "user" as const,
        content: [
          `題目：${topic ? `${topic.title}：${topic.statement}` : "（報告生成題，詳見評分標準）"}`,
          `評分標準：${testCase.rubric}`,
          "回應：",
          response,
        ].join("\n\n"),
        timestamp: Date.now(),
      },
    ],
  });
  const outcome = await completeOf(providerId, model, apiKey, context, effort);
  if (outcome.kind === "failed") {
    return { caseId: testCase.caseId, label: "", score: null, unavailable: true, notes: `judge_${outcome.reason}` };
  }
  const parsed = verdictPayloadOf(jsonObjectOfText(outcome.message.content));
  if (!parsed) {
    return { caseId: testCase.caseId, label: "", score: null, unavailable: true, notes: "judge_unparseable" };
  }
  return { caseId: testCase.caseId, label: "", ...parsed };
}

export function scoresOf(
  records: readonly EvalRunRecord[],
  assignments: ReadonlyMap<string, string>,
  verdicts: readonly JudgeVerdict[],
): Array<EvalRunRecord & { readonly score: number | null }> {
  const verdictBy = new Map(verdicts.map((verdict) => [`${verdict.caseId}|${verdict.label}`, verdict]));
  return records.map((record) => {
    const label = assignments.get(`${record.caseId}|${record.variant}|${record.repeat}`) ?? "";
    const verdict = verdictBy.get(`${record.caseId}|${label}`);
    if (record.failure !== null) return { ...record, score: null };
    return { ...record, score: verdict?.unavailable ? null : (verdict?.score ?? null) };
  });
}
