import {
  normalizeContext,
  type AssistantMessage,
  type ModelThinkingLevel,
  type ThinkingLevel,
  type Tool,
} from "@earendil-works/pi-ai";
import type { LlmEndpoint, LlmTrafficClass } from "@socrates/gateway/endpoint/contract";

/**
 * One structured-output call through the gateway's single exit: the model is asked to
 * answer with exactly one submit tool call (JSON-Schema constrained when the provider
 * supports it), and the call arguments are handed to the caller's parser. No harness,
 * no registry, no tool execution — the payload is read straight off the assistant
 * message.
 */
export type StructuredResult<T> =
  | { readonly kind: "ok"; readonly value: T }
  | { readonly kind: "failed"; readonly reason: string };

export interface StructuredCallOptions<T> {
  readonly endpoint: LlmEndpoint;
  readonly teacherId: string | null;
  readonly trafficClass?: LlmTrafficClass;
  readonly systemPrompt: string;
  readonly input: string;
  readonly tool: Tool;
  readonly thinkingLevel?: ModelThinkingLevel;
  /** Parses (and validates) the raw payload; throwing marks the attempt failed. */
  readonly parse: (value: unknown) => T;
  readonly signal?: AbortSignal;
}

export async function runStructured<T>(options: StructuredCallOptions<T>): Promise<StructuredResult<T>> {
  const model = options.endpoint.groupOf(options.teacherId, options.trafficClass ?? "batch");
  const context = normalizeContext({
    systemPrompt: options.systemPrompt,
    messages: [{ role: "user", content: options.input, timestamp: Date.now() }],
    tools: [options.tool],
  });
  const reasoning: ThinkingLevel | undefined =
    options.thinkingLevel === undefined || options.thinkingLevel === "off" ? undefined : options.thinkingLevel;
  let message: AssistantMessage | undefined;
  for await (const event of options.endpoint.models.streamSimple(model, context, {
    reasoning,
    signal: options.signal,
  })) {
    if (event.type === "done") {
      message = event.message;
      break;
    }
    if (event.type === "error") {
      return { kind: "failed", reason: `stream_${event.reason}:${event.error.errorMessage ?? "unknown"}` };
    }
  }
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

/** Models that ignore the submit tool sometimes answer with a fenced JSON body instead. */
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
