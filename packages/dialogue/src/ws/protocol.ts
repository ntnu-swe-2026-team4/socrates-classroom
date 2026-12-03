import type { ConversationId, ConversationView, EntryId } from "@earendil-works/pi-durable";

export {
  SOCRATES_WS_PROTOCOL,
  WS_PROTOCOL_MISMATCH_CLOSE,
  WS_PROTOCOL_MISMATCH_REASON,
  WS_ERROR_CODES,
  WsRequestFrameSchema,
  WsServerMessageSchema,
  WsSettledOutcomeSchema,
  parseServerMessage,
  parseWsRequest,
  requestedProtocols,
  wsRequest,
  WsCallError,
  WsPendingCalls,
  type ServerMessage,
  type WsErrorCode,
  type WsMethod,
  type WsMethodHandlers,
  type WsParams,
  type WsRequestFrame,
  type WsRequestIssue,
  type WsRequestParseResult,
  type WsResult,
  type WsServerEvent,
  type WsSettledOutcome,
  type WsValue,
} from "@socrates/contract";

/** Newest entry id of a conversation view: the watch cursor a client resumes from. */
export function headEntryId(view: ConversationView): number {
  return view.entries.at(-1)?.id ?? view.before ?? 0;
}

export function isEntryId(value: unknown): value is EntryId {
  return typeof value === "number" && Number.isSafeInteger(value);
}

export function entryIdOf(value: number): EntryId {
  if (!isEntryId(value)) throw new Error(`invalid entry id: ${value}`);
  return value;
}

export function conversationIdOf(value: string): ConversationId {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw new Error(`invalid conversation id: ${value}`);
  return parsed as ConversationId;
}
