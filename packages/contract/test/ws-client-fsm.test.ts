import { applyImmutable } from "@earendil-works/chord/delta";
import type { ConversationId, ConversationView, EntryId, EntryRecord, JsonObject } from "@earendil-works/pi-durable";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  initialWsClientState,
  mergeWindowView,
  transition,
  wsCloseReasonOf,
  wsCursorOf,
  type WsClientCommand,
  type WsClientEvent,
  type WsClientState,
  type WsOpsApplier,
} from "../src/ws-client-fsm";

const entryIdOf = (value: number): EntryId => value as EntryId;
const conversationIdOf = (value: number): ConversationId => value as ConversationId;

function viewOf(entries: Array<{ id: number }>, before?: number, conversationId?: number): ConversationView {
  const records = entries.map(
    (entry): EntryRecord => ({ id: entryIdOf(entry.id), conversationId: conversationIdOf(1), kind: "pi.user" }),
  );
  return {
    conversation: { id: conversationIdOf(conversationId ?? 1) },
    entries: records,
    docs: {},
    ...(before !== undefined ? { before: entryIdOf(before) } : {}),
  };
}

const resetOps = (view: ConversationView, from: number) =>
  [["r", { ...view, appliedAt: from }]] as unknown as Parameters<WsOpsApplier>[1];

/** Scripted server: the model the FSM is checked against. */
class Model {
  state: WsClientState = initialWsClientState;
  commands: WsClientCommand[] = [];
  violations = 0;
  /** from-values of every ops batch the applier actually saw. */
  appliedFrom: number[] = [];

  dispatch(event: WsClientEvent): void {
    const next = transition(this.state, event, (view, ops) => {
      const appliedAt = (ops[0] as [string, { appliedAt: number }])[1].appliedAt;
      this.appliedFrom.push(appliedAt);
      return { ...view, appliedAt } as ConversationView;
    });
    this.state = next.state;
    this.commands.push(...next.commands);
    this.violations += next.violations.length;
  }

  get synced(): Extract<WsClientState, { kind: "synced" }> | null {
    return this.state.kind === "synced" ? this.state : null;
  }
}

type Step =
  | { kind: "hello" }
  | { kind: "hello-bad" }
  | { kind: "view"; seq: number; cursor: number; entryIds: number[] }
  | { kind: "ops"; offset: -1 | 0 | 1 | 2; width: number; cursor: number }
  | { kind: "disconnect" }
  | { kind: "reconnect"; resume: boolean }
  | { kind: "bound" };

const stepArb: fc.Arbitrary<Step> = fc.oneof(
  fc.constant({ kind: "hello" } as Step),
  fc.constant({ kind: "hello-bad" } as Step),
  fc.record({
    kind: fc.constant("view"),
    seq: fc.nat(4),
    cursor: fc.nat(50),
    entryIds: fc.array(fc.nat(50), { maxLength: 4 }),
  }),
  fc.record({
    kind: fc.constant("ops"),
    offset: fc.constantFrom(-1, 0, 1, 2),
    width: fc.constantFrom(1, 2, 3),
    cursor: fc.nat(50),
  }),
  fc.constant({ kind: "disconnect" } as Step),
  fc.record({ kind: fc.constant("reconnect"), resume: fc.boolean() }),
  fc.constant({ kind: "bound" } as Step),
);

describe("ws client FSM", () => {
  it("a well-formed run: hello -> view -> contiguous ops", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    expect(model.state.kind).toBe("negotiated");
    model.dispatch({ type: "view", seq: 0, cursor: 5, view: viewOf([{ id: 5 }]) });
    expect(model.synced).toMatchObject({ seq: 0, cursor: 5 });
    model.dispatch({ type: "ops", from: 0, to: 1, cursor: 7, ops: resetOps(viewOf([{ id: 7 }]), 0) });
    expect(model.synced).toMatchObject({ seq: 1, cursor: 7 });
    expect(model.appliedFrom).toEqual([0]);
    expect(model.violations).toBe(0);
  });

  it("gapped ops are never applied and trigger an incremental watch from the cursor", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view: viewOf([{ id: 5 }]) });
    model.dispatch({ type: "ops", from: 2, to: 3, cursor: 9, ops: resetOps(viewOf([{ id: 9 }]), 2) });
    expect(model.state.kind).toBe("resyncing");
    expect(model.appliedFrom).toEqual([]);
    expect(model.commands).toEqual([{ kind: "watch", from: 6 }]);
  });

  it("duplicate and stale ops trigger a resync, never a blind re-apply", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view: viewOf([{ id: 5 }]) });
    model.dispatch({ type: "ops", from: 0, to: 1, cursor: 7, ops: resetOps(viewOf([{ id: 7 }]), 0) });
    model.dispatch({ type: "ops", from: 0, to: 1, cursor: 7, ops: resetOps(viewOf([{ id: 7 }]), 0) });
    expect(model.state.kind).toBe("resyncing");
    expect(model.appliedFrom).toEqual([0]);
    expect(model.commands.at(-1)).toEqual({ kind: "watch", from: 8 });
  });

  it("view or ops before hello are protocol violations, never applied", () => {
    const model = new Model();
    model.dispatch({ type: "view", seq: 0, cursor: 0, view: viewOf([]) });
    model.dispatch({ type: "ops", from: 0, to: 1, cursor: 0, ops: [] });
    expect(model.state.kind).toBe("connecting");
    expect(model.violations).toBe(2);
    expect(model.appliedFrom).toEqual([]);
  });

  it("ops before the first view resync with a full watch", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "ops", from: 0, to: 1, cursor: 3, ops: [] });
    expect(model.state.kind).toBe("resyncing");
    expect(model.commands).toEqual([{ kind: "watch" }]);
    expect(model.violations).toBe(1);
  });

  it("closed keeps the view untouched; a resuming reconnect continues from the cursor", () => {
    const view = viewOf([{ id: 5 }]);
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view });
    model.dispatch({ type: "ops", from: 0, to: 1, cursor: 7, ops: resetOps(viewOf([{ id: 7 }]), 0) });
    const viewAfterOps = model.synced?.view;
    model.dispatch({ type: "closed", reason: "lost_session" });
    expect(model.state).toMatchObject({ kind: "closed", reason: "lost_session", lastCursor: 7 });
    expect(model.state.kind === "closed" ? model.state.view : null).toBe(viewAfterOps);
    model.dispatch({ type: "opened", resume: true });
    expect(model.state.kind).toBe("resyncing");
    expect(model.commands.at(-1)).toEqual({ kind: "watch", from: 8 });
  });

  it("a closed state never mutates its view on later events", () => {
    const view = viewOf([{ id: 5 }]);
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view });
    model.dispatch({ type: "closed", reason: "normal" });
    const frozen = model.state.kind === "closed" ? model.state.view : null;
    model.dispatch({ type: "ops", from: 0, to: 1, cursor: 9, ops: resetOps(viewOf([{ id: 9 }]), 0) });
    model.dispatch({ type: "view", seq: 3, cursor: 9, view: viewOf([{ id: 9 }]) });
    model.dispatch({ type: "closed", reason: "unexpected" });
    expect(model.state.kind === "closed" ? model.state.view : undefined).toBe(frozen);
  });

  it("btw binding then a fresh view resets the sequence cleanly", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view: viewOf([{ id: 5 }]) });
    model.dispatch({ type: "ops", from: 0, to: 1, cursor: 7, ops: resetOps(viewOf([{ id: 7 }]), 0) });
    model.dispatch({ type: "bound", session: "42" });
    expect(model.synced?.session).toBe("42");
    model.dispatch({ type: "view", seq: 0, cursor: 2, view: viewOf([{ id: 2 }]) });
    expect(model.synced).toMatchObject({ seq: 0, cursor: 2, session: "42" });
  });

  it("a reconnect without a retained view watches the full window", () => {
    const model = new Model();
    model.dispatch({ type: "closed", reason: "unexpected" });
    model.dispatch({ type: "opened", resume: true });
    expect(model.state.kind).toBe("connecting");
    expect(model.commands).toEqual([{ kind: "watch" }]);
  });

  it("opened while live re-emits a superseding watch without resetting the state", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view: viewOf([{ id: 5 }]) });
    model.dispatch({ type: "ops", from: 0, to: 1, cursor: 7, ops: resetOps(viewOf([{ id: 7 }]), 0) });
    model.dispatch({ type: "opened", resume: false });
    expect(model.state.kind).toBe("synced");
    expect(model.synced).toMatchObject({ seq: 1, cursor: 7 });
    expect(model.commands.at(-1)).toEqual({ kind: "watch", from: 8 });
    const negotiated = new Model();
    negotiated.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    negotiated.dispatch({ type: "opened", resume: false });
    expect(negotiated.state.kind).toBe("negotiated");
    expect(negotiated.commands.at(-1)).toEqual({ kind: "watch" });
  });

  it("ops during resyncing re-emit the pending watch so a lost command cannot strand the FSM", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view: viewOf([{ id: 5 }]) });
    model.dispatch({ type: "ops", from: 2, to: 3, cursor: 9, ops: resetOps(viewOf([{ id: 9 }]), 2) });
    expect(model.state.kind).toBe("resyncing");
    model.dispatch({ type: "ops", from: 3, to: 4, cursor: 11, ops: resetOps(viewOf([{ id: 11 }]), 3) });
    expect(model.state.kind).toBe("resyncing");
    expect(model.appliedFrom).toEqual([]);
    expect(model.commands).toEqual([
      { kind: "watch", from: 6 },
      { kind: "watch", from: 6 },
    ]);
  });

  it("an opened-while-synced re-watch folds the incremental window into the retained view", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view: viewOf([{ id: 3 }, { id: 5 }]) });
    model.dispatch({ type: "opened", resume: false });
    model.dispatch({ type: "view", seq: 0, cursor: 9, view: viewOf([{ id: 7 }, { id: 9 }], 5) });
    expect(model.state.kind).toBe("synced");
    expect(model.synced?.view.entries.map((entry) => entry.id)).toEqual([3, 5, 7, 9]);
  });

  it("a view for a different conversation replaces the retained view wholesale", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view: viewOf([{ id: 3 }, { id: 5 }]) });
    const rebound = viewOf([{ id: 11 }], undefined, 2);
    model.dispatch({ type: "view", seq: 0, cursor: 11, view: rebound });
    expect(model.state.kind).toBe("synced");
    expect(model.synced?.view.entries.map((entry) => entry.id)).toEqual([11]);
  });

  it("opened while resyncing re-emits the incremental watch", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view: viewOf([{ id: 5 }]) });
    model.dispatch({ type: "ops", from: 2, to: 3, cursor: 9, ops: resetOps(viewOf([{ id: 9 }]), 2) });
    model.dispatch({ type: "opened", resume: false });
    expect(model.state.kind).toBe("resyncing");
    expect(model.commands.at(-1)).toEqual({ kind: "watch", from: 6 });
  });

  it("a mismatched hello fails loud as closed protocol_version_mismatch", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "other.v1", tools: [] });
    expect(model.state).toMatchObject({ kind: "closed", reason: "protocol_version_mismatch" });
    expect(model.violations).toBe(1);
  });

  it("a seq-gap resync preserves a bound btw session", () => {
    const model = new Model();
    model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [] });
    model.dispatch({ type: "view", seq: 0, cursor: 5, view: viewOf([{ id: 5 }]) });
    model.dispatch({ type: "bound", session: "42" });
    model.dispatch({ type: "ops", from: 3, to: 4, cursor: 9, ops: resetOps(viewOf([{ id: 9 }]), 3) });
    expect(model.state.kind).toBe("resyncing");
    expect(model.state.kind === "resyncing" ? model.state.session : null).toBe("42");
    model.dispatch({ type: "view", seq: 0, cursor: 9, view: viewOf([{ id: 9 }]) });
    expect(model.synced).toMatchObject({ seq: 0, cursor: 9, session: "42" });
  });

  it("mergeWindowView keeps the retained prefix below the incremental window", () => {
    const retained = viewOf([{ id: 1 }, { id: 2 }, { id: 3 }], 0);
    const incremental = { ...viewOf([{ id: 4 }, { id: 5 }]), before: entryIdOf(3) };
    const merged = mergeWindowView(retained, incremental);
    expect(merged.entries.map((entry) => entry.id)).toEqual([1, 2, 3, 4, 5]);
    expect(merged.before).toBe(0);
    expect(merged.docs).toBe(incremental.docs);
  });

  it("mergeWindowView on a server fallback window dedupes by entry id", () => {
    const retained = viewOf([{ id: 10 }, { id: 11 }], 9);
    const incremental = { ...viewOf([{ id: 11 }, { id: 12 }]), before: entryIdOf(10) };
    const merged = mergeWindowView(retained, incremental);
    expect(merged.entries.map((entry) => entry.id)).toEqual([10, 11, 12]);
  });

  it("wsCursorOf mirrors the server headEntryId", () => {
    expect(wsCursorOf(viewOf([{ id: 7 }]))).toBe(7);
    expect(wsCursorOf({ ...viewOf([]), before: entryIdOf(3) })).toBe(3);
    expect(wsCursorOf(viewOf([]))).toBe(0);
  });

  it("wsCloseReasonOf maps close codes", () => {
    expect(wsCloseReasonOf(4002)).toBe("protocol_version_mismatch");
    expect(wsCloseReasonOf(1008)).toBe("unauthorized");
    expect(wsCloseReasonOf(1011)).toBe("lost_session");
    expect(wsCloseReasonOf(1000)).toBe("normal");
    expect(wsCloseReasonOf(3000)).toBe("unexpected");
  });

  it("model-based: invariants hold under arbitrary event traces", () => {
    const property = fc.property(fc.array(stepArb, { maxLength: 80 }), (steps) => {
      const model = new Model();
      let lastView: ConversationView | null = null;

      for (const step of steps) {
        const before = model.state;

        switch (step.kind) {
          case "hello":
            model.dispatch({ type: "hello", protocol: "socrates.v2", tools: [{ name: "t", description: "d" }] });
            break;
          case "hello-bad":
            model.dispatch({ type: "hello", protocol: "other.v1", tools: [] });
            break;
          case "view": {
            const ids = [...new Set(step.entryIds)].sort((a, b) => a - b);
            model.dispatch({
              type: "view",
              seq: step.seq,
              cursor: step.cursor,
              view: viewOf(ids.map((id) => ({ id }))),
            });
            break;
          }
          case "ops": {
            const seq = model.synced?.seq ?? 0;
            const from = seq + step.offset;
            const appliedBefore = model.appliedFrom.length;
            model.dispatch({
              type: "ops",
              from,
              to: from + step.width,
              cursor: step.cursor,
              ops: resetOps(viewOf([{ id: step.cursor }]), from),
            });
            const appliedNow = model.appliedFrom.slice(appliedBefore);
            if (before.kind !== "synced" || step.offset !== 0) {
              expect(appliedNow).toEqual([]);
            } else {
              expect(appliedNow).toEqual([from]);
            }
            if (before.kind === "synced" && step.offset !== 0) {
              expect(model.commands.at(-1)).toEqual({ kind: "watch", from: before.cursor + 1 });
            }
            break;
          }
          case "disconnect":
            model.dispatch({ type: "closed", reason: "lost_session" });
            if (lastView !== null) {
              expect(model.state.kind === "closed" ? model.state.view : null).toBe(lastView);
            }
            break;
          case "reconnect":
            model.dispatch({ type: "opened", resume: step.resume });
            if (step.resume && before.kind === "closed" && before.view !== null && before.lastCursor > 0) {
              expect(model.state.kind).toBe("resyncing");
              expect(model.commands.at(-1)).toEqual({ kind: "watch", from: before.lastCursor + 1 });
            } else if (model.state.kind === "connecting") {
              // A fresh connection drops the previous session's view tracking.
              lastView = null;
            }
            break;
          case "bound":
            model.dispatch({ type: "bound", session: "s" });
            break;
        }

        const state = model.state;
        if (state.kind === "closed" && lastView !== null) {
          expect(state.view === null || state.view === lastView).toBe(true);
        }
        if (state.kind === "resyncing" && state.view !== null && lastView !== null && state.view !== lastView) {
          const first = state.view.entries[0]?.id;
          if (first !== undefined) {
            for (const entry of state.view.entries) {
              if (entry.id < first) {
                expect(lastView.entries.some((kept) => kept.id === entry.id)).toBe(true);
              }
            }
          }
        }
        if (state.kind === "synced") {
          expect(Number.isSafeInteger(state.seq)).toBe(true);
          expect(state.seq).toBeGreaterThanOrEqual(0);
          for (let i = 1; i < state.view.entries.length; i += 1) {
            const previous = state.view.entries[i - 1];
            const current = state.view.entries[i];
            if (previous !== undefined && current !== undefined) {
              expect(current.id).toBeGreaterThan(previous.id);
            }
          }
          lastView = state.view;
        }
      }
    });
    fc.assert(property, { numRuns: 300 });
  });

  it("model-based: real chord ops over merged resync windows never lose entries", () => {
    const property = fc.property(fc.array(fc.nat(20), { minLength: 1, maxLength: 12 }), fc.nat(10), (ids, gapSize) => {
      const unique = [...new Set(ids as number[])].sort((a, b) => a - b).map((id) => id + 1);
      const head = unique.at(-1) ?? 0;
      // The server fallback case drops nothing here: the incremental window starts after the
      // retained window's start, from a gap the client missed.
      const from = Math.max(unique[0] ?? 1, head - gapSize);
      const freshIds = unique.filter((id) => id >= from);
      const retained = viewOf(unique.map((id) => ({ id })));
      const incremental = viewOf(
        freshIds.map((id) => ({ id })),
        from - 1,
      );
      const merged = mergeWindowView(retained, incremental);
      expect(merged.entries.map((entry) => entry.id)).toEqual(unique);
      const applied = applyImmutable(merged as ConversationView, [
        ["r", { ...merged, docs: { marked: true } } as unknown as JsonObject],
      ]);
      expect(applied.docs).toEqual({ marked: true });
    });
    fc.assert(property, { numRuns: 200 });
  });
});
