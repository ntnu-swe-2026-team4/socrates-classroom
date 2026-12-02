import type { Op } from "@earendil-works/chord/delta";
import type { ConversationView, Cursor, EntryId, EntryQuery, EntryRecord, Page } from "@earendil-works/pi-durable";
import { CONCLUSION_KINDS, type ConclusionKind } from "./conclusion";

export type ClientMessage =
  | {
      readonly type: "submit";
      readonly id?: string;
      readonly input: string;
      readonly operationId?: string;
    }
  | { readonly type: "abort"; readonly id?: string }
  | { readonly type: "conclude"; readonly id?: string }
  | { readonly type: "btw"; readonly id?: string; readonly session?: string }
  | { readonly type: "watch"; readonly id?: string; readonly from?: EntryId }
  | {
      readonly type: "entries";
      readonly id: string;
      readonly query: Omit<EntryQuery, "conversationId">;
      readonly limit: number;
    };

export type ServerMessage =
  | {
      readonly type: "hello";
      readonly tools: readonly { name: string; description: string }[];
      readonly conclusion: ConclusionKind;
    }
  | {
      readonly type: "view";
      readonly view: ConversationView;
    }
  | { readonly type: "ops"; readonly ops: readonly Op[] }
  | {
      readonly type: "result";
      readonly id: string;
      readonly result:
        | {
            readonly operationId: string;
            readonly session: string;
            readonly accepted: boolean;
          }
        | {
            readonly operationId: string;
            readonly session: string;
            readonly status: "done" | "unanswered";
            readonly reason?: string;
            readonly text?: string;
          }
        | Page<EntryRecord, Cursor>
        | { readonly session: string }
        | boolean
        | null;
    }
  | { readonly type: "error"; readonly id?: string; readonly message: string; readonly code?: string };

type ViewPayload = Extract<ServerMessage, { type: "view" }>["view"];
type OpsPayload = Extract<ServerMessage, { type: "ops" }>["ops"];
type ResultPayload = Extract<ServerMessage, { type: "result" }>["result"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(source: Record<string, unknown>, key: string): string | undefined {
  const value = source[key];
  return typeof value === "string" ? value : undefined;
}

export function parseServerMessage(raw: string): ServerMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  switch (parsed.type) {
    case "hello": {
      const conclusion = CONCLUSION_KINDS.find((kind) => kind === parsed.conclusion);
      return Array.isArray(parsed.tools) && conclusion !== undefined
        ? {
            type: "hello",
            tools: parsed.tools.map((tool) => ({ name: String(tool.name), description: String(tool.description) })),
            conclusion,
          }
        : null;
    }
    case "view":
      if (!isRecord(parsed.view) || !Array.isArray(parsed.view.entries)) return null;
      return { type: "view", view: parsed.view as unknown as ViewPayload };
    case "ops":
      if (!Array.isArray(parsed.ops)) return null;
      return { type: "ops", ops: parsed.ops as unknown as OpsPayload };
    case "result":
      return typeof parsed.id === "string"
        ? { type: "result", id: parsed.id, result: parsed.result as ResultPayload }
        : null;
    case "error":
      return typeof parsed.message === "string"
        ? {
            type: "error",
            id: optionalString(parsed, "id"),
            message: parsed.message,
            code: optionalString(parsed, "code"),
          }
        : null;
    default:
      return null;
  }
}
