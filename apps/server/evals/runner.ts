import type { AssistantMessage, Message, ThinkingLevel, Tool } from "@earendil-works/pi-ai";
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
import { StudentAnalysisSchema, ThinkingIndicatorsSchema, type DialogueGuidance, type Lang } from "@socrates/contract";
import { GUIDANCE_PROMPTS } from "@socrates/dialogue/extensions/guidance";
import {
  MODE_ROOTS,
  SET_MODE_TOOL,
  activeModeOf,
  isSocraticMode,
  modeMenu,
  modeSkillReply,
  modeSkillRequestMessages,
  type SocraticMode,
} from "@socrates/dialogue/extensions/socrates-mode";
import { topicBlock, withReplyLanguage } from "@socrates/dialogue/prompts/assemble";
import { completeOf, targetModelOf, transcriptContextOf } from "./client";
import { variantLabelOf, type EvalTarget } from "./targets";
import type { EvalCase } from "./cases";
import { lengthCheckOf, type LengthCheck } from "./length";

export interface EvalRunRecord {
  readonly suite: string;
  readonly caseId: string;
  readonly variant: string;
  readonly repeat: number;
  readonly latencyMs: number;
  readonly mode?: SocraticMode;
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
  readonly guidance?: DialogueGuidance;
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
  readonly tool: Tool;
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
        systemPrompt: [
          MODE_ROOTS.zh,
          modeMenu("zh"),
          topicBlock(testCase.topic.title, testCase.topic.statement),
          ...(assets.guidance ? [GUIDANCE_PROMPTS[assets.guidance].zh] : []),
        ].join("\n\n"),
        input: "",
        tool: SET_MODE_TOOL,
        validate: (output) => typeof output === "string" && output.trim() !== "",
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
  complete: typeof completeOf = completeOf,
): Promise<EvalRunRecord> {
  const request = requestOf(testCase, assets);
  const model = targetModelOf(providerId, modelId);
  const messages: Message[] =
    testCase.kind === "dialogue"
      ? dialogueMessagesOf(testCase.utterances)
      : [{ role: "user", content: request.input, timestamp: Date.now() }];
  const startedAt = Date.now();
  let inputTokens = 0;
  let outputTokens = 0;
  let mode: SocraticMode | undefined;
  const record = (output: string, failure: string | null, lengthCheck: LengthCheck | null = null): EvalRunRecord => ({
    suite: suiteOf(testCase),
    caseId: testCase.caseId,
    variant,
    repeat,
    latencyMs: Date.now() - startedAt,
    inputTokens,
    outputTokens,
    ...(mode ? { mode } : {}),
    failure,
    payloadValid: failure === null,
    output,
    lengthCheck,
  });
  const send = async (turn: readonly Message[]) => {
    const context = transcriptContextOf(request.systemPrompt, { messages: [...turn], tools: [request.tool] });
    const input =
      testCase.kind === "dialogue"
        ? { ...context, messages: [...modeSkillRequestMessages(context.messages, "zh")] }
        : context;
    const outcome = await complete(providerId, model, apiKey, input, effort);
    if (outcome.kind === "done") {
      inputTokens += outcome.message.usage.input;
      outputTokens += outcome.message.usage.output;
    }
    return outcome;
  };
  let outcome: Awaited<ReturnType<typeof completeOf>>;
  try {
    if (testCase.kind === "dialogue") mode = activeModeOf(messages);
    outcome = await send(messages);
    if (testCase.kind === "dialogue" && outcome.kind === "done") {
      const calls = outcome.message.content.filter((part) => part.type === "toolCall");
      const call = calls[0];
      if (call) {
        if (
          calls.length !== 1 ||
          call.name !== SET_MODE_TOOL.name ||
          !isSocraticMode(call.arguments.mode) ||
          messageTextOf(outcome.message).trim()
        ) {
          return record("", "invalid_set_mode");
        }
        mode = call.arguments.mode;
        messages.push(outcome.message, {
          role: "toolResult",
          toolCallId: call.id,
          toolName: call.name,
          content: [{ type: "text", text: modeSkillReply(mode, "zh") }],
          isError: false,
          timestamp: Date.now(),
        });
        outcome = await send(messages);
      }
    }
  } catch (error) {
    return record("", error instanceof Error ? error.message : "request_failed");
  }
  if (outcome.kind === "failed") return record("", outcome.reason);
  const { message } = outcome;
  if (testCase.kind === "dialogue") {
    if (message.content.some((part) => part.type === "toolCall")) return record("", "unexpected_tool_call");
    const output = request.outputOf(message, null);
    return record(output, request.validate(output) ? null : "empty_answer");
  }
  const payload = structuredPayloadOf(message, request.tool.name);
  if (payload === undefined) return record(messageTextOf(message), "no_structured_answer");
  const payloadValid = request.validate(payload);
  const lengthCheck =
    testCase.kind === "student-analysis" && payloadValid ? lengthCheckOf(payloadKeyOf(payload, "report"), "zh") : null;
  return record(request.outputOf(message, payload), payloadValid ? null : "invalid_payload", lengthCheck);
}

function levelsOf(testCase: EvalCase, target: EvalTarget) {
  return testCase.kind === "dialogue" && target.guidance.length ? target.guidance : [undefined];
}

export function expectedRunCount(cases: readonly EvalCase[], target: EvalTarget): number {
  const perRepeat = cases.reduce((total, testCase) => total + levelsOf(testCase, target).length, 0);
  return perRepeat * target.efforts.length * target.repeats;
}

export async function runCaseVariants(
  testCase: EvalCase,
  target: EvalTarget,
  effort: ThinkingLevel,
  repeat: number,
  complete: typeof completeOf = completeOf,
): Promise<EvalRunRecord[]> {
  const variant = variantLabelOf(target, effort);
  const records: EvalRunRecord[] = [];
  for (const guidance of levelsOf(testCase, target)) {
    records.push(
      await runCase(
        testCase,
        { ...EVAL_ASSETS, guidance },
        target.providerId,
        target.modelId,
        target.apiKey,
        effort,
        guidance ? `${variant}/${guidance}` : variant,
        repeat,
        complete,
      ),
    );
  }
  return records;
}
