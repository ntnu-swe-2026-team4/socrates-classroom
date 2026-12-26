import { parseWsRequest, SOCRATES_WS_PROTOCOL, type ServerMessage, type WsRequestFrame } from "@socrates/contract";
import { REST_ROUTES, apiRouteResponseSchema, matchApiRoute } from "@socrates/contract/orpc";
import type { ConversationId, ConversationView, EntryId, EntryRecord, JsonObject } from "@earendil-works/pi-durable";
import type { Op } from "@earendil-works/chord/delta";

export const entryIdOf = (value: number): EntryId => value as EntryId;
export const conversationIdOf = (value: string): ConversationId => Number(value) as ConversationId;

export function must<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`missing: ${what}`);
  return value;
}

export function fetchUrl(input: RequestInfo | URL): string {
  const url = input instanceof Request ? input.url : String(input);
  return new URL(url, "http://localhost").pathname + new URL(url, "http://localhost").search;
}

export function fetchPath(input: RequestInfo | URL): string {
  const url = input instanceof Request ? input.url : String(input);
  return new URL(url, "http://localhost").pathname;
}

export async function fetchInit(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<{ method: string; body: string; json: unknown }> {
  if (input instanceof Request) {
    const raw = await input.arrayBuffer();
    const text = new TextDecoder().decode(raw);
    const contentType = input.headers.get("Content-Type") ?? "";
    const json = contentType.includes("application/json") && text ? JSON.parse(text) : undefined;
    return { method: input.method, body: text, json };
  }
  const raw = init?.body;
  const text =
    typeof raw === "string"
      ? raw
      : raw instanceof ArrayBuffer
        ? new TextDecoder().decode(raw)
        : raw instanceof Uint8Array
          ? new TextDecoder().decode(raw)
          : "";
  return { method: init?.method ?? "GET", body: text, json: text ? JSON.parse(text) : undefined };
}

export const isApiPath = (path: string): boolean => {
  const pathname = path.split("?")[0] ?? path;
  if (pathname === "/api" || pathname.startsWith("/api")) return true;
  return REST_ROUTES.some((route) => matchApiRoute(route.method, path) !== undefined);
};

export function fetchMockOf(
  respond: (url: URL, init: RequestInit) => Response | Promise<Response>,
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  return async (input, init) => {
    const url = new URL(fetchUrl(input), "http://localhost");
    const resolved = await fetchInit(input, init);
    const headers = input instanceof Request ? Object.fromEntries(input.headers) : init?.headers;
    const response = await respond(url, { method: resolved.method, body: resolved.body, headers });
    const path = fetchUrl(input);
    return isApiPath(path) ? validateMockResponse(path, { method: resolved.method }, response) : response;
  };
}

export type MockApiHandler = (input: RequestInfo | URL, init?: RequestInit) => Response | Promise<Response>;

export interface MockDriftRecord {
  readonly method: string;
  readonly path: string;
  readonly status: number;
  readonly detail: string;
}

const mockDrifts: MockDriftRecord[] = [];

export function takeMockDrifts(): readonly MockDriftRecord[] {
  return mockDrifts.splice(0, mockDrifts.length);
}

export function assertNoMockDrifts(): void {
  const drifts = takeMockDrifts();
  if (drifts.length === 0) return;
  const lines = drifts.map(
    (item) =>
      `mock ${item.method.toUpperCase()} ${item.path} -> ${item.status} drifted from the HTTP contract: ${item.detail}`,
  );
  throw new Error(
    `contract mock validation rejected ${drifts.length} response(s) the test did not expect:\n${lines.join("\n")}`,
  );
}

function drift(method: string, path: string, status: number, detail: string): Error {
  mockDrifts.push({ method, path, status, detail });
  return new Error(`mock ${method.toUpperCase()} ${path} -> ${status} drifted from the HTTP contract: ${detail}`);
}

export async function validateMockResponse(path: string, init: RequestInit, response: Response): Promise<Response> {
  const method = init.method ?? "GET";
  const route = matchApiRoute(method, path);
  if (route === undefined) throw drift(method, path, response.status, "no contract route matches this request");
  const declared = route.responses.some((entry) => entry.status === response.status);
  if (!declared && response.status < 400)
    throw drift(method, path, response.status, `route ${route.path} does not declare status ${response.status}`);
  const schema = apiRouteResponseSchema(route, response.status);
  const contentType = response.headers.get("content-type") ?? "";
  if (schema === undefined) {
    if (contentType.includes("application/json"))
      throw drift(method, path, response.status, `route ${route.path} declares no JSON body for ${response.status}`);
    return response;
  }
  if (!contentType.includes("application/json"))
    throw drift(method, path, response.status, `route ${route.path} declares a JSON schema for ${response.status}`);
  if (response.bodyUsed) throw drift(method, path, response.status, "response body was already consumed");
  let cloned: Response;
  try {
    cloned = response.clone();
  } catch {
    throw drift(method, path, response.status, "response body could not be cloned");
  }
  let body: unknown;
  try {
    body = await cloned.json();
  } catch {
    throw drift(method, path, response.status, "body is not valid JSON");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => [issue.path.join("."), issue.message].filter((part) => part.length > 0).join(": "))
      .join("; ");
    throw drift(method, path, response.status, `route ${route.path} -> ${issues}`);
  }
  return response;
}

export function contractFetch(
  handler: MockApiHandler,
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  return async (input, init) => {
    const response = await handler(input, init);
    const path = fetchUrl(input);
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    if (!isApiPath(path)) return response;
    return validateMockResponse(path, { method }, response);
  };
}
export function fakeStream(trackStop: () => void): MediaStream {
  const track = { stop: trackStop } as unknown as MediaStreamTrack;
  return { getTracks: () => [track] } as unknown as MediaStream;
}

export function clientFrames(sent: readonly string[]): WsRequestFrame[] {
  const frames: WsRequestFrame[] = [];
  for (const raw of sent) {
    const parsed = parseWsRequest(raw);
    if (parsed.ok) frames.push(parsed.request);
  }
  return frames;
}

export function entryFixture(fields: {
  id: number;
  kind: string;
  data?: Record<string, unknown>;
  text?: string;
}): EntryRecord {
  const base: EntryRecord = {
    id: entryIdOf(fields.id),
    conversationId: conversationIdOf("1"),
    kind: fields.kind,
  };
  if (fields.text !== undefined) {
    return { ...base, model: [{ role: "user", content: fields.text, timestamp: 0 }] };
  }
  if (fields.data !== undefined) return { ...base, data: JSON.parse(JSON.stringify(fields.data)) };
  return base;
}

export function viewOf(entries: readonly EntryRecord[], before?: number): ConversationView {
  return {
    conversation: { id: conversationIdOf("1") },
    entries,
    docs: {},
    ...(before !== undefined ? { before: entryIdOf(before) } : {}),
  };
}

export function helloFrame(): ServerMessage {
  return { type: "event", event: "hello", protocol: SOCRATES_WS_PROTOCOL, tools: [], conclusion: "open" };
}

export function cursorOf(entries: readonly EntryRecord[], before?: number): number {
  return entries.at(-1)?.id ?? before ?? 0;
}

export function viewFrame(entries: readonly EntryRecord[], before?: number, seq = 0): ServerMessage {
  return {
    type: "event",
    event: "view",
    seq,
    cursor: cursorOf(entries, before),
    view: viewOf(entries, before),
  };
}

export function opsFrame(entries: readonly EntryRecord[], docs: JsonObject = {}, from = 0): ServerMessage {
  const reset: Op = [
    "r",
    {
      conversation: { id: conversationIdOf("1") },
      entries: JSON.parse(JSON.stringify(entries)),
      docs,
    },
  ];
  return {
    type: "event",
    event: "ops",
    from,
    to: from + 1,
    cursor: cursorOf(entries),
    ops: [reset],
  };
}
