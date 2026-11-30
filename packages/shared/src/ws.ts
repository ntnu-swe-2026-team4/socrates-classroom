import type { Op } from "@earendil-works/chord/delta";
import type { ConversationView, Cursor, EntryId, EntryQuery, EntryRecord, Page } from "@earendil-works/pi-durable";

export type ClientMessage =
  | {
      readonly type: "submit";
      readonly id?: string;
      readonly input: string;
      readonly operationId?: string;
    }
  | { readonly type: "abort"; readonly id?: string }
  | { readonly type: "btw"; readonly id?: string; readonly session?: string }
  | { readonly type: "watch"; readonly id?: string; readonly from?: EntryId }
  | {
      readonly type: "entries";
      readonly id: string;
      readonly query: Omit<EntryQuery, "conversationId">;
      readonly limit: number;
    };

export type ServerMessage =
  | { readonly type: "hello"; readonly tools: readonly { name: string; description: string }[] }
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
