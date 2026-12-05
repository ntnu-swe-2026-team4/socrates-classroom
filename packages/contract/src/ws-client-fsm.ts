import type { Op } from "@earendil-works/chord/delta";
import type { ConversationView } from "@earendil-works/pi-durable";
import { SOCRATES_WS_PROTOCOL, WS_PROTOCOL_MISMATCH_CLOSE } from "./ws";

/** Tool advertisement carried by the server's `hello` event. */
export type WsToolInfo = { readonly name: string; readonly description: string };

/** Why the WebSocket closed, mapped from the close code the client observed. */
export type WsCloseReason = "protocol_version_mismatch" | "unauthorized" | "lost_session" | "normal" | "unexpected";

export function wsCloseReasonOf(code: number): WsCloseReason {
  if (code === WS_PROTOCOL_MISMATCH_CLOSE) return "protocol_version_mismatch";
  if (code === 1008) return "unauthorized";
  if (code === 1011) return "lost_session";
  if (code === 1000) return "normal";
  return "unexpected";
}

/** The entry id a client would resume watching from: one past the view's newest entry. */
export function wsCursorOf(view: ConversationView): number {
  return view.entries.at(-1)?.id ?? view.before ?? 0;
}

/**
 * Merges an incremental view (a window that starts at or after what the client already holds) into the retained view
 * so a resync `watch { from }` never wipes earlier entries: the retained prefix below the incremental window stays,
 * the incremental entries follow, and the `before` marker keeps pointing at what precedes the oldest held entry.
 */
export function mergeWindowView(retained: ConversationView | null, incremental: ConversationView): ConversationView {
  if (retained === null) return incremental;
  const first = incremental.entries[0]?.id;
  const kept = first === undefined ? retained.entries : retained.entries.filter((entry) => entry.id < first);
  const before = kept.length > 0 ? retained.before : incremental.before;
  return {
    conversation: incremental.conversation,
    entries: [...kept, ...incremental.entries],
    ...(before !== undefined ? { before } : {}),
    docs: incremental.docs,
  };
}

/** Applies one `ops` batch to a view; the applier is injected so the FSM stays dependency-free and pure. */
export type WsOpsApplier = (view: ConversationView, ops: readonly Op[]) => ConversationView;

export type WsClientCommand = { readonly kind: "watch"; readonly from?: number };

export type WsClientState =
  | { readonly kind: "connecting" }
  | { readonly kind: "negotiated"; readonly protocol: "socrates.v2"; readonly tools: readonly WsToolInfo[] }
  | {
      readonly kind: "synced";
      readonly protocol: "socrates.v2";
      readonly tools: readonly WsToolInfo[];
      /** Per-watch frame sequence: the `from` the next `ops` batch MUST carry. */
      readonly seq: number;
      readonly cursor: number;
      readonly session: string | null;
      readonly view: ConversationView;
    }
  | {
      readonly kind: "resyncing";
      readonly protocol: "socrates.v2";
      readonly tools: readonly WsToolInfo[];
      readonly lastCursor: number;
      /** Carried through resync so a bound btw session survives a seq-gap re-watch. */
      readonly session: string | null;
      readonly view: ConversationView | null;
    }
  | {
      readonly kind: "closed";
      readonly reason: WsCloseReason;
      readonly lastCursor: number;
      readonly view: ConversationView | null;
    };

export const initialWsClientState: WsClientState = { kind: "connecting" };

export type WsClientEvent =
  | { readonly type: "opened"; readonly resume: boolean }
  | { readonly type: "hello"; readonly protocol: string; readonly tools: readonly WsToolInfo[] }
  | { readonly type: "view"; readonly seq: number; readonly cursor: number; readonly view: ConversationView }
  | {
      readonly type: "ops";
      readonly from: number;
      readonly to: number;
      readonly cursor: number;
      readonly ops: readonly Op[];
    }
  | { readonly type: "bound"; readonly session: string }
  | { readonly type: "closed"; readonly reason: WsCloseReason };

export type WsClientTransition = {
  readonly state: WsClientState;
  readonly commands: readonly WsClientCommand[];
  /** Frames rejected as protocol violations; the FSM never applies them. */
  readonly violations: readonly string[];
};

function keep(state: WsClientState, violations: readonly string[] = []): WsClientTransition {
  return { state, commands: [], violations };
}

function watch(state: WsClientState, params: WsClientCommand, violations: readonly string[] = []): WsClientTransition {
  return { state, commands: [params], violations };
}

/**
 * Pure client-side connection FSM for the dialogue WebSocket. `apply` must be the chord `applyImmutable` (or an
 * equivalent), injected to keep this module dependency-free; a throw marks the local state corrupt and forces a full
 * re-watch. A `closed` state keeps the last view and cursor so an `opened { resume: true }` reconnect continues the
 * stream incrementally instead of refetching the whole window.
 */
export function transition(state: WsClientState, event: WsClientEvent, apply: WsOpsApplier): WsClientTransition {
  switch (event.type) {
    case "opened": {
      // Defensive: an open without a preceding close (socket swap, HMR double-open) must never leave a live socket
      // watchless. A watch is (re-)emitted on every open; it is superseding server-side, and the fresh view it
      // triggers (seq 0) re-syncs the FSM whether the socket is the same or a replacement.
      if (state.kind === "resyncing") {
        return watch(state, { kind: "watch", from: state.lastCursor + 1 });
      }
      if (state.kind === "synced") {
        return watch(state, { kind: "watch", from: state.cursor + 1 });
      }
      if (state.kind === "negotiated") {
        return watch(state, { kind: "watch" });
      }
      if (event.resume && state.kind === "closed" && state.view !== null && state.lastCursor > 0) {
        return watch(
          {
            kind: "resyncing",
            protocol: SOCRATES_WS_PROTOCOL,
            tools: [],
            lastCursor: state.lastCursor,
            session: null,
            view: state.view,
          },
          { kind: "watch", from: state.lastCursor + 1 },
        );
      }
      return watch({ kind: "connecting" }, { kind: "watch" });
    }
    case "hello": {
      if (state.kind !== "connecting") return keep(state, ["hello outside connecting"]);
      if (event.protocol !== SOCRATES_WS_PROTOCOL) {
        // Fail loud instead of stalling in connecting: the hook's mismatch path renders the reload prompt.
        return keep({ kind: "closed", reason: "protocol_version_mismatch", lastCursor: 0, view: null }, [
          "hello protocol mismatch",
        ]);
      }
      return keep({ kind: "negotiated", protocol: SOCRATES_WS_PROTOCOL, tools: event.tools });
    }
    case "view": {
      if (state.kind === "connecting") return keep(state, ["view before hello"]);
      if (state.kind === "closed") return keep(state);
      if (state.kind === "resyncing") {
        return keep({
          kind: "synced",
          protocol: SOCRATES_WS_PROTOCOL,
          tools: state.tools,
          seq: event.seq,
          cursor: event.cursor,
          session: state.session,
          view: mergeWindowView(state.view, event.view),
        });
      }
      if (state.kind === "negotiated") {
        return keep({
          kind: "synced",
          protocol: SOCRATES_WS_PROTOCOL,
          tools: state.tools,
          seq: event.seq,
          cursor: event.cursor,
          session: null,
          view: event.view,
        });
      }
      const view =
        state.view.conversation.id === event.view.conversation.id
          ? mergeWindowView(state.view, event.view)
          : event.view;
      return keep({
        kind: "synced",
        protocol: SOCRATES_WS_PROTOCOL,
        tools: state.tools,
        seq: event.seq,
        cursor: event.cursor,
        session: state.session,
        view,
      });
    }
    case "ops": {
      if (state.kind === "connecting") return keep(state, ["ops before hello"]);
      if (state.kind === "negotiated") {
        return watch(
          {
            kind: "resyncing",
            protocol: SOCRATES_WS_PROTOCOL,
            tools: state.tools,
            lastCursor: 0,
            session: null,
            view: null,
          },
          { kind: "watch" },
          ["ops before the first view"],
        );
      }
      if (state.kind === "closed") return keep(state);
      if (state.kind === "resyncing") {
        // Self-healing: a watch command that failed to transmit (or a watch error response) would otherwise strand the
        // FSM in resyncing forever, silently dropping every later ops. Re-emit the pending watch — server-side watch
        // is superseding, so repeats are safe — until the resync view arrives.
        return watch(state, { kind: "watch", from: state.lastCursor + 1 });
      }
      if (event.from !== state.seq) {
        return watch(
          {
            kind: "resyncing",
            protocol: SOCRATES_WS_PROTOCOL,
            tools: state.tools,
            lastCursor: state.cursor,
            session: state.session,
            view: state.view,
          },
          { kind: "watch", from: state.cursor + 1 },
          ["ops sequence gap"],
        );
      }
      let view: ConversationView;
      try {
        view = apply(state.view, event.ops);
      } catch {
        return watch(
          {
            kind: "resyncing",
            protocol: SOCRATES_WS_PROTOCOL,
            tools: state.tools,
            lastCursor: state.cursor,
            session: state.session,
            view: state.view,
          },
          { kind: "watch" },
        );
      }
      return keep({
        kind: "synced",
        protocol: SOCRATES_WS_PROTOCOL,
        tools: state.tools,
        seq: event.to,
        cursor: event.cursor,
        session: state.session,
        view,
      });
    }
    case "bound": {
      if (state.kind !== "synced") return keep(state, ["bound outside synced"]);
      return keep({ ...state, session: event.session });
    }
    case "closed": {
      if (state.kind === "closed") return keep(state);
      const lastCursor = state.kind === "synced" ? state.cursor : state.kind === "resyncing" ? state.lastCursor : 0;
      const view = state.kind === "synced" || state.kind === "resyncing" ? state.view : null;
      return keep({ kind: "closed", reason: event.reason, lastCursor, view });
    }
  }
}
