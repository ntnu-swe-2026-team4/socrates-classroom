import { z } from "zod";
import type { Op } from "@earendil-works/chord/delta";
import type { ConversationView, Cursor, EntryRecord, Page } from "@earendil-works/pi-durable";
import { CONCLUSION_KINDS } from "./conclusion";

export const SOCRATES_WS_PROTOCOL = "socrates.v2";
export const WS_PROTOCOL_MISMATCH_CLOSE = 4002;
export const WS_PROTOCOL_MISMATCH_REASON = "protocol_version_mismatch";

export const WS_SHARED_ERROR_CODES = ["unknown_method", "invalid_params", "protocol_error", "internal_error"] as const;
export type WsSharedErrorCode = (typeof WS_SHARED_ERROR_CODES)[number];

export const WsEntryIdSchema = z.number().int().safe();

const WsSubmitParamsSchema = z.object({
  input: z.string().trim().min(1).max(2000),
  operationId: z.string().min(1).optional(),
});
const WsEntriesParamsSchema = z.object({
  query: z.object({
    minEntryId: WsEntryIdSchema.optional(),
    maxEntryId: WsEntryIdSchema.optional(),
    order: z.enum(["ascending", "descending"]).optional(),
  }),
  limit: z.number().int().min(1).max(100),
});
const WsBtwParamsSchema = z.object({ session: z.string().min(1).optional() });
const WsAbortParamsSchema = z.object({});
const WsWatchParamsSchema = z.object({ from: WsEntryIdSchema.optional() });
const WsConcludeParamsSchema = z.object({});

const WsSubmitValueSchema = z.object({ operationId: z.string(), session: z.string() });
export const WsEntriesValueSchema = z.custom<Page<EntryRecord, Cursor>>(isPage);
const WsBtwValueSchema = z.object({ session: z.string() });
const WsAbortValueSchema = z.object({ aborted: z.boolean() });
const WsWatchValueSchema = z.null();
const WsConcludeValueSchema = z.object({ concluded: z.boolean() });

/** Runtime-guarded host transcript view (`@earendil-works/pi-durable`). */
export const WsConversationViewSchema = z.custom<ConversationView>(isConversationView);
/** Runtime-guarded chord delta op (`@earendil-works/chord`). */
export const WsOpSchema = z.custom<Op>(isOp);

export const WsMethods = {
  submit: {
    params: WsSubmitParamsSchema,
    value: WsSubmitValueSchema,
    errors: [
      "ConversationBusy",
      "ActivityFinished",
      "SubmitForbidden",
      "no_available_model",
      "DialogueConcluded",
    ] as const,
  },
  entries: { params: WsEntriesParamsSchema, value: WsEntriesValueSchema, errors: [] as const },
  btw: {
    params: WsBtwParamsSchema,
    value: WsBtwValueSchema,
    errors: ["NothingToFork", "UnknownSession", "SubmitForbidden", "DialogueConcluded"] as const,
  },
  abort: { params: WsAbortParamsSchema, value: WsAbortValueSchema, errors: [] as const },
  watch: { params: WsWatchParamsSchema, value: WsWatchValueSchema, errors: [] as const },
  conclude: {
    params: WsConcludeParamsSchema,
    value: WsConcludeValueSchema,
    errors: ["SubmitForbidden", "NoConclusionProposal", "DialogueConcluded"] as const,
  },
} as const;

export type WsMethod = keyof typeof WsMethods;
export type WsParams<M extends WsMethod> = z.infer<(typeof WsMethods)[M]["params"]>;
export type WsValue<M extends WsMethod> = z.infer<(typeof WsMethods)[M]["value"]>;
export type WsResult<M extends WsMethod> = WsValue<M>;
export type WsMethodErrorCode<M extends WsMethod> = (typeof WsMethods)[M]["errors"][number];
export type WsErrorCode = WsSharedErrorCode | { [M in WsMethod]: WsMethodErrorCode<M> }[WsMethod];

export const WS_ERROR_CODES: ReadonlySet<string> = new Set<string>([
  ...WS_SHARED_ERROR_CODES,
  ...Object.values(WsMethods).flatMap((method) => method.errors),
]);

export const WsRequestFrameSchema = z.discriminatedUnion("method", [
  z.object({ id: z.string().min(1), method: z.literal("submit"), params: WsSubmitParamsSchema }),
  z.object({ id: z.string().min(1), method: z.literal("entries"), params: WsEntriesParamsSchema }),
  z.object({ id: z.string().min(1), method: z.literal("btw"), params: WsBtwParamsSchema }),
  z.object({ id: z.string().min(1), method: z.literal("abort"), params: WsAbortParamsSchema }),
  z.object({ id: z.string().min(1), method: z.literal("watch"), params: WsWatchParamsSchema }),
  z.object({ id: z.string().min(1), method: z.literal("conclude"), params: WsConcludeParamsSchema }),
]);
export type WsRequestFrame = z.infer<typeof WsRequestFrameSchema>;

export function wsRequest<M extends WsMethod>(id: string, method: M, params: WsParams<M>): WsRequestFrame {
  return WsRequestFrameSchema.parse({ id, method, params });
}

export type WsRequestIssue =
  | { readonly kind: "malformed"; readonly message: string }
  | { readonly kind: "unknown_method"; readonly id: string; readonly method: string }
  | { readonly kind: "invalid_params"; readonly id: string; readonly method: WsMethod; readonly message: string };

export type WsRequestParseResult =
  | { readonly ok: true; readonly request: WsRequestFrame }
  | { readonly ok: false; readonly issue: WsRequestIssue };

export function parseWsRequest(raw: string): WsRequestParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, issue: { kind: "malformed", message: "Malformed JSON" } };
  }
  const result = WsRequestFrameSchema.safeParse(parsed);
  if (result.success) return { ok: true, request: result.data };
  if (!isRecord(parsed)) {
    return { ok: false, issue: { kind: "malformed", message: "Frame is not an object" } };
  }
  const id = typeof parsed.id === "string" && parsed.id.length > 0 ? parsed.id : undefined;
  const method = typeof parsed.method === "string" ? parsed.method : undefined;
  if (id === undefined || method === undefined) {
    return { ok: false, issue: { kind: "malformed", message: "Frame is missing id or method" } };
  }
  if (!isWsMethod(method)) return { ok: false, issue: { kind: "unknown_method", id, method } };
  return {
    ok: false,
    issue: {
      kind: "invalid_params",
      id,
      method,
      message: result.error.issues[0]?.message ?? "Invalid params",
    },
  };
}

const WS_ERROR_CODE_UNION = [
  ...WS_SHARED_ERROR_CODES,
  ...Object.values(WsMethods).flatMap((method) => method.errors),
] as WsErrorCode[];
const WsErrorSchema = z.object({ code: z.enum(WS_ERROR_CODE_UNION), message: z.string() });

const WsOkResponseSchema = z.discriminatedUnion("method", [
  z.object({
    type: z.literal("response"),
    id: z.string(),
    ok: z.literal(true),
    method: z.literal("submit"),
    value: WsSubmitValueSchema,
  }),
  z.object({
    type: z.literal("response"),
    id: z.string(),
    ok: z.literal(true),
    method: z.literal("entries"),
    value: WsEntriesValueSchema,
  }),
  z.object({
    type: z.literal("response"),
    id: z.string(),
    ok: z.literal(true),
    method: z.literal("btw"),
    value: WsBtwValueSchema,
  }),
  z.object({
    type: z.literal("response"),
    id: z.string(),
    ok: z.literal(true),
    method: z.literal("abort"),
    value: WsAbortValueSchema,
  }),
  z.object({
    type: z.literal("response"),
    id: z.string(),
    ok: z.literal(true),
    method: z.literal("watch"),
    value: WsWatchValueSchema,
  }),
  z.object({
    type: z.literal("response"),
    id: z.string(),
    ok: z.literal(true),
    method: z.literal("conclude"),
    value: WsConcludeValueSchema,
  }),
]);

const WsErrorResponseSchema = z.object({
  type: z.literal("response"),
  id: z.string(),
  ok: z.literal(false),
  error: WsErrorSchema,
});

export const WsSettledOutcomeSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("done"), text: z.string() }),
  z.object({ status: z.literal("unanswered"), reason: z.string() }),
  z.object({ status: z.literal("aborted") }),
]);
export type WsSettledOutcome = z.infer<typeof WsSettledOutcomeSchema>;

const WsEventSchema = z.discriminatedUnion("event", [
  z.object({
    type: z.literal("event"),
    event: z.literal("hello"),
    protocol: z.literal(SOCRATES_WS_PROTOCOL),
    tools: z.array(z.object({ name: z.string(), description: z.string() })),
    conclusion: z.enum(CONCLUSION_KINDS),
  }),
  z.object({
    type: z.literal("event"),
    event: z.literal("view"),
    /** Per-watch frame sequence; a fresh watch stream restarts at 0. */
    seq: z.number().int().nonnegative(),
    /** Newest entry id of the view (entries.at(-1)?.id ?? before ?? 0), the resync cursor. */
    cursor: z.number().int().nonnegative(),
    view: WsConversationViewSchema,
  }),
  z
    .object({
      type: z.literal("event"),
      event: z.literal("ops"),
      /** Inclusive start of this batch's frame-sequence range; MUST equal the client's local seq. */
      from: z.number().int().nonnegative(),
      /** Exclusive end of the range; the schema enforces to > from. */
      to: z.number().int().nonnegative(),
      cursor: z.number().int().nonnegative(),
      ops: z.array(WsOpSchema),
    })
    .check((payload) => {
      if (payload.value.to <= payload.value.from) {
        payload.issues.push({
          code: "custom",
          input: payload.value,
          message: "ops range must be non-empty (to > from)",
        });
      }
    }),
  z.object({
    type: z.literal("event"),
    event: z.literal("settled"),
    operationId: z.string(),
    session: z.string(),
    outcome: WsSettledOutcomeSchema,
  }),
  z.object({ type: z.literal("event"), event: z.literal("run_failed"), code: z.literal("llm_unavailable") }),
  z.object({ type: z.literal("event"), event: z.literal("protocol_error"), message: z.string() }),
]);

export const WsServerMessageSchema = z.union([WsOkResponseSchema, WsErrorResponseSchema, WsEventSchema]);
export type ServerMessage = z.infer<typeof WsServerMessageSchema>;
export type WsOkResponse = Extract<ServerMessage, { type: "response"; ok: true }>;
export type WsErrorResponse = Extract<ServerMessage, { type: "response"; ok: false }>;
export type WsServerEvent = Extract<ServerMessage, { type: "event" }>;

export function parseServerMessage(raw: string): ServerMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = WsServerMessageSchema.safeParse(parsed);
  return result.success ? result.data : null;
}

export function requestedProtocols(request: Request): Set<string> {
  const header = request.headers.get("Sec-WebSocket-Protocol");
  const protocols = new Set<string>();
  if (header === null) return protocols;
  for (const token of header.split(",")) protocols.add(token.trim());
  return protocols;
}

export class WsCallError extends Error {
  constructor(
    readonly code: WsErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "WsCallError";
  }
}

type WsPendingEntry = {
  readonly method: WsMethod;
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: WsCallError) => void;
};

export class WsPendingCalls {
  readonly #pending = new Map<string, WsPendingEntry>();

  get size(): number {
    return this.#pending.size;
  }

  call<M extends WsMethod>(method: M, params: WsParams<M>, send: (frame: string) => boolean): Promise<WsValue<M>> {
    return new Promise<WsValue<M>>((resolve, reject) => {
      const id = crypto.randomUUID();
      if (!send(JSON.stringify(wsRequest(id, method, params)))) {
        reject(new WsCallError("internal_error", "socket closed"));
        return;
      }
      const settle = (value: unknown) => resolve(value as WsValue<M>);
      this.#pending.set(id, { method, resolve: settle, reject });
    });
  }

  settle(frame: ServerMessage): boolean {
    if (frame.type !== "response") return false;
    const entry = this.#pending.get(frame.id);
    if (entry === undefined) return false;
    this.#pending.delete(frame.id);
    if (!frame.ok) {
      entry.reject(new WsCallError(frame.error.code, frame.error.message));
      return true;
    }
    if (frame.method !== entry.method) {
      entry.reject(new WsCallError("protocol_error", `response method mismatch for ${frame.id}`));
      return true;
    }
    entry.resolve(frame.value);
    return true;
  }

  failAll(message: string): void {
    for (const entry of this.#pending.values()) entry.reject(new WsCallError("internal_error", message));
    this.#pending.clear();
  }
}

export type WsHandlerOf<M extends WsMethod> = (params: WsParams<M>) => Promise<WsValue<M>> | WsValue<M>;
export type WsMethodHandlers = { readonly [M in WsMethod]: WsHandlerOf<M> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWsMethod(value: string): value is WsMethod {
  // Object.hasOwn, not `in`: inherited prototype keys ("constructor",
  // "toString") must not classify as WS methods.
  return Object.hasOwn(WsMethods, value);
}

function isConversationView(value: unknown): value is ConversationView {
  return isRecord(value) && Array.isArray(value.entries);
}

function isOp(value: unknown): value is Op {
  return Array.isArray(value) && value.length >= 2 && typeof value[0] === "string";
}

function isPage(value: unknown): value is Page<EntryRecord, Cursor> {
  return isRecord(value) && Array.isArray(value.items);
}
