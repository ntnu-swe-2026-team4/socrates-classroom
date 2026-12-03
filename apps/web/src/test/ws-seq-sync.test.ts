import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EntryRecord } from "@earendil-works/pi-durable";
import type { ServerMessage } from "@socrates/contract";
import { useDialogue } from "@/hooks/useDialogue";
import { clientFrames, entryIdOf, conversationIdOf, helloFrame } from "./helpers";

type AgentOptions = {
  onOpen?: (event: { target: unknown }) => void;
  onMessage?: (event: { data: unknown }) => void;
  onClose?: (event: { code: number }) => void;
};

const agent = vi.hoisted(
  (): {
    options: AgentOptions | null;
    sent: string[];
    socket?: {
      send: (data: string) => void;
      readyState: number;
      OPEN: number;
      addEventListener: (type: string, cb: () => void) => void;
      removeEventListener: (type: string, cb: () => void) => void;
    };
  } => ({
    options: null,
    sent: [],
  }),
);

vi.mock("agents/react", () => ({
  useAgent: (options: AgentOptions) => {
    agent.options = options;
    const socket = {
      send: (data: string) => {
        agent.sent.push(data);
      },
      readyState: 1,
      OPEN: 1,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    agent.socket = socket;
    options.onOpen?.({ target: socket });
    return socket;
  },
}));

vi.mock("@/lib/speech", () => ({
  markIntent: () => {},
  speak: () => Promise.resolve("done"),
  stopSpeech: () => {},
}));

let greeted = false;
let opsSeq = 0;

function emit(frame: ServerMessage) {
  if (!greeted) {
    greeted = true;
    emit(helloFrame());
  }
  let wire = frame;
  if (frame.type === "event" && frame.event === "view") {
    opsSeq = frame.seq;
  } else if (frame.type === "event" && frame.event === "ops") {
    wire = { ...frame, from: opsSeq, to: opsSeq + 1 };
    opsSeq += 1;
  }
  act(() => {
    agent.options?.onMessage?.({ data: JSON.stringify(wire) });
  });
}

// A raw ops frame with an explicit range, bypassing the auto-renumbering emit.
function emitRawOps(from: number, entries: EntryRecord[]) {
  act(() => {
    agent.options?.onMessage?.({
      data: JSON.stringify({
        type: "event",
        event: "ops",
        from,
        to: from + 1,
        cursor: entries.at(-1)?.id ?? 0,
        ops: [["r", viewEntries(entries)]],
      }),
    });
  });
}

// A raw view frame with an explicit seq/cursor (an incremental resync window).
function emitRawView(seq: number, entries: EntryRecord[], before?: number) {
  act(() => {
    agent.options?.onMessage?.({
      data: JSON.stringify({
        type: "event",
        event: "view",
        seq,
        cursor: entries.at(-1)?.id ?? before ?? 0,
        view: viewEntries(entries, before),
      }),
    });
  });
}

function viewEntries(entries: readonly EntryRecord[], before?: number) {
  return {
    conversation: { id: 1 },
    entries: JSON.parse(JSON.stringify(entries)),
    docs: {},
    ...(before !== undefined ? { before } : {}),
  };
}

function userEntry(id: number, text: string): EntryRecord {
  return {
    id: entryIdOf(id),
    conversationId: conversationIdOf("1"),
    kind: "pi.user",
    model: [{ role: "user", content: text, timestamp: 0 }],
  };
}

function watchFrames(): Array<{ from?: number }> {
  return clientFrames(agent.sent)
    .filter((frame) => frame.method === "watch")
    .map((frame) => frame.params);
}

beforeEach(() => {
  agent.options = null;
  agent.sent = [];
  greeted = false;
  opsSeq = 0;
});

describe("ws seq sync (client side, #640)", () => {
  it("a gapped ops frame is never applied; it triggers watch { from: cursor + 1 } and the merged view keeps earlier entries", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit({
      type: "event",
      event: "view",
      seq: 0,
      cursor: 2,
      view: viewEntries([userEntry(1, "舊問題"), userEntry(2, "舊回答")]),
    } as ServerMessage);
    expect(result.current.viewReady).toBe(true);

    emitRawOps(5, [userEntry(6, "跳過的問題")]);
    console.log("DEBUG parsed:", JSON.stringify(watchFrames()));
    expect(result.current.messages.map((message) => message.id)).toEqual(["e1", "e2"]);
    expect(watchFrames().at(-1)).toEqual({ from: 3 });

    // The resync view covers only entries >= 3; the merged view must keep 1 and 2.
    emitRawView(0, [userEntry(4, "四"), userEntry(5, "五")], 3);
    expect(result.current.viewReady).toBe(true);
    expect(result.current.messages.map((message) => message.id)).toEqual(["e1", "e2", "e4", "e5"]);
  });

  it("a duplicate ops frame triggers a resync instead of a blind re-apply", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit({
      type: "event",
      event: "view",
      seq: 0,
      cursor: 2,
      view: viewEntries([userEntry(1, "問"), userEntry(2, "答")]),
    } as ServerMessage);
    emitRawOps(0, [userEntry(1, "問"), userEntry(2, "答")]);
    // The same from arrives again after it was applied: a duplicate, not a contiguous batch.
    emitRawOps(0, [userEntry(1, "問"), userEntry(2, "答")]);
    expect(watchFrames().at(-1)).toEqual({ from: 3 });
    expect(result.current.messages.map((message) => message.id)).toEqual(["e1", "e2"]);
  });

  it("a clean reconnect resumes incrementally from the retained cursor without wiping earlier entries", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit({
      type: "event",
      event: "view",
      seq: 0,
      cursor: 2,
      view: viewEntries([userEntry(1, "一"), userEntry(2, "二")]),
    } as ServerMessage);
    emit({ type: "event", event: "ops", from: 0, to: 1, cursor: 3, ops: [] } as unknown as ServerMessage);
    emit({
      type: "event",
      event: "view",
      seq: 0,
      cursor: 4,
      view: viewEntries([userEntry(1, "一"), userEntry(2, "二"), userEntry(4, "四")]),
    } as ServerMessage);
    expect(result.current.messages.map((message) => message.id)).toEqual(["e1", "e2", "e4"]);

    act(() => {
      agent.options?.onClose?.({ code: 1011 });
    });
    act(() => {
      agent.options?.onOpen?.({ target: agent.socket });
    });
    expect(watchFrames().at(-1)).toEqual({ from: 5 });

    emitRawView(0, [userEntry(5, "五")], 4);
    expect(result.current.messages.map((message) => message.id)).toEqual(["e1", "e2", "e4", "e5"]);
  });
});
