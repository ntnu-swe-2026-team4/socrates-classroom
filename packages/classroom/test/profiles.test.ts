import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-ai";
import { runStructured } from "@socrates/agent/agents/structured";
import type { LlmEndpointPorts } from "@socrates/gateway/endpoint/contract";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import { describe, expect, it } from "vitest";
import {
  submitClassReport,
  submitStudentAnalysis,
  SUBMIT_CLASS_AXES_REPORT,
  SUBMIT_CLASS_REPORT,
  SUBMIT_STUDENT_ANALYSIS,
  SUBMIT_STUDENT_ENGAGEMENT,
  SUBMIT_STUDENT_INDICATORS,
} from "../src/report-submit";
import { CLASSROOM_PROFILES, REPORT_PROFILES } from "../src/profiles";

function fakePortsOf(): LlmEndpointPorts {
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

function buildFauxEndpoint() {
  return createEndpoint(fakePortsOf());
}

describe("classroom profiles (#113: role definitions, models resolved by gateway)", () => {
  it("profiles table: role fields correct (zero model hardcode)", () => {
    expect(CLASSROOM_PROFILES["topic-gen"].trafficClass).toBe("batch");
    expect(REPORT_PROFILES["student-report"].tool.name).toBe(SUBMIT_STUDENT_ANALYSIS);
    expect(REPORT_PROFILES["class-report"].tool.name).toBe(SUBMIT_CLASS_REPORT);
    expect(REPORT_PROFILES["class-report-axes"].tool.name).toBe(SUBMIT_CLASS_AXES_REPORT);
    expect(REPORT_PROFILES["student-indicators"].tool.name).toBe(SUBMIT_STUDENT_INDICATORS);
    expect(REPORT_PROFILES["student-engagement"].tool.name).toBe(SUBMIT_STUDENT_ENGAGEMENT);
    expect(REPORT_PROFILES["student-report"].trafficClass).toBe("batch");
    expect(REPORT_PROFILES["class-report-axes"].trafficClass).toBe("batch");
    const json = JSON.stringify(CLASSROOM_PROFILES);
    expect(json).not.toMatch(/glm|claude|gpt|@cf\//i);
  });

  it("instructions: real prompt assets wired (no placeholders) + submit-tool appendix", () => {
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain("You are reading one student's conversation");
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain(SUBMIT_STUDENT_ANALYSIS);
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain("First judge whether they stated a position");
    expect(CLASSROOM_PROFILES["class-report"].instructions).toContain(
      "You are analyzing the whole class's conversations",
    );
    expect(CLASSROOM_PROFILES["class-report"].instructions).toContain(SUBMIT_CLASS_REPORT);
    expect(CLASSROOM_PROFILES["class-report-axes"].instructions).toContain(SUBMIT_CLASS_AXES_REPORT);
    expect(CLASSROOM_PROFILES["student-indicators"].instructions).toContain(SUBMIT_STUDENT_INDICATORS);
    expect(CLASSROOM_PROFILES["student-engagement"].instructions).toContain(SUBMIT_STUDENT_ENGAGEMENT);
    expect(CLASSROOM_PROFILES["topic-gen"].instructions).toContain("蘇格拉底式課堂的討論主題編輯");
    expect(CLASSROOM_PROFILES["topic-gen"].instructions).not.toMatch(/\{\{/);
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain("{{lang}}");
  });

  it("every classroom profile pins its thinkingLevel — the product decision lives in the table, not in DO code (#122)", () => {
    expect(CLASSROOM_PROFILES["topic-gen"].thinkingLevel).toBe("high");
    expect(CLASSROOM_PROFILES["topic-translate"].thinkingLevel).toBe("low");
    expect(CLASSROOM_PROFILES["student-report"].thinkingLevel).toBe("high");
    expect(CLASSROOM_PROFILES["class-report"].thinkingLevel).toBe("low");
  });
});

describe("runStructured via the gateway faux endpoint (#531)", () => {
  it("keeps provider error text out of structured failure diagnostics", async () => {
    const endpoint = buildFauxEndpoint();
    endpoint.faux?.setResponses([
      fauxAssistantMessage([], { stopReason: "error", errorMessage: "PRIVATE_STUDENT_CONTENT" }),
    ]);
    const result = await runStructured({
      endpoint,
      teacherId: null,
      systemPrompt: "system",
      input: "student input",
      tool: submitClassReport,
      parse: (payload) => payload,
    });
    expect(result).toEqual({ kind: "failed", reason: "stream_error" });
  });

  it("does not turn caller cancellation into a retryable model failure", async () => {
    const controller = new AbortController();
    const reason = new Error("report_batch_cancelled");
    controller.abort(reason);
    await expect(
      runStructured({
        endpoint: buildFauxEndpoint(),
        teacherId: null,
        systemPrompt: "system",
        input: "student input",
        tool: submitClassReport,
        parse: (payload) => payload,
        signal: controller.signal,
      }),
    ).rejects.toBe(reason);
  });

  it("the submit tool call's arguments are the structured payload", async () => {
    const endpoint = buildFauxEndpoint();
    const faux = endpoint.faux;
    if (!faux) throw new Error("faux endpoint expected in mock mode");
    faux.setResponses([
      fauxAssistantMessage(
        [
          fauxToolCall(SUBMIT_CLASS_REPORT, {
            students: [{ id: "學生A", summary: [{ step: "提出直覺判斷", turns: [1] }] }],
            unstated: [],
            emergentAxes: [],
            overview: ["全班立場一致"],
          }),
        ],
        { stopReason: "toolUse" },
      ),
    ]);
    const result = await runStructured({
      endpoint,
      teacherId: null,
      systemPrompt: CLASSROOM_PROFILES["class-report"].instructions,
      input: "## Roster: 1",
      tool: submitClassReport,
      parse: (payload) => payload,
    });
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.value).toMatchObject({ overview: ["全班立場一致"] });
  }, 20_000);

  it("a model that ignores the submit tool and answers in prose fails loudly", async () => {
    const endpoint = buildFauxEndpoint();
    const faux = endpoint.faux;
    if (!faux) throw new Error("faux endpoint expected in mock mode");
    faux.setResponses([fauxAssistantMessage([fauxText("no json here")])]);
    const result = await runStructured({
      endpoint,
      teacherId: null,
      systemPrompt: "s",
      input: "i",
      tool: submitStudentAnalysis,
      parse: (payload) => payload,
    });
    expect(result).toEqual({ kind: "failed", reason: "no_structured_answer" });
  }, 20_000);

  it("a prose answer carrying a fenced JSON body still parses (legacy fallback)", async () => {
    const endpoint = buildFauxEndpoint();
    const faux = endpoint.faux;
    if (!faux) throw new Error("faux endpoint expected in mock mode");
    faux.setResponses([fauxAssistantMessage([fauxText('```json\n{"overview":["全班立場一致"]}\n```')])]);
    const result = await runStructured({
      endpoint,
      teacherId: null,
      systemPrompt: "s",
      input: "i",
      tool: submitClassReport,
      parse: (payload) => payload,
    });
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.value).toMatchObject({ overview: ["全班立場一致"] });
  }, 20_000);
});
