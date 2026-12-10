import { parseWsRequest, SOCRATES_WS_PROTOCOL, type ServerMessage, type WsRequestFrame } from "@socrates/contract";
import type { ConversationId, ConversationView, EntryId, EntryRecord, JsonObject } from "@earendil-works/pi-durable";
import type { Op } from "@earendil-works/chord/delta";

// Web tests cannot import the server's runtime id minters (dist/types carries
// declarations only), so fixtures mint the branded ids locally.
export const entryIdOf = (value: number): EntryId => value as EntryId;
export const conversationIdOf = (value: string): ConversationId => Number(value) as ConversationId;

export function must<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`missing: ${what}`);
  return value;
}

/** Fetch-mock shim: oRPC's fetch link passes a Request object (not a URL
 * string), so URL-parsing assertions unwrap it first. */
export function fetchUrl(input: RequestInfo | URL): string {
  const url = input instanceof Request ? input.url : String(input);
  return new URL(url, "http://localhost").pathname + new URL(url, "http://localhost").search;
}

export function fetchPath(input: RequestInfo | URL): string {
  const url = input instanceof Request ? input.url : String(input);
  return new URL(url, "http://localhost").pathname;
}

/** Fetch-mock shim: resolves the request method and decoded JSON body from
 * either a Request object (oRPC link) or a plain (url, init) pair. */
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
  const body = typeof init?.body === "string" ? init.body : "";
  return { method: init?.method ?? "GET", body, json: body ? JSON.parse(body) : undefined };
}
/** Wraps a per-test `(url, init)` fetch mock so oRPC's Request-based calls
 * are normalized into the plain form the mocks were written against. */
export function fetchMockOf(
  respond: (url: URL, init: RequestInit) => Response | Promise<Response>,
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  return async (input, init) => {
    const url = new URL(fetchUrl(input), "http://localhost");
    const resolved = await fetchInit(input, init);
    const headers = input instanceof Request ? Object.fromEntries(input.headers) : init?.headers;
    return respond(url, { method: resolved.method, body: resolved.body, headers });
  };
}
// Vendor DOM interfaces (MediaStream, …) have no constructible shape in jsdom;
// fake streams mint a structural object once, at this seam.
export function fakeStream(trackStop: () => void): MediaStream {
  const track = { stop: trackStop } as unknown as MediaStreamTrack;
  return { getTracks: () => [track] } as unknown as MediaStream;
}

// Client frames come back parsed and schema-verified through the contract's
// own request parser, so a test only ever sees frames the server would accept.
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
