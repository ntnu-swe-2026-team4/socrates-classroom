import type { AssistantMessage, ThinkingLevel, Tool } from "@earendil-works/pi-ai";
import { instructionsFor } from "@socrates/agent/agents/profiles";
import { structuredPayloadOf } from "@socrates/agent/agents/structured";
import CLASS_REPORT_AXES_RAW from "@socrates/classroom/prompts/class-report-axes.md?raw";
import STUDENT_INDICATORS_RAW from "@socrates/classroom/prompts/student-indicators.md?raw";
import STUDENT_REPORT_RAW from "@socrates/classroom/prompts/student-report.md?raw";
import { classReportInput, studentReportInput } from "@socrates/classroom/prompts/inputs";
import {
  PlannedClassReportSubmissionSchema,
  submitClassAxesReport,
  submitStudentAnalysis,
  submitStudentIndicators,
} from "@socrates/classroom/report-submit";
import { StudentAnalysisSchema, ThinkingIndicatorsSchema, type Lang } from "@socrates/contract";
import { SOCRATES_PROMPTS } from "@socrates/dialogue/extensions/socrates";
import { topicBlock, withReplyLanguage } from "@socrates/dialogue/prompts/assemble";
import { completeOf, targetModelOf, transcriptContextOf } from "./client";
import type { EvalCase } from "./cases";
import { lengthCheckOf, type LengthCheck } from "./length";

export interface EvalRunRecord {
  readonly suite: string;
  readonly caseId: string;
  readonly variant: string;
  readonly repeat: number;
  readonly latencyMs: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly failure: string | null;
  readonly payloadValid: boolean;
  readonly output: string;
  readonly lengthCheck: LengthCheck | null;
}

export interface EvalAssets {
  readonly studentReport: string;
  readonly studentIndicators: string;
  readonly classReportAxes: string;
}

export const EVAL_ASSETS: EvalAssets = {
  studentReport: STUDENT_REPORT_RAW,
  studentIndicators: STUDENT_INDICATORS_RAW,
  classReportAxes: CLASS_REPORT_AXES_RAW,
};

function payloadKeyOf(payload: unknown, key: string): unknown {
  if (payload === null || typeof payload !== "object") return payload;
  return Reflect.get(payload, key);
}

function messageTextOf(message: AssistantMessage): string {
  return message.content
    .flatMap((part) => (part.type === "text" && typeof part.text === "string" ? [part.text] : []))
    .join("");
}

function reportSystemOf(raw: string, lang: Lang): string {
  return instructionsFor({ instructions: raw }, lang);
}

interface CaseRequest {
  readonly systemPrompt: string;
  readonly input: string;
  readonly tool: Tool | null;
  readonly validate: (payload: unknown) => boolean;
  readonly outputOf: (message: AssistantMessage, payload: unknown) => string;
}

export function requestOf(testCase: EvalCase, assets: EvalAssets): CaseRequest {
  switch (testCase.kind) {
    case "student-analysis":
      return {
        systemPrompt: reportSystemOf(assets.studentReport, "zh"),
        input: studentReportInput(testCase.activity, testCase.transcript),
        tool: submitStudentAnalysis,
        validate: (payload) => StudentAnalysisSchema.safeParse(payloadKeyOf(payload, "report")).success,
        outputOf: (_message, payload) => JSON.stringify(payloadKeyOf(payload, "report")),
      };
    case "indicators":
      return {
        systemPrompt: reportSystemOf(assets.studentIndicators, "zh"),
        input: studentReportInput(testCase.activity, testCase.transcript),
        tool: submitStudentIndicators,
        validate: (payload) => ThinkingIndicatorsSchema.safeParse(payload).success,
        outputOf: (_message, payload) => JSON.stringify(payload),
      };
    case "class-axes":
      return {
        systemPrompt: reportSystemOf(assets.classReportAxes, "zh"),
        input: classReportInput(testCase.activity, testCase.roster, testCase.conversations, testCase.plan),
        tool: submitClassAxesReport,
        validate: (payload) => PlannedClassReportSubmissionSchema.safeParse(payload).success,
        outputOf: (_message, payload) => JSON.stringify(payload),
      };
    case "dialogue":
      return {
        systemPrompt: [SOCRATES_PROMPTS.zh, topicBlock(testCase.topic.title, testCase.topic.statement)].join("\n\n"),
        input: "",
        tool: null,
        validate: () => true,
        outputOf: (message) => messageTextOf(message),
      };
  }
}

function dialogueMessagesOf(
  utterances: readonly string[],
): Array<{ role: "user"; content: string; timestamp: number }> {
  return utterances.map((utterance, index) => {
    const said = index === utterances.length - 1 ? withReplyLanguage(utterance, "zh") : utterance;
    return { role: "user" as const, content: said, timestamp: Date.now() + index };
  });
}

function suiteOf(testCase: EvalCase): string {
  return testCase.kind === "dialogue" ? "socrates" : "report";
}

export async function runCase(
  testCase: EvalCase,
  assets: EvalAssets,
  providerId: string,
  modelId: string,
  apiKey: string,
  effort: ThinkingLevel,
  variant: string,
  repeat: number,
): Promise<EvalRunRecord> {
  const request = requestOf(testCase, assets);
  const model = targetModelOf(providerId, modelId);
  const context = transcriptContextOf(
    request.systemPrompt,
    testCase.kind === "dialogue"
      ? { messages: dialogueMessagesOf(testCase.utterances) }
      : {
          messages: [{ role: "user" as const, content: request.input, timestamp: Date.now() }],
          tools: request.tool ? [request.tool] : undefined,
        },
  );
  const startedAt = Date.now();
  let outcome: Awaited<ReturnType<typeof completeOf>>;
  try {
    outcome = await completeOf(providerId, model, apiKey, context, effort);
  } catch (error) {
    outcome = { kind: "failed", reason: error instanceof Error ? error.message : "request_failed" };
  }
  const latencyMs = Date.now() - startedAt;
  if (outcome.kind === "failed") {
    return {
      suite: suiteOf(testCase),
      caseId: testCase.caseId,
      variant,
      repeat,
      latencyMs,
      inputTokens: 0,
      outputTokens: 0,
      failure: outcome.reason,
      payloadValid: false,
      output: "",
      lengthCheck: null,
    };
  }
  const { message } = outcome;
  if (request.tool) {
    const payload = structuredPayloadOf(message, request.tool.name);
    const payloadValid = payload !== undefined && request.validate(payload);
    return {
      suite: suiteOf(testCase),
      caseId: testCase.caseId,
      variant,
      repeat,
      latencyMs,
      inputTokens: message.usage.input,
      outputTokens: message.usage.output,
      failure: payloadValid ? null : payload === undefined ? "no_structured_answer" : "invalid_payload",
      payloadValid,
      output: payload === undefined ? messageTextOf(message) : request.outputOf(message, payload),
      lengthCheck:
        testCase.kind === "student-analysis" && payloadValid
          ? lengthCheckOf(payloadKeyOf(payload, "report"), "zh")
          : null,
    };
  }
  const output = request.outputOf(message, null);
  return {
    suite: suiteOf(testCase),
    caseId: testCase.caseId,
    variant,
    repeat,
    latencyMs,
    inputTokens: message.usage.input,
    outputTokens: message.usage.output,
    failure: output.trim() === "" ? "empty_answer" : null,
    payloadValid: output.trim() !== "",
    output,
    lengthCheck: null,
  };
}
