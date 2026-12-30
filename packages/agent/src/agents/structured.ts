import {
  normalizeContext,
  type AssistantMessage,
  type Message,
  type ModelThinkingLevel,
  type ThinkingLevel,
  type Tool,
  type ToolCall,
  type ToolResultMessage,
  type UserMessage,
} from "@earendil-works/pi-ai";
import {
  ProviderStallError,
  type LlmEndpoint,
  type LlmStreamSettlement,
  type LlmTrafficClass,
} from "@socrates/gateway/endpoint/contract";
import { classifyFailure, type FailureClass } from "@socrates/gateway/gateway/failure-class";

export type StructuredFailureReason =
  "stream_error" | "stream_aborted" | "no_answer" | "no_structured_answer" | "invalid_payload";

export interface StructuredFailureUpstream {
  readonly provider?: string;
  readonly model?: string;
  readonly errorCode?: string;
  readonly status?: number;
  readonly failureClass: FailureClass;
}

export interface StructuredCallDiagnosticOptions {
  readonly onUpstreamFailure?: (upstream: StructuredFailureUpstream) => void;
}

export interface SchemaIssue {
  readonly path: string;
  readonly message: string;
}

export class SchemaMismatchError extends Error {
  readonly issues: readonly SchemaIssue[];

  constructor(issues: readonly SchemaIssue[]) {
    super("schema_mismatch");
    this.name = "SchemaMismatchError";
    this.issues = issues;
  }
}

export function schemaMismatchOf(error: unknown): SchemaMismatchError {
  if (error instanceof SchemaMismatchError) return error;
  const raw = typeof error === "object" && error !== null ? Reflect.get(error, "issues") : undefined;
  if (Array.isArray(raw)) {
    const mapped = raw.flatMap((issue): SchemaIssue[] => {
      if (typeof issue !== "object" || issue === null) return [];
      const message = Reflect.get(issue, "message");
      if (typeof message !== "string" || message === "") return [];
      return [{ path: schemaPathOf(Reflect.get(issue, "path")), message }];
    });
    if (mapped.length > 0) return new SchemaMismatchError(mapped);
  }
  const message = error instanceof Error && error.message !== "" ? error.message : "payload_failed_validation";
  return new SchemaMismatchError([{ path: "", message }]);
}

function schemaPathOf(path: unknown): string {
  if (!Array.isArray(path)) return "";
  return path.map(String).join(".");
}

export type StructuredResult<T> =
  | { readonly kind: "ok"; readonly value: T }
  | { readonly kind: "failed"; readonly reason: "invalid_payload"; readonly issues: readonly SchemaIssue[] }
  | {
      readonly kind: "failed";
      readonly reason: Exclude<StructuredFailureReason, "invalid_payload">;
    };

export interface StructuredCallOptions<T> extends StructuredCallDiagnosticOptions {
  readonly endpoint: LlmEndpoint;
  readonly teacherId: string | null;
  readonly trafficClass?: LlmTrafficClass;
  readonly systemPrompt: string;
  readonly input: string;
  readonly tool: Tool;
  readonly thinkingLevel?: ModelThinkingLevel;
  readonly repairRounds?: number;
  readonly parse: (value: unknown) => T;
  readonly signal?: AbortSignal;
}

const SAFE_IDENTIFIER = /^[A-Za-z0-9@][A-Za-z0-9@/_.:-]{0,119}$/;
const SAFE_CODE = /^[A-Za-z0-9_-]{1,32}$/;
const NUMERIC_ERROR_CODE = /(?:^|[\s(:])(\d{3,5})\)?\s*:/;

function safeIdentifierOf(value: unknown): string | undefined {
  return typeof value === "string" && SAFE_IDENTIFIER.test(value) ? value : undefined;
}

function safeCodeOf(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isInteger(value)) return String(value);
  return typeof value === "string" && SAFE_CODE.test(value) ? value : undefined;
}

function upstreamFailureOf(message: AssistantMessage): StructuredFailureUpstream {
  const errorMessage = message.errorMessage ?? "";
  const provider = safeIdentifierOf(message.provider);
  let model = safeIdentifierOf(message.model);
  let errorCode: string | undefined;
  let status: number | undefined;
  for (const diagnostic of message.diagnostics ?? []) {
    const details = diagnostic.details;
    if (details !== null && typeof details === "object") {
      const detailsCode = safeCodeOf(Reflect.get(details, "code"));
      if (detailsCode !== undefined && errorCode === undefined) errorCode = detailsCode;
      const detailsModel = safeIdentifierOf(Reflect.get(details, "model"));
      if (detailsModel !== undefined) model = detailsModel;
      const detailsStatus = Reflect.get(details, "status");
      if (typeof detailsStatus === "number" && status === undefined) status = detailsStatus;
    }
    const diagnosticCode = safeCodeOf(diagnostic.error?.code);
    if (diagnosticCode !== undefined && errorCode === undefined) errorCode = diagnosticCode;
  }
  const numericCode = NUMERIC_ERROR_CODE.exec(errorMessage)?.[1];
  if (numericCode !== undefined) errorCode = numericCode;
  const failureClass = classifyFailure({ errorMessage }).failureClass;
  return {
    ...(provider === undefined ? {} : { provider }),
    ...(model === undefined ? {} : { model }),
    ...(errorCode === undefined ? {} : { errorCode }),
    ...(status === undefined ? {} : { status }),
    failureClass,
  };
}

export function issuePathLabel(path: string): string {
  return path === "" ? "(payload)" : path;
}

export function issueLinesOf(toolName: string, issues: readonly SchemaIssue[]): string {
  const lines = issues.map(({ path, message }) => `- ${issuePathLabel(path)}: ${message}`);
  return [
    `The submitted arguments were rejected by validation. Call the ${toolName} tool again with the full corrected arguments; fix exactly these fields and keep the rest valid:`,
    ...lines,
  ].join("\n");
}

function repairTurnOf(toolCall: ToolCall, issues: readonly SchemaIssue[]): Array<UserMessage | ToolResultMessage> {
  return [
    {
      role: "toolResult",
      toolCallId: toolCall.id,
      toolName: toolCall.name,
      content: [{ type: "text", text: issueLinesOf(toolCall.name, issues) }],
      isError: true,
      timestamp: Date.now(),
    },
    {
      role: "user",
      content: `Fix the rejected arguments and call the ${toolCall.name} tool again.`,
      timestamp: Date.now(),
    },
  ];
}

function userRepairTurnOf(toolName: string, issues: readonly SchemaIssue[]): UserMessage {
  return {
    role: "user",
    content: issueLinesOf(toolName, issues),
    timestamp: Date.now(),
  };
}

export async function runStructured<T>(options: StructuredCallOptions<T>): Promise<StructuredResult<T>> {
  options.signal?.throwIfAborted();
  const repairRounds = options.repairRounds ?? 1;
  const model = options.endpoint.groupOf(options.teacherId, options.trafficClass ?? "batch");
  const reasoning: ThinkingLevel | undefined =
    options.thinkingLevel === undefined || options.thinkingLevel === "off" ? undefined : options.thinkingLevel;
  let messages: Message[] = [{ role: "user", content: options.input, timestamp: Date.now() }];
  for (let round = 0; ; round += 1) {
    options.signal?.throwIfAborted();
    const context = normalizeContext({
      systemPrompt: options.systemPrompt,
      messages,
      tools: [options.tool],
    });
    let message: AssistantMessage | undefined;
    let failure: "stream_error" | "stream_aborted" | undefined;
    let upstream: StructuredFailureUpstream | undefined;
    const stream = options.endpoint.openStream(model, context, {
      reasoning,
      signal: options.signal,
    });
    let settlement: LlmStreamSettlement;
    try {
      for await (const event of stream.events) {
        if (event.type === "done") {
          message = event.message;
          upstream = upstreamFailureOf(event.message);
          break;
        }
        if (event.type === "error") {
          failure = event.reason === "aborted" ? "stream_aborted" : "stream_error";
          upstream = upstreamFailureOf(event.error);
          break;
        }
      }
    } finally {
      settlement = await stream.settled;
    }
    options.signal?.throwIfAborted();
    if (settlement.kind === "provider_stall") throw new ProviderStallError();
    if (failure) {
      if (upstream) options.onUpstreamFailure?.(upstream);
      return { kind: "failed", reason: failure };
    }
    if (message === undefined) return { kind: "failed", reason: "no_answer" };
    const payload = structuredPayloadOf(message, options.tool.name);
    if (payload === undefined) {
      if (upstream) options.onUpstreamFailure?.(upstream);
      return { kind: "failed", reason: "no_structured_answer" };
    }
    try {
      return { kind: "ok", value: options.parse(payload) };
    } catch (error) {
      const mismatch = schemaMismatchOf(error);
      if (round >= repairRounds) {
        if (upstream) options.onUpstreamFailure?.(upstream);
        return { kind: "failed", reason: "invalid_payload", issues: mismatch.issues };
      }
      const issues = mismatch.issues;
      const toolCall = message.content.find(
        (part): part is ToolCall => part.type === "toolCall" && part.name === options.tool.name,
      );
      messages = [
        ...messages,
        message,
        ...(toolCall ? repairTurnOf(toolCall, issues) : [userRepairTurnOf(options.tool.name, issues)]),
      ];
    }
  }
}

export function structuredPayloadOf(message: AssistantMessage, toolName: string): unknown {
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

export function jsonObjectOfText(content: AssistantMessage["content"]): unknown {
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
