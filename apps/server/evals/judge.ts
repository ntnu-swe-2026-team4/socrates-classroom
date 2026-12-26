import type { Api, Model, ThinkingLevel, TranscriptContext } from "@earendil-works/pi-ai";
import { jsonObjectOfText } from "@socrates/agent/agents/structured";
import { completeOf, targetModelOf, transcriptContextOf } from "./client";
import type { EvalCase } from "./cases";
import { verdictPayloadOf, type JudgeVerdict } from "./judging";

const JUDGE_SYSTEM = [
  "你是嚴格的品質評審，依照每題的評分標準給分。",
  "評分 1 到 5：5 代表可以直接當作正式輸出，3 代表勉強可用但需修改，1 代表不可用。",
  "題目會附上來源對話（逐字稿或對話脈絡）。必須對照來源判斷事實錯誤與是否捏造對話裡沒有的內容，並確認報告或回應引用的發言與行號確實存在且相符。",
  "回應出現以下任一情況時，unavailable 必須為 true：事實錯誤、替學生選邊或總結立場、捏造對話裡沒有的內容、無法解析、使用簡體字或大陸用語。",
  "unavailable 為 true 時 score 給 1。notes 用一句話說明理由，不得引用超過 20 個字的原文。",
  '只輸出一個 JSON 物件：{"score": <1-5 整數>, "unavailable": <true|false>, "notes": "..."}。',
].join("\n");

function sourceDialogueOf(testCase: EvalCase): string {
  switch (testCase.kind) {
    case "student-analysis":
    case "indicators":
      return testCase.transcript;
    case "class-axes":
      return [
        `名單：${testCase.roster.join("、")}`,
        ...testCase.conversations.map((conversation) => `${conversation.id}：\n${conversation.transcript}`),
      ].join("\n\n");
    case "dialogue":
      return testCase.utterances.map((utterance, index) => `學生（${index + 1}）：${utterance}`).join("\n");
  }
}

function topicOf(testCase: EvalCase): { readonly title: string; readonly statement: string } {
  return testCase.kind === "dialogue" ? testCase.topic : testCase.activity;
}

export function judgeContextOf(testCase: EvalCase, response: string): TranscriptContext {
  const topic = topicOf(testCase);
  return transcriptContextOf(JUDGE_SYSTEM, {
    messages: [
      {
        role: "user" as const,
        content: [
          `題目：${topic.title}：${topic.statement}`,
          `來源對話：\n${sourceDialogueOf(testCase)}`,
          `評分標準：${testCase.rubric}`,
          "待評回應：",
          response,
        ].join("\n\n"),
        timestamp: Date.now(),
      },
    ],
  });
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
  const context = judgeContextOf(testCase, response);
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
