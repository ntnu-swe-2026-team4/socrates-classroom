import type {
  Api,
  AssistantMessage,
  AssistantMessageEvent,
  JsonObject,
  Model,
  SimpleStreamOptions,
  TranscriptContext,
  UserMessage,
} from "@earendil-works/pi-ai";
import { builtinModels } from "@earendil-works/pi-ai/providers/all";
import type { LlmEndpoint, LlmStream, LlmStreamSettlement } from "@socrates/gateway/endpoint/contract";
import { z } from "zod";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  runStructured,
  SchemaMismatchError,
  schemaMismatchOf,
  type SchemaIssue,
  type StructuredResult,
} from "../src/agents/structured";

const BUILTIN_MODEL = builtinModels().getModel("deepseek", "deepseek-flash");
if (!BUILTIN_MODEL) throw new Error("no builtin deepseek model");
const MODEL: Model<Api> = BUILTIN_MODEL;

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

function forgedArgumentsOf(json: string): JsonObject {
  return JSON.parse(json);
}

function toolCallOf(args: JsonObject) {
  return {
    type: "toolCall" as const,
    id: "call_1",
    name: TOOL.name,
    arguments: args,
  };
}

function textOf(text: string) {
  return { type: "text" as const, text };
}

interface StubStep {
  readonly events: readonly AssistantMessageEvent[];
  readonly settled?: LlmStreamSettlement;
}

function endpointOf(steps: readonly StubStep[], contexts: TranscriptContext[] = []): LlmEndpoint {
  let at = 0;
  return {
    models: builtinModels(),
    default: MODEL,
    faux: null,
    oneShot: null,
    groupOf: () => MODEL,
    capacityOf: async () => 1,
    openStream(_model: Model<Api>, context: TranscriptContext, _options?: SimpleStreamOptions): LlmStream {
      contexts.push(context);
      const index = at;
      const step = steps[index];
      at += 1;
      if (!step) throw new Error(`no scripted step for call ${index + 1}`);
      const events = step.events;
      return {
        events: (async function* () {
          yield* events;
        })(),
        settled: Promise.resolve(step.settled ?? { kind: "settled" }),
      };
    },
  };
}

function doneStep(message: AssistantMessage): StubStep {
  return {
    events: [
      {
        type: "done",
        reason: message.content.some((part) => part.type === "toolCall") ? "toolUse" : "stop",
        message,
      },
    ],
  };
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

  it("reports sanitized upstream classification without leaking provider text", async () => {
    const endpoint = endpointOf([
      {
        events: [
          {
            type: "error",
            reason: "error",
            error: assistantOf([], {
              stopReason: "error",
              errorMessage: "5026: Account concurrency exceeded PRIVATE_PROVIDER_TEXT",
              diagnostics: [
                {
                  type: "cloudflare-error",
                  timestamp: 1,
                  details: { code: "provider-error", model: MODEL.id, status: 500 },
                },
              ],
            }),
          },
        ],
      },
    ]);
    let safe: unknown;
    const result = await runStructured({
      endpoint,
      teacherId: null,
      systemPrompt: "system",
      input: "input",
      tool: TOOL,
      parse: (payload) => payload,
      onUpstreamFailure: (upstream) => {
        safe = upstream;
      },
    });
    expect(result).toEqual({ kind: "failed", reason: "stream_error" });
    expect(safe).toEqual({
      provider: "eval",
      model: MODEL.id,
      errorCode: "5026",
      status: 500,
      failureClass: "general",
    });
    expect(JSON.stringify(safe)).not.toContain("PRIVATE");
  });

  it("keeps the no_structured_answer reason for prose answers", async () => {
    const endpoint = endpointOf([doneStep(assistantOf([textOf("no json here")]))]);
    const result = await resultOf(endpoint);
    expect(result).toEqual({ kind: "failed", reason: "no_structured_answer" });
  });

  it("reports no_structured_answer for unparseable string tool arguments", async () => {
    const endpoint = endpointOf([doneStep(assistantOf([toolCallOf(forgedArgumentsOf('"{broken json"'))]))]);
    const result = await resultOf(endpoint);
    expect(result).toEqual({ kind: "failed", reason: "no_structured_answer" });
  });
});

describe("runStructured repair turn (#754: re-ask with field paths)", () => {
  function nonSystemRolesOf(context: TranscriptContext | undefined): string[] {
    return (context?.messages ?? []).filter((message) => message.role !== "system").map((message) => message.role);
  }

  function userTextsOf(context: TranscriptContext | UserMessage): string[] {
    const messages: UserMessage[] =
      "messages" in context
        ? context.messages.filter((message): message is UserMessage => message.role === "user")
        : [context];
    return messages.map((message) =>
      typeof message.content === "string"
        ? message.content
        : message.content
            .flatMap((part) => (part.type === "text" && typeof part.text === "string" ? [part.text] : []))
            .join(""),
    );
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
    expect(nonSystemRolesOf(contexts[0])).toEqual(["user"]);
    const sequence = contexts.at(1)?.messages.map((message) =>
      message.role === "toolResult"
        ? {
            role: message.role,
            toolCallId: message.toolCallId,
            toolName: message.toolName,
            isError: message.isError,
            text: message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join(""),
          }
        : { role: message.role, toolCallId: undefined, toolName: undefined, isError: undefined, text: undefined },
    );
    expect(sequence?.map((entry) => entry.role)).toEqual(["system", "user", "assistant", "toolResult", "user"]);
    expect(sequence?.at(3)).toMatchObject({
      toolCallId: "call_1",
      toolName: TOOL.name,
      isError: true,
    });
    const repairText = sequence?.at(3)?.text ?? "";
    expect(repairText).toContain("rejected by validation");
    expect(repairText).toContain(`Call the ${TOOL.name} tool again`);
    expect(repairText).toContain("- value: Invalid input: expected string, received number");
  });

  it("re-asks as a user turn only when the rejected answer carried no submit tool call", async () => {
    const contexts: TranscriptContext[] = [];
    const endpoint = endpointOf(
      [doneStep(assistantOf([textOf('{"value":42}')])), doneStep(assistantOf([toolCallOf({ value: "fixed" })]))],
      contexts,
    );
    const schema = z.object({ value: z.string() });
    const result = await resultOf(endpoint, (payload) => schema.parse(payload));
    expect(result).toEqual({ kind: "ok", value: { value: "fixed" } });
    expect(nonSystemRolesOf(contexts.at(1))).toEqual(["user", "assistant", "user"]);
    const last = contexts.at(1)?.messages.at(-1);
    if (last?.role !== "user") throw new Error("repair user turn missing");
    const lastUser = userTextsOf(last).at(0) ?? "";
    expect(lastUser).toContain("rejected by validation");
    expect(lastUser).toContain("- value:");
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

  it("a negative repairRounds behaves like 0 without clamping", async () => {
    const contexts: TranscriptContext[] = [];
    const endpoint = endpointOf([doneStep(assistantOf([toolCallOf({ value: 1 })]))], contexts);
    const schema = z.object({ value: z.string() });
    const result = await resultOf(endpoint, (payload) => schema.parse(payload), -1);
    expect(result.kind).toBe("failed");
    expect(contexts).toHaveLength(1);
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

describe("schemaMismatchOf", () => {
  it("returns an existing SchemaMismatchError unchanged", () => {
    const issues: readonly SchemaIssue[] = [{ path: "value", message: "bad" }];
    const existing = new SchemaMismatchError(issues);
    expect(schemaMismatchOf(existing)).toBe(existing);
  });

  it("wraps structurally zod-shaped errors in a SchemaMismatchError without depending on zod", () => {
    const mismatch = schemaMismatchOf({
      issues: [
        { path: ["a", 1, "b"], message: "bad" },
        { path: [], message: "root" },
      ],
    });
    expect(mismatch).toBeInstanceOf(SchemaMismatchError);
    expect(mismatch.issues).toEqual([
      { path: "a.1.b", message: "bad" },
      { path: "", message: "root" },
    ]);
  });

  it("drops malformed issue entries and falls back when none survive", () => {
    expect(schemaMismatchOf({ issues: [null, 7, { message: "no path is fine" }, { path: ["x"] }] }).issues).toEqual([
      { path: "", message: "no path is fine" },
    ]);
    expect(schemaMismatchOf({ issues: [] }).issues).toEqual([{ path: "", message: "payload_failed_validation" }]);
    expect(schemaMismatchOf(undefined).issues).toEqual([{ path: "", message: "payload_failed_validation" }]);
  });
});
