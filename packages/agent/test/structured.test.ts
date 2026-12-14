import type {
  AssistantMessage,
  JsonObject,
  Model,
  SimpleStreamOptions,
  TranscriptContext,
} from "@earendil-works/pi-ai";
import type { LlmEndpoint, LlmStream, LlmStreamSettlement } from "@socrates/gateway/endpoint/contract";
import { z } from "zod";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  runStructured,
  SchemaMismatchError,
  schemaIssuesOf,
  type SchemaIssue,
  type StructuredResult,
} from "../src/agents/structured";

function forgedAs<T>(value: unknown): T {
  return value as T;
}

const MODEL = forgedAs<Model<never>>({
  id: "eval-model",
  name: "eval-model",
  api: "openai-completions",
  provider: "eval",
  baseUrl: "https://eval.invalid/v1",
  input: ["text"],
  reasoning: true,
  contextWindow: 8_000,
  maxTokens: 1_000,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
});

const TOOL = {
  name: "submit_thing",
  description: "submit",
  parameters: { type: "object", properties: { value: { type: "string" } }, required: ["value"] },
};

function assistantOf(
  content: AssistantMessage["content"],
  overrides: Partial<AssistantMessage> = {},
): AssistantMessage {
  return {
    role: "assistant",
    content,
    api: "openai-completions",
    provider: "eval",
    model: MODEL.id,
    usage: {
      input: 1,
      output: 1,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 2,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    stopReason: content.some((part) => part.type === "toolCall") ? "toolUse" : "stop",
    timestamp: Date.now(),
    ...overrides,
  };
}

function toolCallOf(args: unknown) {
  return {
    type: "toolCall" as const,
    id: "call_1",
    name: TOOL.name,
    arguments: forgedAs<JsonObject>(args),
  };
}

function textOf(text: string) {
  return { type: "text" as const, text };
}

interface StubStep {
  readonly events: readonly unknown[];
  readonly settled?: LlmStreamSettlement;
}

function endpointOf(steps: readonly StubStep[], contexts: TranscriptContext[] = []): LlmEndpoint {
  let at = 0;
  return {
    models: forgedAs<LlmEndpoint["models"]>({ getModel: () => MODEL }),
    default: MODEL,
    faux: null,
    oneShot: null,
    groupOf: () => MODEL,
    capacityOf: async () => 1,
    openStream(_model: Model<never>, _context: TranscriptContext, _options?: SimpleStreamOptions): LlmStream {
      contexts.push(_context);
      const index = at;
      const step = steps[index];
      at += 1;
      if (!step) throw new Error(`no scripted step for call ${index + 1}`);
      return {
        events: forgedAs<AsyncIterable<never>>(step.events),
        settled: Promise.resolve(step.settled ?? { kind: "settled" }),
      };
    },
  };
}

function doneStep(message: AssistantMessage): StubStep {
  return { events: [{ type: "done", reason: message.stopReason, message }] };
}

function errorStep(): StubStep {
  return {
    events: [
      {
        type: "error",
        reason: "error",
        error: assistantOf([], { stopReason: "error", errorMessage: "provider down" }),
      },
    ],
  };
}

async function resultOf(
  endpoint: LlmEndpoint,
  parse?: (payload: unknown) => unknown,
  repairRounds?: number,
): Promise<StructuredResult<unknown>> {
  return runStructured({
    endpoint,
    teacherId: null,
    systemPrompt: "system",
    input: "input",
    tool: TOOL,
    repairRounds,
    parse: parse ?? ((payload) => payload),
  });
}

describe("runStructured failure diagnostics (#754: re-ask carries field paths)", () => {
  it("returns the parsed payload on a tool-call answer", async () => {
    const endpoint = endpointOf([doneStep(assistantOf([toolCallOf({ value: "ok" })]))]);
    const result = await resultOf(endpoint);
    expect(result).toEqual({ kind: "ok", value: { value: "ok" } });
  });

  it("carries zod issue paths and messages on an invalid payload", async () => {
    const endpoint = endpointOf([doneStep(assistantOf([toolCallOf({ value: 42, extra: true })]))]);
    const schema = z.object({ value: z.string() });
    const result = await resultOf(endpoint, (payload) => schema.parse(payload), 0);
    expect(result.kind).toBe("failed");
    if (result.kind !== "failed" || result.reason !== "invalid_payload") throw new Error("expected invalid_payload");
    expect(result.issues).toEqual([{ path: "value", message: expect.stringContaining("expected string") }]);
    expectTypeOf(result.issues).toEqualTypeOf<readonly SchemaIssue[]>();
  });

  it("joins nested zod paths with dots", async () => {
    const endpoint = endpointOf([doneStep(assistantOf([toolCallOf({ axes: [{ side: "up" }] })]))]);
    const schema = z.object({ axes: z.array(z.object({ side: z.enum(["left", "right"]) })) });
    const result = await resultOf(endpoint, (payload) => schema.parse(payload), 0);
    if (result.kind !== "failed" || result.reason !== "invalid_payload") throw new Error("expected invalid_payload");
    expect(result.issues.map((issue) => issue.path)).toEqual(["axes.0.side"]);
  });

  it("passes SchemaMismatchError issues through untouched", async () => {
    const endpoint = endpointOf([doneStep(assistantOf([toolCallOf({})]))]);
    const issues: readonly SchemaIssue[] = [
      { path: "students.3.side", message: "side must be left, right, or middle" },
    ];
    const result = await resultOf(
      endpoint,
      () => {
        throw new SchemaMismatchError(issues);
      },
      0,
    );
    expect(result).toEqual({ kind: "failed", reason: "invalid_payload", issues });
  });

  it("reduces a plain Error to a single root issue", async () => {
    const endpoint = endpointOf([doneStep(assistantOf([toolCallOf({})]))]);
    const result = await resultOf(
      endpoint,
      () => {
        throw new Error("report_turn_not_spoken");
      },
      0,
    );
    expect(result).toEqual({
      kind: "failed",
      reason: "invalid_payload",
      issues: [{ path: "", message: "report_turn_not_spoken" }],
    });
  });

  it("falls back to a generic root issue when parse throws a non-Error", async () => {
    const endpoint = endpointOf([doneStep(assistantOf([toolCallOf({})]))]);
    const result = await resultOf(
      endpoint,
      () => {
        throw "boom";
      },
      0,
    );
    expect(result).toEqual({
      kind: "failed",
      reason: "invalid_payload",
      issues: [{ path: "", message: "payload_failed_validation" }],
    });
  });

  it("keeps stream failures free of issues and provider text", async () => {
    const endpoint = endpointOf([errorStep()]);
    const result = await resultOf(endpoint);
    expect(result).toEqual({ kind: "failed", reason: "stream_error" });
    expect(JSON.stringify(result)).not.toContain("provider down");
  });

  it("keeps the no_structured_answer reason for prose answers", async () => {
    const endpoint = endpointOf([doneStep(assistantOf([textOf("no json here")]))]);
    const result = await resultOf(endpoint);
    expect(result).toEqual({ kind: "failed", reason: "no_structured_answer" });
  });

  it("reports no_structured_answer for unparseable string tool arguments", async () => {
    const endpoint = endpointOf([doneStep(assistantOf([toolCallOf("{broken json")]))]);
    const result = await resultOf(endpoint);
    expect(result).toEqual({ kind: "failed", reason: "no_structured_answer" });
  });
});

describe("runStructured repair turn (#754: re-ask with field paths)", () => {
  function userTextsOf(context: TranscriptContext): string[] {
    return context.messages
      .filter((message) => message.role === "user")
      .map((message) => (typeof message.content === "string" ? message.content : ""));
  }

  it("re-asks with the failing field paths and accepts the corrected payload", async () => {
    const contexts: TranscriptContext[] = [];
    const endpoint = endpointOf(
      [doneStep(assistantOf([toolCallOf({ value: 42 })])), doneStep(assistantOf([toolCallOf({ value: "fixed" })]))],
      contexts,
    );
    const schema = z.object({ value: z.string() });
    const result = await resultOf(endpoint, (payload) => schema.parse(payload));
    expect(result).toEqual({ kind: "ok", value: { value: "fixed" } });
    expect(contexts).toHaveLength(2);
    const firstTurns = userTextsOf(contexts[0] ?? ({} as never));
    expect(firstTurns).toEqual(["input"]);
    const repair = userTextsOf(contexts.at(1) ?? ({} as never));
    expect(repair).toHaveLength(2);
    expect(repair.at(0)).toBe("input");
    expect(repair.at(1)).toContain("rejected by validation");
    expect(repair.at(1)).toContain(`Call the ${TOOL.name} tool again`);
    expect(repair.at(1)).toContain("- value: Invalid input: expected string, received number");
  });

  it("keeps the assistant's rejected answer in the repair context", async () => {
    const contexts: TranscriptContext[] = [];
    const endpoint = endpointOf(
      [doneStep(assistantOf([toolCallOf({ value: 42 })])), doneStep(assistantOf([toolCallOf({ value: "ok" })]))],
      contexts,
    );
    const schema = z.object({ value: z.string() });
    await resultOf(endpoint, (payload) => schema.parse(payload));
    const secondContext = contexts.at(1);
    if (!secondContext) throw new Error("repair context missing");
    const assistantTurns = secondContext.messages.filter((message) => message.role === "assistant");
    expect(assistantTurns).toHaveLength(1);
    expect(JSON.stringify(assistantTurns.at(0))).toContain("42");
  });

  it("exhausts repair rounds and reports the last mismatch", async () => {
    const contexts: TranscriptContext[] = [];
    const endpoint = endpointOf(
      [doneStep(assistantOf([toolCallOf({ value: 1 })])), doneStep(assistantOf([toolCallOf({ value: 2 })]))],
      contexts,
    );
    const schema = z.object({ value: z.string() });
    const result = await resultOf(endpoint, (payload) => schema.parse(payload));
    expect(result.kind).toBe("failed");
    if (result.kind !== "failed" || result.reason !== "invalid_payload") throw new Error("expected invalid_payload");
    expect(result.issues.map((issue) => issue.path)).toEqual(["value"]);
    expect(contexts).toHaveLength(2);
  });

  it("repairRounds: 0 restores the single-shot behavior", async () => {
    const contexts: TranscriptContext[] = [];
    const endpoint = endpointOf([doneStep(assistantOf([toolCallOf({ value: 1 })]))], contexts);
    const schema = z.object({ value: z.string() });
    const result = await resultOf(endpoint, (payload) => schema.parse(payload), 0);
    expect(result.kind).toBe("failed");
    expect(contexts).toHaveLength(1);
  });

  it("does not repair a no_structured_answer attempt", async () => {
    const contexts: TranscriptContext[] = [];
    const endpoint = endpointOf([doneStep(assistantOf([textOf("prose only")]))], contexts);
    const result = await resultOf(endpoint);
    expect(result).toEqual({ kind: "failed", reason: "no_structured_answer" });
    expect(contexts).toHaveLength(1);
  });

  it("does not repair a stream error", async () => {
    const contexts: TranscriptContext[] = [];
    const endpoint = endpointOf([errorStep()], contexts);
    const result = await resultOf(endpoint);
    expect(result).toEqual({ kind: "failed", reason: "stream_error" });
    expect(contexts).toHaveLength(1);
  });
});

describe("schemaIssuesOf", () => {
  it("reads structurally zod-shaped errors without depending on zod", () => {
    const issues = schemaIssuesOf({
      issues: [
        { path: ["a", 1, "b"], message: "bad" },
        { path: [], message: "root" },
      ],
    });
    expect(issues).toEqual([
      { path: "a.1.b", message: "bad" },
      { path: "", message: "root" },
    ]);
  });

  it("drops malformed issue entries and falls back when none survive", () => {
    expect(schemaIssuesOf({ issues: [null, 7, { message: "no path is fine" }, { path: ["x"] }] })).toEqual([
      { path: "", message: "no path is fine" },
    ]);
    expect(schemaIssuesOf({ issues: [] })).toEqual([{ path: "", message: "payload_failed_validation" }]);
    expect(schemaIssuesOf(undefined)).toEqual([{ path: "", message: "payload_failed_validation" }]);
  });
});
