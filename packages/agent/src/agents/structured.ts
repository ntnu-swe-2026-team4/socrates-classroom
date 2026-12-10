import {
  normalizeContext,
  type AssistantMessage,
  type ModelThinkingLevel,
  type ThinkingLevel,
  type Tool,
} from "@earendil-works/pi-ai";
import {
  ProviderStallError,
  type LlmEndpoint,
  type LlmStreamSettlement,
  type LlmTrafficClass,
} from "@socrates/gateway/endpoint/contract";

export type StructuredFailureReason =
  | "stream_error"
  | "stream_aborted"
  | "no_answer"
  | "no_structured_answer"
  | "invalid_payload";

export type StructuredResult<T> =
  | { readonly kind: "ok"; readonly value: T }
  | { readonly kind: "failed"; readonly reason: StructuredFailureReason };

export interface StructuredCallOptions<T> {
  readonly endpoint: LlmEndpoint;
  readonly teacherId: string | null;
  readonly trafficClass?: LlmTrafficClass;
  readonly systemPrompt: string;
  readonly input: string;
  readonly tool: Tool;
  readonly thinkingLevel?: ModelThinkingLevel;
  readonly parse: (value: unknown) => T;
  readonly signal?: AbortSignal;
}

export async function runStructured<T>(options: StructuredCallOptions<T>): Promise<StructuredResult<T>> {
  options.signal?.throwIfAborted();
  const model = options.endpoint.groupOf(options.teacherId, options.trafficClass ?? "batch");
  const context = normalizeContext({
    systemPrompt: options.systemPrompt,
    messages: [{ role: "user", content: options.input, timestamp: Date.now() }],
    tools: [options.tool],
  });
  const reasoning: ThinkingLevel | undefined =
    options.thinkingLevel === undefined || options.thinkingLevel === "off" ? undefined : options.thinkingLevel;
  let message: AssistantMessage | undefined;
  let failure: StructuredFailureReason | undefined;
  const stream = options.endpoint.openStream(model, context, {
    reasoning,
    signal: options.signal,
  });
  let settlement: LlmStreamSettlement;
  try {
    for await (const event of stream.events) {
      if (event.type === "done") {
        message = event.message;
        break;
      }
      if (event.type === "error") {
        failure = event.reason === "aborted" ? "stream_aborted" : "stream_error";
        break;
      }
    }
  } finally {
    settlement = await stream.settled;
  }
  options.signal?.throwIfAborted();
  if (settlement.kind === "provider_stall") throw new ProviderStallError();
  if (failure) return { kind: "failed", reason: failure };
  if (message === undefined) return { kind: "failed", reason: "no_answer" };
  const payload = structuredPayloadOf(message, options.tool.name);
  if (payload === undefined) return { kind: "failed", reason: "no_structured_answer" };
  try {
    return { kind: "ok", value: options.parse(payload) };
  } catch {
    return { kind: "failed", reason: "invalid_payload" };
  }
}

function structuredPayloadOf(message: AssistantMessage, toolName: string): unknown {
  for (const part of message.content) {
    if (part.type !== "toolCall" || part.name !== toolName) continue;
    const args: unknown = part.arguments;
    if (args !== null && typeof args === "object") return args;
    if (typeof args === "string") {
      try {
        return JSON.parse(args);
      } catch {
        return undefined;
      }
    }
  }
  return jsonObjectOfText(message.content);
}

function jsonObjectOfText(content: AssistantMessage["content"]): unknown {
  const text = content
    .map((part) => (part.type === "text" ? (part.text ?? "") : ""))
    .join("")
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return undefined;
  }
}
