import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { z } from "zod";
import { buildOpenapi } from "../src/orpc/spec";
import {
  SOCRATES_WS_PROTOCOL,
  WS_ERROR_CODES,
  WS_PROTOCOL_MISMATCH_CLOSE,
  WS_SHARED_ERROR_CODES,
  WsConversationViewSchema,
  WsEntriesValueSchema,
  WsMethods,
  WsOpSchema,
  WsServerMessageSchema,
  type WsMethod,
} from "../src/ws";

const REPO_ROOT = process.env.SOCRATES_REPO_ROOT ?? process.cwd();
const OPENAPI_PATH = resolve(REPO_ROOT, "packages/contract/specs/openapi.json");
const ASYNCAPI_PATH = resolve(REPO_ROOT, "packages/contract/specs/asyncapi.json");

type JsonSchema = Record<string, unknown>;

const COMPONENT_PREFIX = "#/components/schemas/";

const PLACEHOLDER_SCHEMAS = new Map<z.ZodType, JsonSchema>();

const entryRecordSchema: JsonSchema = {
  type: "object",
  required: ["id", "conversationId", "kind"],
  properties: {
    id: { type: "string", description: "Entry id (`e_<n>`)" },
    conversationId: { type: "string", description: "Owning conversation id (`c_<n>`)" },
    kind: { type: "string", description: "Application entry discriminator (e.g. `pi.user`, `pi.assistant`)" },
    model: { type: "array", items: {}, description: "Model-facing messages" },
    data: { description: "Application JSON payload" },
    head: { type: "string", description: "First entry of the active context selected by this entry" },
    edits: { type: "array", items: {}, description: "Context-only overrides of earlier entries" },
    byTaskId: { type: "string", description: "Task that appended this entry" },
  },
  additionalProperties: true,
};

const conversationViewSchema: JsonSchema = {
  type: "object",
  required: ["conversation", "entries"],
  properties: {
    conversation: { type: "object", description: "Conversation record (identity, ancestry, ownership)" },
    entries: {
      type: "array",
      items: { $ref: `${COMPONENT_PREFIX}WsEntryRecord` },
      description: "Transcript window in entry-id order",
    },
    before: {
      type: "string",
      description: "Entry id just before the window; absent when the window starts the transcript",
    },
  },
  additionalProperties: true,
};

const pageSchema: JsonSchema = {
  type: "object",
  required: ["items"],
  properties: {
    items: { type: "array", items: { $ref: `${COMPONENT_PREFIX}WsEntryRecord` } },
    next: { type: "object", description: "Backend-owned JSON continuation cursor", additionalProperties: true },
  },
  additionalProperties: false,
};

const wsOpSchema: JsonSchema = {
  type: "array",
  minItems: 2,
  prefixItems: [{ type: "string", enum: ["r", "s", "d", "a", "t", "p", "m"], description: "Chord delta op code" }],
  items: {},
  description:
    "Chord delta op over the conversation view (r=replace, s=set, d=delete, a=append, t=truncate, p=patch, m=move)",
};

PLACEHOLDER_SCHEMAS.set(WsEntriesValueSchema, pageSchema);
PLACEHOLDER_SCHEMAS.set(WsConversationViewSchema, conversationViewSchema);
PLACEHOLDER_SCHEMAS.set(WsOpSchema, wsOpSchema);

function toJSONSchema(schema: z.ZodType, _isRoot: boolean): JsonSchema {
  const replace = (node: JsonSchema, replacement: JsonSchema) => {
    for (const key of Object.keys(node)) delete node[key];
    Object.assign(node, replacement);
  };
  const out = z.toJSONSchema(schema, {
    io: "output",
    unrepresentable: "any",
    override: (ctx: { zodSchema: z.ZodType; jsonSchema: JsonSchema }) => {
      const placeholder = PLACEHOLDER_SCHEMAS.get(ctx.zodSchema);
      if (placeholder) replace(ctx.jsonSchema, placeholder);
    },
  }) as JsonSchema;
  delete out.$defs;
  delete out.$schema;
  return out;
}

function stableStringify(value: unknown): string {
  return `${JSON.stringify(
    value,
    (_key, node) => {
      if (node === null || typeof node !== "object" || Array.isArray(node)) return node;
      return Object.fromEntries(
        Object.entries(node as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      );
    },
    2,
  )}\n`;
}

const WS_ENTRY_RECORD = "WsEntryRecord";

function eventVariants(): Array<{ event: string; schema: z.ZodType }> {
  const [, , events] = WsServerMessageSchema.options as [z.ZodType, z.ZodType, z.ZodType];
  const union = (events as unknown as { options: readonly z.ZodType[] }).options;
  if (!union) throw new Error("WsServerMessageSchema third option is not a union");
  return union.map((variant) => {
    const literal = (variant as unknown as { shape?: Record<string, z.ZodType> }).shape?.event;
    const values = (literal as unknown as { def?: { values?: readonly unknown[] } }).def?.values;
    const value = values?.[0];
    if (typeof value !== "string") throw new Error("Ws event variant without an `event` literal");
    return { event: value, schema: variant };
  });
}

function buildAsyncapi(): Record<string, unknown> {
  const schemas: Record<string, JsonSchema> = {};
  const messages: Record<string, JsonSchema> = {};
  const message = (name: string, title: string, summary: string, payload: JsonSchema) => {
    schemas[name] = payload;
    messages[name] = {
      name,
      title,
      summary,
      contentType: "application/json",
      payload: { $ref: `${COMPONENT_PREFIX}${name}` },
    };
  };

  const methods = Object.keys(WsMethods) as WsMethod[];
  for (const method of methods) {
    const spec = WsMethods[method];
    message(
      `ws.request.${method}`,
      `${method} request`,
      `Client request frame \`{ id, method: "${method}", params }\``,
      toJSONSchema(z.object({ id: z.string().min(1), method: z.literal(method), params: spec.params }), false),
    );
    message(
      `ws.reply.${method}`,
      `${method} reply`,
      `Successful response frame \`{ type: "response", id, ok: true, method: "${method}", value }\``,
      toJSONSchema(
        z.object({
          type: z.literal("response"),
          id: z.string(),
          ok: z.literal(true),
          method: z.literal(method),
          value: spec.value,
        }),
        false,
      ),
    );
  }

  const allErrorCodes = [...WS_SHARED_ERROR_CODES, ...Object.values(WsMethods).flatMap((m) => [...m.errors])];
  message(
    "ws.reply.error",
    "error reply",
    'Failed response frame `{ type: "response", id, ok: false, error: { code, message } }`',
    toJSONSchema(
      z.object({
        type: z.literal("response"),
        id: z.string(),
        ok: z.literal(false),
        error: z.object({ code: z.enum(allErrorCodes as [string, ...string[]]), message: z.string() }),
      }),
      false,
    ),
  );

  schemas[WS_ENTRY_RECORD] = entryRecordSchema;
  for (const { event, schema } of eventVariants()) {
    message(
      `ws.event.${event}`,
      `${event} event`,
      `Server push frame \`{ type: "event", event: "${event}", … }\``,
      toJSONSchema(schema, false),
    );
  }

  const requestMessages = methods.map((method) => ({ $ref: `#/components/messages/ws.request.${method}` }));
  const replyMessages = [
    ...methods.map((method) => ({ $ref: `#/components/messages/ws.reply.${method}` })),
    { $ref: "#/components/messages/ws.reply.error" },
  ];
  const eventMessages = eventVariants().map(({ event }) => ({ $ref: `#/components/messages/ws.event.${event}` }));

  const channel = (address: string, purpose: string) => ({
    address,
    messages: [...requestMessages, ...replyMessages, ...eventMessages].map((ref) => ({ $ref: ref.$ref })),
    description: `WebSocket transcript channel (${purpose}); subprotocol \`${SOCRATES_WS_PROTOCOL}\`; protocol mismatch closes with ${WS_PROTOCOL_MISMATCH_CLOSE}.`,
    bindings: { ws: { method: "GET", query: { type: "object", additionalProperties: true } } },
  });

  const operations: Record<string, JsonSchema> = {};
  for (const channelName of ["chat", "solo-chat"]) {
    const ref = { $ref: `#/channels/${channelName}` };
    operations[`${channelName}.request`] = {
      action: "send",
      channel: ref,
      messages: requestMessages,
      title: "Client → server requests",
      summary: "Request/reply frames: one outstanding `id` per call, replies correlate by `id`.",
    };
    operations[`${channelName}.reply`] = {
      action: "receive",
      channel: ref,
      messages: replyMessages,
      title: "Server → client replies",
      summary: "`ok: true` carries the method's `value`; `ok: false` carries a typed error code.",
    };
    operations[`${channelName}.events`] = {
      action: "receive",
      channel: ref,
      messages: eventMessages,
      title: "Server → client events",
      summary:
        "`view`/`ops` carry per-watch frame `seq`/`from`/`to` sync semantics: a fresh `watch` restarts `seq` at 0, " +
        "`ops.from` must equal the client's local seq and the range is non-empty (`to > from`); `cursor` is the resync watermark.",
    };
  }

  return {
    asyncapi: "3.0.0",
    info: {
      title: "Socrates Classroom WebSocket Protocol",
      version: "2.0.0",
      summary: "Auto-generated structural SSOT for the `socrates.v2` WebSocket dialogue protocol",
      description:
        "Generated from the Zod schemas in `packages/contract/src/ws.ts` via Zod 4 `z.toJSONSchema()`. " +
        "The client connects with subprotocol `" +
        SOCRATES_WS_PROTOCOL +
        "`; a mismatch closes the socket with code " +
        String(WS_PROTOCOL_MISMATCH_CLOSE) +
        " (reason `" +
        "protocol_version_mismatch" +
        "`). Error codes: " +
        [...WS_ERROR_CODES].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).join(", ") +
        ". FSM, resync, and lifecycle invariants live in `packages/contract/src/ws-client-fsm.ts` and `packages/dialogue/src/ws/protocol.ts`.",
    },
    servers: {
      sameOrigin: {
        host: "same-origin",
        protocol: "wss",
        description: "Served by the same Worker at `/agents/*` (ws over https in production, ws over http in dev)",
      },
    },
    channels: {
      chat: channel("/agents/chat/{name}", "classroom live/test dialogue thread"),
      "solo-chat": channel("/agents/solo-chat/{name}", "solo dialogue thread"),
    },
    operations,
    components: { schemas, messages },
  };
}

function validateRefs(doc: unknown, label: string): void {
  const pointers = new Map<string, unknown>();
  const index = (node: unknown, base: string): void => {
    if (Array.isArray(node)) {
      node.forEach((item, i) => {
        index(item, `${base}/${i}`);
      });
      return;
    }
    if (node === null || typeof node !== "object") return;
    if (base !== "") pointers.set(base, node);
    for (const [key, value] of Object.entries(node)) index(value, base === "" ? key : `${base}/${key}`);
  };
  index(doc, "");
  const resolveRef = (ref: string): unknown => {
    if (!ref.startsWith("#/")) throw new Error(`${label}: non-local $ref ${ref}`);
    const target = pointers.get(decodeURIComponent(ref.slice(2)));
    if (target === undefined) throw new Error(`${label}: unresolvable $ref ${ref}`);
    return target;
  };
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (node === null || typeof node !== "object") return;
    for (const [key, value] of Object.entries(node)) {
      if (key === "$ref" && typeof value === "string") resolveRef(value);
      else walk(value);
    }
  };
  walk(doc);
  if (doc !== null && typeof doc === "object") {
    const components = Reflect.get(doc, "components");
    const schemas = components !== null && typeof components === "object" ? Reflect.get(components, "schemas") : null;
    if (schemas !== null && typeof schemas === "object") {
      for (const [name, schema] of Object.entries(schemas)) {
        if (
          schema !== null &&
          typeof schema === "object" &&
          Reflect.get(schema, "$ref") === `${COMPONENT_PREFIX}${name}`
        ) {
          throw new Error(`${label}: component schema ${name} is an empty self-reference`);
        }
      }
    }
  }
  const roundTripped = JSON.parse(JSON.stringify(doc)) as unknown;
  if (stableStringify(roundTripped) !== stableStringify(doc)) {
    throw new Error(`${label}: serialization is not stable`);
  }
}

async function main(argv: readonly string[]): Promise<void> {
  const command = argv[2] ?? "check";
  const openapi = await buildOpenapi();
  const asyncapi = buildAsyncapi();
  validateRefs(openapi, "openapi.json");
  validateRefs(asyncapi, "asyncapi.json");
  const openapiText = stableStringify(openapi);
  const asyncapiText = stableStringify(asyncapi);

  if (command === "gen") {
    mkdirSync(dirname(OPENAPI_PATH), { recursive: true });
    writeFileSync(OPENAPI_PATH, openapiText);
    writeFileSync(ASYNCAPI_PATH, asyncapiText);
    console.log(`generated ${OPENAPI_PATH} (${openapiText.length} bytes)`);
    console.log(`generated ${ASYNCAPI_PATH} (${asyncapiText.length} bytes)`);
    return;
  }
  if (command !== "check") throw new Error(`unknown command: ${command}`);
  const drift: string[] = [];
  for (const [path, text] of [
    [OPENAPI_PATH, openapiText],
    [ASYNCAPI_PATH, asyncapiText],
  ] as const) {
    let actual: string;
    try {
      actual = stableStringify(JSON.parse(readFileSync(path, "utf8")) as unknown);
    } catch (error) {
      drift.push(`${path}: unreadable or invalid JSON (${error instanceof Error ? error.message : String(error)})`);
      continue;
    }
    if (actual !== text) {
      drift.push(`${path}: committed file differs from generated output — run \`pnpm specs:gen\` and commit`);
    }
  }
  if (drift.length > 0) {
    console.error(`[specs:check] spec drift detected:\n${drift.join("\n")}`);
    process.exit(1);
  }
  console.log("[specs:check] OpenAPI and AsyncAPI documents are in sync with the contract source");
}

export { buildAsyncapi, main, stableStringify, validateRefs };
