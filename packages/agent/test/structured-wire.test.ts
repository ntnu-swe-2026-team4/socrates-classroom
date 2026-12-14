import type {
  Api,
  AssistantMessage,
  AssistantMessageEvent,
  JsonObject,
  Model,
  SimpleStreamOptions,
  TranscriptContext,
} from "@earendil-works/pi-ai";
import { hasApi } from "@earendil-works/pi-ai/models";
import { builtinModels } from "@earendil-works/pi-ai/providers/all";
import { stream as openaiCompletionsStream } from "@earendil-works/pi-ai/api/openai-completions";
import { stream as anthropicMessagesStream } from "@earendil-works/pi-ai/api/anthropic-messages";
import { describe, expect, it } from "vitest";
import { runStructured } from "../src/agents/structured";
import type { LlmEndpoint, LlmStream } from "@socrates/gateway/endpoint/contract";

const TOOL = {
  name: "submit_thing",
  description: "submit",
  parameters: { type: "object", properties: { value: { type: "string" } }, required: ["value"] },
};

const BUILTIN_MODEL = builtinModels().getModel("deepseek", "deepseek-flash");
if (!BUILTIN_MODEL) throw new Error("no builtin deepseek model");
const MODEL: Model<Api> = BUILTIN_MODEL;

function assistantToolCallOf(id: string, args: JsonObject): AssistantMessage {
  return {
    role: "assistant",
    content: [{ type: "toolCall", id, name: TOOL.name, arguments: args }],
    api: "openai-completions",
    provider: "stub",
    model: "stub",
    usage: {
      input: 1,
      output: 1,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 2,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    stopReason: "toolUse",
    timestamp: Date.now(),
  };
}

function stubEndpoint(steps: number): { endpoint: LlmEndpoint; contexts: TranscriptContext[] } {
  const contexts: TranscriptContext[] = [];
  let served = 0;
  const endpoint: LlmEndpoint = {
    models: builtinModels(),
    default: MODEL,
    faux: null,
    oneShot: null,
    groupOf: () => MODEL,
    capacityOf: async () => 1,
    openStream(_model, context): LlmStream {
      contexts.push(context);
      const rejected = served < steps;
      served += 1;
      const message = rejected
        ? assistantToolCallOf(`call_${served}`, { value: 42 })
        : assistantToolCallOf(`call_${served}`, { value: "fixed" });
      const events: AssistantMessageEvent[] = [{ type: "done", reason: "toolUse", message }];
      return {
        events: (async function* () {
          yield* events;
        })(),
        settled: Promise.resolve({ kind: "settled" }),
      };
    },
  };
  return { endpoint, contexts };
}

function fieldOf(payload: unknown, key: string): unknown {
  if (typeof payload === "object" && payload !== null && key in payload) {
    return Reflect.get(payload, key);
  }
  return undefined;
}

async function repairContextsOf(steps: number, repairRounds = 1): Promise<TranscriptContext[]> {
  const { endpoint, contexts } = stubEndpoint(steps);
  const result = await runStructured({
    endpoint,
    teacherId: null,
    systemPrompt: "system prompt",
    input: "original input",
    tool: TOOL,
    repairRounds,
    parse: (payload) => {
      const value = fieldOf(payload, "value");
      if (typeof value !== "string") throw new Error("value must be a string");
      return value;
    },
  });
  if (result.kind !== "ok") throw new Error(`expected ok, got ${JSON.stringify(result)}`);
  return contexts;
}

async function repairContextOf(steps: number, repairRounds = 1): Promise<TranscriptContext> {
  const contexts = await repairContextsOf(steps, repairRounds);
  return (
    contexts.at(1) ??
    (() => {
      throw new Error("repair context missing");
    })()
  );
}

function modelOf<TApi extends Api>(api: TApi): Model<TApi> {
  const model =
    api === "openai-completions"
      ? builtinModels().getModel("deepseek", "deepseek-flash")
      : builtinModels().getModel("anthropic", "claude-fable-5");
  if (!model || !hasApi(model, api)) throw new Error(`no builtin ${api} model`);
  return model;
}

function capturedPayloadJsonOf(
  model: Model<"openai-completions"> | Model<"anthropic-messages">,
  context: TranscriptContext,
): Promise<string> {
  return new Promise((resolve, reject) => {
    let captured: string | undefined;
    const fail = (error: unknown): void => reject(error instanceof Error ? error : new Error(String(error)));
    const options: SimpleStreamOptions = {
      apiKey: "wire-test-key",
      fetch: () => {
        throw new Error("wire-capture-only");
      },
      onPayload: (payload) => {
        captured = JSON.stringify(payload);
        return undefined;
      },
    };
    try {
      const stream =
        model.api === "openai-completions"
          ? openaiCompletionsStream(model, context, options)
          : anthropicMessagesStream(model, context, options);
      void (async () => {
        try {
          for await (const _event of stream) {
            if (captured) break;
          }
        } catch {
          if (!captured) fail(new Error("payload never captured"));
        }
        if (captured) resolve(captured);
        else fail(new Error("payload never captured"));
      })();
    } catch (error) {
      fail(error);
    }
  });
}

describe("repair turn wire conversion (#754: paired tool call/result on real provider adapters)", () => {
  it("converts to OpenAI Chat Completions wire format: tool_calls assistant followed by a matching tool message", async () => {
    const context = await repairContextOf(1);
    const payload: {
      messages: Array<{
        role: string;
        tool_calls?: Array<{ id: string; type: string; function: { name: string } }>;
        content?: unknown;
        tool_call_id?: string;
      }>;
    } = JSON.parse(await capturedPayloadJsonOf(modelOf("openai-completions"), context));
    const messages = payload.messages;
    const assistant = messages.find((message) => message.role === "assistant" && Array.isArray(message.tool_calls));
    expect(assistant).toBeDefined();
    const toolCalls = assistant?.tool_calls ?? [];
    expect(toolCalls).toHaveLength(1);
    expect(toolCalls[0]).toMatchObject({ id: "call_1", type: "function", function: { name: TOOL.name } });
    const toolResults = messages.filter((message) => message.role === "tool");
    expect(toolResults).toHaveLength(1);
    expect(toolResults[0]).toMatchObject({ role: "tool", tool_call_id: "call_1" });
    expect(String(toolResults[0]?.content)).toContain("- (payload): value must be a string");
    const roles = messages.map((message) => message.role);
    expect(roles.indexOf("tool")).toBeGreaterThan(roles.indexOf("assistant"));
  });

  it("converts to Anthropic Messages wire format: tool_use block paired with an is_error tool_result block", async () => {
    const context = await repairContextOf(1);
    const payload: {
      messages: Array<{
        role: string;
        content: Array<{
          type: string;
          id?: string;
          name?: string;
          tool_use_id?: string;
          is_error?: boolean;
          content?: unknown;
        }>;
      }>;
    } = JSON.parse(await capturedPayloadJsonOf(modelOf("anthropic-messages"), context));
    const messages = payload.messages;
    const toolUse = messages.flatMap((message) => message.content).find((block) => block.type === "tool_use");
    expect(toolUse).toMatchObject({ id: "call_1", name: TOOL.name });
    const toolResult = messages.flatMap((message) => message.content).find((block) => block.type === "tool_result");
    expect(toolResult).toMatchObject({ tool_use_id: "call_1", is_error: true });
    const resultText = JSON.stringify(toolResult?.content);
    expect(resultText).toContain("value must be a string");
  });

  it("the fully repaired conversation still converts without orphan tool calls", async () => {
    const contexts = await repairContextsOf(2, 2);
    const context =
      contexts.at(-1) ??
      (() => {
        throw new Error("final context missing");
      })();
    const payload: { messages: Array<{ role: string; tool_calls?: Array<{ id: string }>; tool_call_id?: string }> } =
      JSON.parse(await capturedPayloadJsonOf(modelOf("openai-completions"), context));
    const messages = payload.messages;
    const assistantIds = messages.flatMap((message) => message.tool_calls ?? []).map((call) => call.id);
    const resultIds = messages.filter((message) => message.role === "tool").map((message) => message.tool_call_id);
    expect(resultIds).toEqual(assistantIds);
    expect(resultIds).toEqual(["call_1", "call_2"]);
  });
});
