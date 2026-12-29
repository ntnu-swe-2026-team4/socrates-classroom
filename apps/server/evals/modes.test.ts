import {
  fauxAssistantMessage,
  fauxToolCall,
  getCurrentSystemMessage,
  getCurrentSystemPrompt,
  getCurrentTools,
  type TranscriptContext,
} from "@earendil-works/pi-ai";
import { MODE_SKILLS, modeSwitchHint } from "@socrates/dialogue/extensions/socrates-mode";
import { describe, expect, it } from "vitest";
import { REPORT_CASES, SOCRATES_CASES } from "./cases";
import type { completeOf } from "./client";
import { EVAL_ASSETS, requestOf, runCase } from "./runner";

function declaration(mode: string) {
  const message = fauxAssistantMessage(fauxToolCall("set_mode", { mode }, { id: "posture" }), {
    stopReason: "toolUse",
  });
  return { ...message, usage: { ...message.usage, input: 50, output: 3 } };
}

function simulate(complete: typeof completeOf) {
  const first = SOCRATES_CASES[0];
  if (first?.kind !== "dialogue") throw new Error("missing dialogue fixture");
  return runCase(first, EVAL_ASSETS, "zai", "glm-5.3-flash", "unused", "low", "fixture", 1, complete);
}

describe("Socratic dialogue evaluation", () => {
  it("builds every dialogue request with the set_mode tool, mode roots and topic section", () => {
    for (const testCase of SOCRATES_CASES) {
      const request = requestOf(testCase, EVAL_ASSETS);
      expect(request.tool?.name).toBe("set_mode");
      expect(request.systemPrompt).toContain("set_mode");
      expect(request.systemPrompt).toContain("## Topic:");
    }
  });

  it("answers in the default active mode without a declaration and keeps tools available", async () => {
    const contexts: TranscriptContext[] = [];
    const record = await simulate(async (_provider, _model, _key, context) => {
      contexts.push(context);
      const reply = fauxAssistantMessage("你怎麼看？");
      return { kind: "done", message: { ...reply, usage: { ...reply.usage, input: 90, output: 7 } } };
    });
    expect(contexts).toHaveLength(1);
    expect(getCurrentTools(contexts[0]?.messages ?? []).map((tool) => tool.name)).toEqual(["set_mode"]);
    expect(getCurrentSystemMessage(contexts[0]?.messages ?? [])?.sections?.["socrates-select"]).toBeUndefined();
    const prompt = getCurrentSystemPrompt(contexts[0]?.messages ?? []);
    expect(prompt).toContain(MODE_SKILLS.probing.zh);
    expect(prompt).toContain(modeSwitchHint("probing", "zh"));
    expect(record).toMatchObject({
      mode: "probing",
      inputTokens: 90,
      outputTokens: 7,
      output: "你怎麼看？",
      failure: null,
      payloadValid: true,
    });
  });

  it("hydrates a switched mode in the same round and totals both requests", async () => {
    const contexts: TranscriptContext[] = [];
    const record = await simulate(async (_provider, _model, _key, context) => {
      contexts.push(context);
      if (contexts.length === 1) return { kind: "done", message: declaration("challenging") };
      const reply = fauxAssistantMessage("你怎麼看？");
      return { kind: "done", message: { ...reply, usage: { ...reply.usage, input: 90, output: 7 } } };
    });
    expect(contexts).toHaveLength(2);
    expect(getCurrentTools(contexts[0]?.messages ?? []).map((tool) => tool.name)).toEqual(["set_mode"]);
    expect(getCurrentSystemPrompt(contexts[0]?.messages ?? [])).toContain(MODE_SKILLS.probing.zh);
    expect(getCurrentTools(contexts[1]?.messages ?? []).map((tool) => tool.name)).toEqual(["set_mode"]);
    const switchedPrompt = getCurrentSystemPrompt(contexts[1]?.messages ?? []);
    expect(switchedPrompt).toContain(modeSwitchHint("challenging", "zh"));
    expect(switchedPrompt).not.toContain(MODE_SKILLS.challenging.zh);
    expect(
      contexts[1]?.messages.find((message) => message.role === "toolResult" && message.toolCallId === "posture"),
    ).toMatchObject({ content: [{ text: MODE_SKILLS.challenging.zh }] });
    expect(record).toMatchObject({
      mode: "challenging",
      inputTokens: 140,
      outputTokens: 10,
      output: "你怎麼看？",
      failure: null,
      payloadValid: true,
    });
  });

  it("flags invalid declarations before judging", async () => {
    const missing = await simulate(async () => ({ kind: "done", message: fauxAssistantMessage("你怎麼看？") }));
    expect(missing).toMatchObject({ mode: "probing", failure: null, payloadValid: true });
    const invalid = await simulate(async () => ({ kind: "done", message: declaration("missing") }));
    expect(invalid).toMatchObject({ failure: "invalid_set_mode", payloadValid: false, inputTokens: 50 });
  });

  it("bounds the tool loop and preserves spent tokens when the answer fails", async () => {
    const repeated = await simulate(async () => ({ kind: "done", message: declaration("thinking") }));
    expect(repeated).toMatchObject({ failure: "unexpected_tool_call", inputTokens: 100 });
    const failed = await simulate(async (_provider, _model, _key, context) => {
      if (context.messages.some((message) => message.role === "toolResult")) {
        throw new Error("provider_unavailable");
      }
      return { kind: "done", message: declaration("confirming") };
    });
    expect(failed).toMatchObject({
      mode: "confirming",
      failure: "provider_unavailable",
      inputTokens: 50,
      outputTokens: 3,
    });
  });
});

it("keeps report evaluation on a single structured request", async () => {
  const testCase = REPORT_CASES.find((candidate) => candidate.kind === "indicators");
  if (!testCase) throw new Error("missing report fixture");
  const none = { level: 0, turns: [], evidence: "" };
  const indicators = {
    c1: none,
    c2: none,
    s1: none,
    s2: { level: 2, turns: [1], evidence: "理由" },
    a1: none,
    a2: none,
  };
  const contexts: TranscriptContext[] = [];
  const complete: typeof completeOf = async (_provider, _model, _key, context) => {
    contexts.push(context);
    return {
      kind: "done",
      message: fauxAssistantMessage(fauxToolCall("submit_student_indicators", indicators), { stopReason: "toolUse" }),
    };
  };
  const record = await runCase(testCase, EVAL_ASSETS, "zai", "glm-5.3-flash", "unused", "low", "fixture", 1, complete);
  expect(contexts).toHaveLength(1);
  expect(contexts[0]?.messages[0]).toMatchObject({ toolsAdded: [{ name: "submit_student_indicators" }] });
  expect(record).toMatchObject({
    suite: "report",
    failure: null,
    payloadValid: true,
    output: JSON.stringify(indicators),
  });
  expect(record).not.toHaveProperty("mode");
});
