import {
  type Lang,
  type SoloJourney,
  SoloJourneySchema,
  type SoloReportContent,
  ThinkingIndicatorsSchema,
} from "@socrates/contract";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { z } from "zod";
import { studentReportInput } from "../prompts/inputs";
import type { ReportProfileName } from "../profiles";
import {
  type ReportModelDeps,
  indicatorsCiteSpokenLines,
  renderTranscript,
  structuredAttempt,
} from "../report-pipeline";

export interface SoloMessage {
  role: "user" | "assistant";
  text: string;
}

export interface SoloReportRequest {
  messages: readonly SoloMessage[];
  userId: string;
  lang: Lang;
  signal?: AbortSignal;
}

export type SoloReportGeneration = { kind: "ok"; content: SoloReportContent } | { kind: "failed" };

interface NumberedMessage extends SoloMessage {
  turn: number;
}

function numbered(messages: readonly SoloMessage[]): NumberedMessage[] {
  let turn = 0;
  return messages.map((message) => {
    if (message.role === "user") turn += 1;
    return { ...message, turn };
  });
}

function rendered(messages: NumberedMessage[], turns: number): string {
  return renderTranscript("學生", { messages, turns, violations: [] }, new Map()).text;
}

function citesOnlySpoken(journey: SoloJourney, spoken: number): boolean {
  if (!journey.sufficient) return true;
  const cited = [
    journey.settledTurn,
    ...(journey.framing?.turns ?? []),
    ...journey.journey.map((step) => step.turn),
    ...journey.reasons.flatMap((reason) => reason.turns),
  ];
  return cited.every((turn) => turn <= spoken);
}

async function attempts<T>(
  deps: ReportModelDeps,
  profileName: ReportProfileName,
  input: string,
  request: SoloReportRequest,
  parse: (payload: unknown) => T,
): Promise<{ value: T } | null> {
  for (let attempt = 0; attempt < gatewayConfig.report.studentAttempts; attempt += 1) {
    const result = await structuredAttempt(deps, profileName, input, request.lang, request.userId, parse, {
      signal: request.signal,
      callAttempt: attempt + 1,
    });
    if (result.kind === "ok") return { value: result.value };
  }
  return null;
}

export async function soloReportOf(deps: ReportModelDeps, request: SoloReportRequest): Promise<SoloReportGeneration> {
  const messages = numbered(request.messages);
  const spoken = messages.at(-1)?.turn ?? 0;
  if (spoken === 0) return { kind: "ok", content: { sufficient: false } };

  const journey = await attempts(
    deps,
    "solo-report",
    `## Conversation\n${rendered(messages, spoken)}`,
    request,
    (payload) => {
      const parsed = z.object({ report: SoloJourneySchema }).parse(payload).report;
      if (!citesOnlySpoken(parsed, spoken)) throw new Error("report_turn_not_spoken");
      return parsed;
    },
  );
  if (!journey) return { kind: "failed" };
  const review = journey.value;
  if (!review.sufficient) return { kind: "ok", content: review };

  const discussed = messages.filter((message) => message.turn >= review.settledTurn);
  const judged = await attempts(
    deps,
    "solo-indicators",
    studentReportInput({ title: review.question, statement: review.question }, rendered(discussed, spoken)),
    request,
    (payload) => {
      const parsed = ThinkingIndicatorsSchema.parse(payload);
      if (!indicatorsCiteSpokenLines(parsed, spoken)) throw new Error("report_indicator_turns_invalid");
      return parsed;
    },
  );
  if (!judged) return { kind: "failed" };
  return { kind: "ok", content: { ...review, indicators: judged.value } };
}
