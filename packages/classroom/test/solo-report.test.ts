import { fauxAssistantMessage, fauxToolCall, type TranscriptContext } from "@earendil-works/pi-ai";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import type { LlmEndpointPorts } from "@socrates/gateway/endpoint/contract";
import { describe, expect, it } from "vitest";
import { SUBMIT_SOLO_INDICATORS, SUBMIT_SOLO_REPORT } from "../src/report-submit";
import { type SoloMessage, soloReportOf } from "../src/solo-report/generate";

function fauxPortsOf(): LlmEndpointPorts {
  return {
    mode: "mock",
    ai: null,
    ledger: null,
    keyedMembersOf: async () => [],
    keyOf: async () => null,
    recordKeyedUsage: async () => {},
    envSecretOf: () => undefined,
  };
}

const MESSAGES: SoloMessage[] = [
  { role: "user", text: "你好" },
  { role: "assistant", text: "想討論什麼？" },
  { role: "user", text: "朋友作弊，我覺得不該講。" },
  { role: "assistant", text: "如果別人因此吃虧呢？" },
  { role: "user", text: "那影響到分數就該講。" },
];

const none = { level: 0 as const, turns: [], evidence: "" };
const indicators = { c1: none, c2: none, s1: none, s2: none, a1: none, a2: none };

function reviewOf(turn: number) {
  return {
    sufficient: true as const,
    question: "朋友作弊該不該講？",
    settledTurn: 2,
    framing: null,
    journey: [{ turn, stance: "你原本認為不該講", prompt: null }],
    reasons: [],
    openQuestions: [],
  };
}

function userText(context: TranscriptContext): string {
  return JSON.stringify(context.messages.filter((message) => message.role === "user"));
}

function scripted(responses: Array<{ tool: string; payload: Parameters<typeof fauxToolCall>[1] }>) {
  const endpoint = createEndpoint(fauxPortsOf());
  const inputs: string[] = [];
  endpoint.faux?.appendResponses(
    responses.map(({ tool, payload }) => (context: TranscriptContext) => {
      inputs.push(userText(context));
      return fauxAssistantMessage([fauxToolCall(tool, payload)], { stopReason: "toolUse" });
    }),
  );
  return { endpoint, inputs };
}

const request = { messages: MESSAGES, userId: "u_solo", lang: "zh" as const };

describe("solo report generation (#1021)", () => {
  it("does not call the model when the person never spoke", async () => {
    const { endpoint, inputs } = scripted([]);
    const result = await soloReportOf({ endpoint }, { ...request, messages: [] });
    expect(result).toEqual({ kind: "ok", content: { sufficient: false } });
    expect(inputs).toHaveLength(0);
  });

  it("skips the indicators when there is not enough to review", async () => {
    const { endpoint, inputs } = scripted([{ tool: SUBMIT_SOLO_REPORT, payload: { report: { sufficient: false } } }]);
    const result = await soloReportOf({ endpoint }, request);
    expect(result).toEqual({ kind: "ok", content: { sufficient: false } });
    expect(inputs).toHaveLength(1);
  });

  it("judges only the lines from the settled question on", async () => {
    const { endpoint, inputs } = scripted([
      { tool: SUBMIT_SOLO_REPORT, payload: { report: reviewOf(2) } },
      { tool: SUBMIT_SOLO_INDICATORS, payload: indicators },
    ]);
    const result = await soloReportOf({ endpoint }, request);
    expect(result).toEqual({ kind: "ok", content: { ...reviewOf(2), indicators } });
    expect(inputs[0]).toContain("你好");
    expect(inputs[1]).not.toContain("你好");
    expect(inputs[1]).toContain("學生（2）");
  });

  it("asks again when the review cites a line that was never spoken", async () => {
    const { endpoint, inputs } = scripted([
      { tool: SUBMIT_SOLO_REPORT, payload: { report: reviewOf(99) } },
      { tool: SUBMIT_SOLO_REPORT, payload: { report: reviewOf(2) } },
      { tool: SUBMIT_SOLO_INDICATORS, payload: indicators },
    ]);
    const result = await soloReportOf({ endpoint }, request);
    expect(result.kind).toBe("ok");
    expect(inputs).toHaveLength(3);
  });
});
