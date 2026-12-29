import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDialogue } from "@/hooks/useDialogue";
import { setLocale } from "@/i18n";
import { companion } from "@/lib/companion";
import type { EntryRecord } from "@earendil-works/pi-durable";
import type { ConclusionKind, ServerMessage, WsErrorCode, WsRequestFrame } from "@socrates/contract";
import { helloFrame, must } from "./helpers";
import { clientFrames, entryIdOf, conversationIdOf, opsFrame as opsFrameOf, viewFrame as viewFrameOf } from "./helpers";
import type { JsonObject } from "@earendil-works/pi-durable";
import type { AssistantMessage } from "@earendil-works/pi-ai";

function clientFrame(raw: string): WsRequestFrame | null {
  return clientFrames([raw])[0] ?? null;
}
type AgentOptions = {
  onOpen?: (event: { target: unknown }) => void;
  onMessage?: (event: { data: unknown }) => void;
  onClose?: (event: { code: number }) => void;
  maxRetries?: number;
  protocols?: string;
  query?: { lang?: string };
};

const agent = vi.hoisted((): { options: AgentOptions | null; sent: string[] } => ({
  options: null,
  sent: [],
}));

vi.mock("agents/react", () => ({
  useAgent: (options: AgentOptions) => {
    agent.options = options;
    const listeners = new Map<string, Set<() => void>>();
    const socket = {
      send: (data: string) => {
        agent.sent.push(data);
      },
      readyState: WebSocket.OPEN,
      OPEN: WebSocket.OPEN,
      addEventListener: (type: string, notify: () => void) => {
        let set = listeners.get(type);
        if (set === undefined) {
          set = new Set();
          listeners.set(type, set);
        }
        set.add(notify);
      },
      removeEventListener: (type: string, notify: () => void) => {
        listeners.get(type)?.delete(notify);
      },
    };
    options.onOpen?.({ target: socket });
    return socket;
  },
}));

const tts = vi.fn();
vi.mock("@/api/voice", () => ({ tts: (...args: unknown[]) => tts(...args), stt: vi.fn(async () => ({ text: "" })) }));
const audioPlay = vi.fn();
vi.mock("@/lib/audioPlayer", () => ({ playAudioBytes: (...args: unknown[]) => audioPlay(...args) }));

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

function userEntry(id: number, text: string): EntryRecord {
  return {
    id: entryIdOf(id),
    conversationId: conversationIdOf("1"),
    kind: "pi.user",
    model: [{ role: "user", content: text, timestamp: 0 }],
  };
}

function assistantEntry(id: number, text: string, stopReason?: AssistantMessage["stopReason"]): EntryRecord {
  const message: AssistantMessage = {
    role: "assistant",
    content: [{ type: "text", text }],
    api: "openai-completions",
    provider: "openrouter",
    model: "test-model",
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    timestamp: 0,
    stopReason: stopReason ?? "stop",
  };
  return { id: entryIdOf(id), conversationId: conversationIdOf("1"), kind: "pi.assistant", model: [message] };
}

function thinkingOnlyEntry(id: number): EntryRecord {
  const entry = assistantEntry(id, "");
  const [message] = entry.model ?? [];
  if (message?.role === "assistant") message.content = [{ type: "thinking", thinking: "下一個要問的問題是……" }];
  return entry;
}

function emotionEntry(id: number): EntryRecord {
  return {
    id: entryIdOf(id),
    conversationId: conversationIdOf("1"),
    kind: "app.emotion",
    data: { emotion: "curious", confidence: 0.9, probabilities: { curious: 0.9 } },
  };
}

function happyEntry(id: number): EntryRecord {
  return {
    id: entryIdOf(id),
    conversationId: conversationIdOf("1"),
    kind: "app.emotion",
    data: { emotion: "happy", confidence: 0.9, probabilities: { happy: 0.9 } },
  };
}

function viewFrame(entries: EntryRecord[], before?: number): ServerMessage {
  return viewFrameOf(entries, before);
}

function opsFrame(entries: EntryRecord[], docs: JsonObject = {}): ServerMessage {
  return opsFrameOf(entries, docs);
}

function submitId(): string | undefined {
  const frame = agent.sent.map((raw) => clientFrame(raw)).find((frame) => frame?.method === "submit");
  return frame?.id;
}

function submitResponse(id: string): ServerMessage {
  return { type: "response", id, ok: true, method: "submit", value: { operationId: id, session: "s_1" } };
}

function errorResponse(id: string | undefined, code: WsErrorCode): ServerMessage {
  return { type: "response", id: id ?? crypto.randomUUID(), ok: false, error: { code, message: code } };
}

function settledEvent(
  operationId: string,
  outcome: { status: "done"; text: string } | { status: "unanswered"; reason: string } | { status: "aborted" },
): ServerMessage {
  return { type: "event", event: "settled", operationId, session: "s_1", outcome };
}

function submitOperationId(): string | undefined {
  const frame = agent.sent.map((raw) => clientFrame(raw)).find((frame) => frame?.method === "submit");
  return frame?.method === "submit" ? frame.params.operationId : undefined;
}

beforeEach(() => {
  agent.options = null;
  agent.sent = [];
  greeted = false;
  audioPlay.mockReset();
  audioPlay.mockResolvedValue(undefined);
  tts.mockReset();
  tts.mockResolvedValue(new ArrayBuffer(8));
});

describe("useDialogue (WS: view/ops derivation + baseline arbitration)", () => {
  it("subscribes to the conversation once when the socket opens", () => {
    renderHook(() => useDialogue("a_1", "u_1"));
    expect(agent.sent.map((raw) => JSON.parse(raw)).filter((frame) => frame.method === "watch")).toHaveLength(1);
  });

  it("the socket carries the live interface language, so switching it reconnects with the new one (#429)", () => {
    setLocale("zh-TW");
    try {
      renderHook(() => useDialogue("a_1", "u_1"));
      expect(agent.options?.query).toEqual({ lang: "zh-TW" });
      act(() => setLocale("en"));
      expect(agent.options?.query).toEqual({ lang: "en" });
    } finally {
      act(() => setLocale("zh-TW"));
    }
  });

  it("bounds the socket reconnect attempts", () => {
    renderHook(() => useDialogue("a_1", "u_1"));
    expect(Number.isFinite(agent.options?.maxRetries)).toBe(true);
  });

  it("main flow: result=admission does not complete; the assistant entry landing moves speaking → idle", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    expect(JSON.parse(must(agent.sent[0], "first frame"))).toMatchObject({ method: "watch" });

    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));

    act(() => {
      expect(result.current.send("正義是什麼？")).toBe(true);
    });
    expect(result.current.phase).toBe("thinking");

    emit(submitResponse(submitId() ?? "none"));
    expect(result.current.phase).toBe("thinking");

    emit(opsFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答"), userEntry(3, "正義是什麼？")]));
    expect(result.current.phase).toBe("thinking");
    expect(result.current.pending).toBe(true);

    emit(
      opsFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答"), userEntry(3, "正義是什麼？")], {
        "pi.live": { generation: { message: { role: "assistant", content: [{ type: "text", text: "先從你" }] } } },
      } satisfies JsonObject),
    );
    expect(result.current.phase).toBe("streaming");
    expect(result.current.draft).toBe("先從你");

    emit(
      opsFrame([
        userEntry(1, "舊問題"),
        assistantEntry(2, "舊回答"),
        userEntry(3, "正義是什麼？"),
        assistantEntry(4, "你的直覺"),
      ]),
    );
    expect(result.current.phase).toBe("speaking");
    expect(result.current.messages.at(-1)).toEqual({ id: "e4", role: "assistant", text: "你的直覺" });
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(tts).toHaveBeenCalledTimes(1);
    expect(must(tts.mock.calls[0], "tts call")[0]).toBe("你的直覺");
  });

  it("#434: the read-aloud of a reply with a diagram speaks only the prose, never the svg source", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));
    act(() => {
      expect(result.current.send("畫個圖說明")).toBe(true);
    });
    emit(submitResponse(submitId() ?? "none"));
    emit(
      opsFrame([
        userEntry(1, "舊問題"),
        assistantEntry(2, "舊回答"),
        userEntry(3, "畫個圖說明"),
        assistantEntry(
          4,
          '這張圖呈現你的原則推到底的結果。\n```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect width="1"/></svg>\n```',
        ),
      ]),
    );
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(tts).toHaveBeenCalledTimes(1);
    expect(must(tts.mock.calls[0], "tts call")[0]).toBe("這張圖呈現你的原則推到底的結果。");
  });

  it("#434: a diagram-only reply completes without reading anything aloud", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));
    act(() => {
      expect(result.current.send("畫個圖說明")).toBe(true);
    });
    emit(submitResponse(submitId() ?? "none"));
    emit(
      opsFrame([
        userEntry(1, "舊問題"),
        assistantEntry(2, "舊回答"),
        userEntry(3, "畫個圖說明"),
        assistantEntry(4, '```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect width="1"/></svg>\n```'),
      ]),
    );
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(tts).not.toHaveBeenCalled();
  });

  it("F2: a tool-round assistant entry does not complete pending, speak, or unlock input", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));

    act(() => {
      expect(result.current.send("幫我查資料")).toBe(true);
    });

    emit(
      opsFrame([
        userEntry(1, "舊問題"),
        assistantEntry(2, "舊回答"),
        userEntry(3, "幫我查資料"),
        {
          id: entryIdOf(4),
          conversationId: conversationIdOf("1"),
          kind: "pi.assistant",
          model: [
            {
              role: "assistant",
              content: [
                { type: "text", text: "Let me search." },
                { type: "toolCall", id: "call_1", name: "web_search", arguments: {} },
              ],
              api: "openai-completions",
              provider: "openrouter",
              model: "test-model",
              usage: {
                input: 0,
                output: 0,
                cacheRead: 0,
                cacheWrite: 0,
                totalTokens: 0,
                cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
              },
              timestamp: 0,
              stopReason: "toolUse",
            } satisfies AssistantMessage,
          ],
        },
      ]),
    );
    expect(result.current.pending).toBe(true);
    expect(result.current.phase).toBe("thinking");
    expect(result.current.draft).toBe("");
    expect(tts).not.toHaveBeenCalled();

    emit(
      opsFrame([
        userEntry(1, "舊問題"),
        assistantEntry(2, "舊回答"),
        userEntry(3, "幫我查資料"),
        assistantEntry(4, "你的直覺"),
      ]),
    );
    expect(result.current.phase).toBe("speaking");
    await waitFor(() => expect(result.current.phase).toBe("idle"));
  });

  it("load earlier: sends the entries op, prepends the page, clears the earlier marker", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")], 3));
    expect(result.current.canLoadEarlier).toBe(true);

    act(() => {
      void result.current.loadEarlier();
    });
    await act(async () => {});
    const op = agent.sent.map((raw) => clientFrame(raw)).find((frame) => frame?.method === "entries");
    expect(op).toMatchObject({ method: "entries", params: { query: { maxEntryId: 3 } } });

    if (op?.method !== "entries") throw new Error("entries frame missing");
    emit({ type: "response", id: op.id, ok: true, method: "entries", value: { items: [userEntry(0, "更早")] } });
    await waitFor(() => expect(result.current.messages[0]).toEqual({ id: "e0", role: "user", text: "更早" }));
    expect(result.current.canLoadEarlier).toBe(false);
  });

  it("F22: synchronous consecutive sends admit only one submit (the second returns false)", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    let first = false;
    let second = false;
    act(() => {
      first = result.current.send("第一");
      second = result.current.send("第二");
    });
    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(agent.sent.filter((raw) => raw.includes("submit"))).toHaveLength(1);
  });

  it("C1: sending a new message while TTS plays — the old TTS aborts and the phase is not clobbered", () => {
    tts.mockReturnValue(new Promise<void>(() => {}));
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("第一問"));
    emit(opsFrame([userEntry(1, "第一問"), assistantEntry(2, "第一答")]));
    expect(result.current.phase).toBe("speaking");
    const firstSignal = must(tts.mock.calls[0], "tts call")[1];
    if (!(firstSignal instanceof AbortSignal)) throw new Error("tts call did not receive an AbortSignal");

    act(() => result.current.send("第二問"));
    expect(firstSignal.aborted).toBe(true);
    expect(result.current.phase).toBe("thinking");
  });

  it("C2: reconnect view has this round's user entry but no answer yet — pending kept, old text not spoken", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));
    act(() => result.current.send("新問題"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答"), userEntry(3, "新問題")]));
    expect(result.current.phase).toBe("thinking");
    expect(result.current.pending).toBe(true);
    expect(tts).not.toHaveBeenCalled();
  });

  it("a watch snapshot from before submit does not fail a pending answer", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => {
      expect(result.current.send("契約是什麼？")).toBe(true);
    });

    emit(viewFrame([]));
    expect(result.current.pending).toBe(true);
    expect(result.current.error).toBeNull();

    emit(opsFrame([userEntry(1, "契約是什麼？"), assistantEntry(2, "先談雙方的承諾。")]));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.error).toBeNull();
  });

  it("C2: reconnect view without this round's user entry waits for an explicit failure", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("斷線前的問題"));
    emit(viewFrame([]));
    expect(result.current.phase).toBe("thinking");
    expect(result.current.error).toBeNull();
    expect(result.current.pending).toBe(true);

    emit({ type: "event", event: "run_failed", code: "llm_unavailable" });
    await act(async () => {});
    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toEqual({ code: "llm_unavailable" });
    expect(result.current.pending).toBe(false);
  });

  it("C2: reconnect view contains the new answer — completes and speaks", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("孤兒 run 的問題"));
    emit(viewFrame([userEntry(1, "孤兒 run 的問題"), assistantEntry(2, "孤兒的答案")]));
    expect(result.current.phase).toBe("speaking");
    expect(must(tts.mock.calls[0], "tts call")[0]).toBe("孤兒的答案");
  });

  it("run failure broadcast: id-less error clears pending; ignored when none is pending", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    emit({ type: "event", event: "run_failed", code: "llm_unavailable" });
    expect(result.current.error).toBeNull();

    act(() => result.current.send("問題"));
    emit({ type: "event", event: "run_failed", code: "llm_unavailable" });
    await act(async () => {});
    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toEqual({ code: "llm_unavailable" });
  });

  it("someone else's error id: leaves the in-flight pending untouched", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("我的問題"));
    emit({ type: "response", id: "別的操作", ok: false, error: { code: "internal_error", message: "x" } });
    expect(result.current.phase).toBe("thinking");
    expect(result.current.pending).toBe(true);
  });

  it("ConversationBusy: error frame carries a code → error state, back to idle", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => void result.current.send("問題"));
    emit(errorResponse(submitId(), "ConversationBusy"));
    await act(async () => {});
    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toEqual({ code: "ConversationBusy" });
  });

  it("interrupt: sends abort, clears the phase, stops speaking", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => void result.current.send("問題"));
    act(() => result.current.interrupt());
    expect(result.current.phase).toBe("idle");
    expect(agent.sent.some((raw) => raw.includes('"abort"'))).toBe(true);
    emit(opsFrame([userEntry(1, "問題"), assistantEntry(2, "回答")]));
    expect(result.current.phase).toBe("idle");
    expect(tts).not.toHaveBeenCalled();
  });

  it("emotion: the latest app.emotion entry is exposed", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([userEntry(1, "問題"), assistantEntry(2, "回答"), emotionEntry(3)]));
    expect(result.current.emotion).toMatchObject({ emotion: "curious", confidence: 0.9 });
  });

  it("does not replay the emotion expression when a reconnect redelivers the same entry", async () => {
    const playExpression = vi.spyOn(companion, "playExpression").mockImplementation(() => {});
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("問題"));
    emit(viewFrame([userEntry(1, "問題"), assistantEntry(2, "回答")]));
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    emit(viewFrame([userEntry(1, "問題"), assistantEntry(2, "回答"), happyEntry(3)]));
    await waitFor(() => expect(playExpression).toHaveBeenCalledTimes(1));
    emit(viewFrame([userEntry(1, "問題"), assistantEntry(2, "回答"), happyEntry(3)]));
    emit(viewFrame([userEntry(1, "問題"), assistantEntry(2, "回答"), happyEntry(3)]));
    expect(playExpression).toHaveBeenCalledTimes(1);
    playExpression.mockRestore();
  });

  it("retryLast: resends the failed input", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("被打拒的問題"));
    const submitted = agent.sent.filter((raw) => raw.includes("submit"));
    expect(submitted).toHaveLength(1);
    emit(errorResponse(JSON.parse(must(submitted[0], "submit frame")).id, "ConversationBusy"));
    await act(async () => {});
    act(() => result.current.retryLast());
    const resent = agent.sent.filter((raw) => raw.includes("submit"));
    expect(resent).toHaveLength(2);
    expect(JSON.parse(must(resent[1], "resent frame"))).toMatchObject({ params: { input: "被打拒的問題" } });
  });

  it("retryLast: cleared after a successful answer — no stale input remains", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("成功的問題"));
    emit(viewFrame([userEntry(1, "成功的問題"), assistantEntry(2, "回答")]));
    act(() => {
      result.current.retryLast();
    });
    expect(agent.sent.filter((raw) => raw.includes("submit"))).toHaveLength(1);
  });

  it("sliding window: the baseline entry is spliced out mid-run — the answer still completes", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));
    act(() => result.current.send("長對話中的問題"));
    emit(opsFrame([userEntry(3, "長對話中的問題")]));
    expect(result.current.phase).toBe("thinking");
    emit(opsFrame([userEntry(3, "長對話中的問題"), assistantEntry(4, "跨過 splice 的回答")]));
    expect(result.current.phase).toBe("speaking");
    expect(must(tts.mock.calls[0], "tts call")[0]).toBe("跨過 splice 的回答");
  });

  it("sliding window: a view past the baseline keeps waiting for the missing turn", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));
    act(() => result.current.send("未被受理的問題"));
    emit(viewFrame([emotionEntry(3)]));
    expect(result.current.phase).toBe("thinking");
    expect(result.current.error).toBeNull();
    expect(result.current.pending).toBe(true);
    emit(opsFrame([emotionEntry(3), userEntry(4, "未被受理的問題"), assistantEntry(5, "現在回答")]));
    expect(result.current.pending).toBe(false);
    expect(result.current.error).toBeNull();
  });
});

describe("lain round-3: reconnect rollover + empty assistant entries", () => {
  it("view window rolled past the baseline (user entry in the unobserved gap) — pending kept, later ops complete it", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));
    act(() => {
      result.current.send("新問題");
    });
    emit(viewFrame([], 3));
    expect(result.current.pending).toBe(true);
    expect(result.current.error).toBeNull();
    expect(tts).not.toHaveBeenCalled();
    emit(
      opsFrame([
        userEntry(1, "舊問題"),
        assistantEntry(2, "舊回答"),
        userEntry(3, "新問題"),
        assistantEntry(4, "新回答"),
      ]),
    );
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(tts).toHaveBeenCalledWith("新回答", expect.anything(), expect.anything());
  });

  it("assistant entry with empty text does not complete the round; the real answer later does", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => {
      result.current.send("問題");
    });
    emit(opsFrame([userEntry(1, "問題"), assistantEntry(2, "")]));
    expect(result.current.pending).toBe(true);
    emit(opsFrame([userEntry(1, "問題"), assistantEntry(2, ""), assistantEntry(3, "真正的回答")]));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(tts).toHaveBeenCalledWith("真正的回答", expect.anything(), expect.anything());
  });

  it.each([
    ["an empty text block", assistantEntry(2, "")],
    ["thinking only", thinkingOnlyEntry(2)],
  ])("a reply that ends with %s is failed by the settled event (#634)", (_label, reply) => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => {
      result.current.send("問題");
    });
    emit(opsFrame([userEntry(1, "問題"), reply]));
    expect(result.current.pending).toBe(true);
    emit(
      settledEvent(must(submitOperationId(), "submit operationId"), {
        status: "unanswered",
        reason: "empty_reply",
      }),
    );
    expect(result.current.pending).toBe(false);
    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toEqual({ code: "llm_unavailable" });
    expect(tts).not.toHaveBeenCalled();
  });

  it("reconnect full view with a trailing empty assistant entry completes the round (idle, no TTS)", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => {
      result.current.send("問題");
    });
    emit(viewFrame([userEntry(1, "問題"), assistantEntry(2, "")]));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.phase).toBe("idle");
    expect(tts).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
  });
});

describe("useDialogue (autoSend: queued first question)", () => {
  it("auto-sends once the first view arrives and never resends on later frames", () => {
    const onAutoSent = vi.fn();
    const { result } = renderHook(() => useDialogue("a_1", "u_1", { autoSend: "什麼是正義？", onAutoSent }));

    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));

    const submits = () =>
      agent.sent
        .map((raw) => clientFrame(raw))
        .filter((frame): frame is Extract<WsRequestFrame, { method: "submit" }> => frame?.method === "submit");
    expect(submits()).toHaveLength(1);
    expect(must(submits()[0], "first submit").params.input).toBe("什麼是正義？");
    expect(result.current.pending).toBe(true);
    expect(onAutoSent).toHaveBeenCalledTimes(1);

    emit(opsFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答"), userEntry(3, "什麼是正義？")]));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答"), userEntry(3, "什麼是正義？")]));
    expect(submits()).toHaveLength(1);
    expect(onAutoSent).toHaveBeenCalledTimes(1);
  });

  it("resends the same question after the autoSend prop clears and returns", async () => {
    let autoSend: string | undefined = "什麼是正義？";
    const { result, rerender } = renderHook(() => useDialogue("a_1", "u_1", { autoSend }));

    emit(viewFrame([]));
    const submits = () =>
      agent.sent
        .map((raw) => clientFrame(raw))
        .filter((frame): frame is Extract<WsRequestFrame, { method: "submit" }> => frame?.method === "submit");
    expect(submits()).toHaveLength(1);

    emit(opsFrame([userEntry(1, "什麼是正義？"), assistantEntry(2, "先想想看")]));
    await waitFor(() => expect(result.current.phase).toBe("idle"));

    autoSend = undefined;
    rerender();
    emit(viewFrame([]));
    expect(submits()).toHaveLength(1);

    autoSend = "什麼是正義？";
    rerender();
    emit(viewFrame([]));
    expect(submits()).toHaveLength(2);
  });

  it("defers autoSend while TTS is speaking and sends once the round ends", async () => {
    let releaseTts: (() => void) | null = null;
    tts.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          releaseTts = resolve;
        }),
    );
    let autoSend: string | undefined;
    const { result, rerender } = renderHook(() => useDialogue("a_1", "u_1", { autoSend }));

    emit(viewFrame([]));
    act(() => {
      result.current.send("第一題");
    });
    emit(opsFrame([userEntry(1, "第一題"), assistantEntry(2, "第一答")]));
    await waitFor(() => expect(result.current.phase).toBe("speaking"));

    autoSend = "第二題";
    rerender();
    emit(viewFrame([userEntry(1, "第一題"), assistantEntry(2, "第一答")]));
    const submits = () =>
      agent.sent
        .map((raw) => clientFrame(raw))
        .filter((frame): frame is Extract<WsRequestFrame, { method: "submit" }> => frame?.method === "submit");
    expect(submits()).toHaveLength(1);

    act(() => {
      releaseTts?.();
    });
    await waitFor(() => expect(submits()).toHaveLength(2));
    expect(must(submits()[1], "second submit").params.input).toBe("第二題");
  });
});

describe("useDialogue (session callbacks)", () => {
  it("invokes onDisconnect when the socket closes", () => {
    const onDisconnect = vi.fn();
    renderHook(() => useDialogue("a_1", "u_1", { onDisconnect }));
    act(() => {
      agent.options?.onClose?.({ code: 1000 });
    });
    expect(onDisconnect).toHaveBeenCalledTimes(1);
  });

  it("reports onActivityFinished when the run fails with ActivityFinished", async () => {
    const onActivityFinished = vi.fn();
    const { result } = renderHook(() => useDialogue("a_1", "u_1", { onActivityFinished }));
    emit(viewFrame([]));
    act(() => {
      expect(result.current.send("問題")).toBe(true);
    });
    emit(errorResponse(submitId(), "ActivityFinished"));
    await act(async () => {});
    expect(onActivityFinished).toHaveBeenCalledTimes(1);
    expect(result.current.error?.code).toBe("ActivityFinished");
  });

  it("marks tts skipped when a higher-priority playback preempts the answer", async () => {
    const { markIntent, speak } = await import("@/lib/speech");
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => {
      result.current.send("問題");
    });
    markIntent("assistant");
    tts.mockImplementationOnce(() => new Promise<void>(() => {}));
    void speak("assistant", "佔用中的播報");

    emit(opsFrame([userEntry(1, "問題"), assistantEntry(2, "回答")]));
    await waitFor(() => expect(result.current.ttsSkipped).toBe(true));
    expect(result.current.ttsFailed).toBe(false);
  });
});

describe("useDialogue (v2 settled events)", () => {
  it("a settled=done event completes the pending round without an error", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => {
      expect(result.current.send("問題")).toBe(true);
    });
    expect(result.current.pending).toBe(true);
    const operationId = submitOperationId();
    emit(settledEvent(must(operationId, "submit operationId"), { status: "done", text: "" }));
    expect(result.current.pending).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("settled=done arriving before the answer's ops speaks the settled text, not the previous round", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));
    act(() => {
      expect(result.current.send("新問題")).toBe(true);
    });
    emit(settledEvent(must(submitOperationId(), "submit operationId"), { status: "done", text: "權威答案" }));
    expect(result.current.pending).toBe(false);
    await waitFor(() => expect(tts).toHaveBeenCalledWith("權威答案", expect.anything(), expect.anything()));
    expect(tts).not.toHaveBeenCalledWith("舊回答", expect.anything(), expect.anything());
  });

  it("a settled=unanswered event fails the pending round with llm_unavailable", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => {
      expect(result.current.send("問題")).toBe(true);
    });
    emit(settledEvent(must(submitOperationId(), "submit operationId"), { status: "unanswered", reason: "deadline" }));
    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toEqual({ code: "llm_unavailable" });
    expect(result.current.pending).toBe(false);
  });

  it("a settled=aborted event clears the pending round without an error", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => {
      expect(result.current.send("問題")).toBe(true);
    });
    emit(settledEvent(must(submitOperationId(), "submit operationId"), { status: "aborted" }));
    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toBeNull();
    expect(result.current.pending).toBe(false);
  });

  it("a settled event for another operation does not touch the in-flight round", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => {
      expect(result.current.send("問題")).toBe(true);
    });
    emit(settledEvent("別的操作", { status: "unanswered", reason: "deadline" }));
    expect(result.current.phase).toBe("thinking");
    expect(result.current.pending).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it("a 4002 close surfaces the version-mismatch error for the reload prompt", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    act(() => {
      agent.options?.onClose?.({ code: 4002 });
    });
    expect(result.current.error).toEqual({ code: "protocol_version_mismatch" });
  });

  it("a normal close does not surface the version-mismatch error", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    act(() => {
      agent.options?.onClose?.({ code: 1000 });
    });
    expect(result.current.error).toBeNull();
  });

  it("the socket offers the socrates.v2 subprotocol", () => {
    renderHook(() => useDialogue("a_1", "u_1"));
    expect(agent.options?.protocols).toBe("socrates.v2");
  });
});

describe("useDialogue: discussion conclusion (#433)", () => {
  function markerEntry(id: number, kind: string, data: JsonObject = {}): EntryRecord {
    return { id: entryIdOf(id), conversationId: conversationIdOf("1"), kind, data };
  }

  function helloEvent(conclusion: ConclusionKind): ServerMessage {
    return { type: "event", event: "hello", protocol: "socrates.v2", tools: [], conclusion };
  }

  function concludeId(): string {
    const frame = clientFrames(agent.sent).find((sent) => sent.method === "conclude");
    return must(frame, "conclude frame").id;
  }

  it("takes the state from hello even when the proposal is outside the view window", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(helloEvent("proposed"));
    emit(viewFrame([userEntry(80, "繼續"), assistantEntry(81, "好")], 79));
    expect(result.current.conclusion).toBe("proposed");
  });

  it("folds live entries: a proposal then an end", () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(helloEvent("open"));
    emit(viewFrame([userEntry(1, "我說完了")]));
    expect(result.current.conclusion).toBe("open");
    emit(opsFrame([userEntry(1, "我說完了"), markerEntry(2, "app.conclusion_proposed")]));
    expect(result.current.conclusion).toBe("proposed");
    emit(
      opsFrame([
        userEntry(1, "我說完了"),
        markerEntry(2, "app.conclusion_proposed"),
        markerEntry(3, "app.concluded", { at: 1 }),
      ]),
    );
    expect(result.current.conclusion).toBe("concluded");
  });

  it("sends conclude once and treats its result as the end", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(helloEvent("proposed"));
    emit(viewFrame([markerEntry(1, "app.conclusion_proposed")]));
    act(() => {
      expect(result.current.conclude()).toBe(true);
      expect(result.current.conclude()).toBe(false);
    });
    emit({ type: "response", id: concludeId(), ok: true, method: "conclude", value: { concluded: true } });
    await act(async () => {});
    expect(result.current.conclusion).toBe("concluded");
    expect(result.current.error).toBeNull();
  });

  it("lets the student press conclude again after the socket dropped before the answer", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(helloEvent("proposed"));
    emit(viewFrame([markerEntry(1, "app.conclusion_proposed")]));
    act(() => {
      expect(result.current.conclude()).toBe(true);
    });
    act(() => {
      agent.options?.onClose?.({ code: 1000 });
    });
    await act(async () => {});
    emit(helloEvent("proposed"));
    act(() => {
      expect(result.current.conclude()).toBe(true);
    });
    expect(clientFrames(agent.sent).filter((sent) => sent.method === "conclude")).toHaveLength(2);
  });

  it("a DialogueConcluded refusal ends the discussion instead of raising an error notice", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(helloEvent("open"));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));
    act(() => {
      result.current.send("還有一件事");
    });
    emit(errorResponse(must(submitId(), "submit id"), "DialogueConcluded"));
    await act(async () => {});
    expect(result.current.conclusion).toBe("concluded");
    expect(result.current.error).toBeNull();
  });
});

function abortedSignal(call: unknown[] | undefined, label: string): AbortSignal {
  const signal = must(call, label)[1];
  if (!(signal instanceof AbortSignal)) throw new Error("tts call did not receive an AbortSignal");
  return signal;
}

describe("useDialogue (streaming read-aloud #485)", () => {
  function liveFrame(text: string): JsonObject {
    return { "pi.live": { generation: { message: { role: "assistant", content: [{ type: "text", text }] } } } };
  }

  it("reads a reply that lands in one coalesced frame sentence by sentence, not as one whole block", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("問題"));
    emit(submitResponse(submitId() ?? "none"));

    emit(opsFrame([userEntry(1, "問題"), assistantEntry(2, "第一句。第二句？第三句。")]));
    expect(result.current.phase).toBe("speaking");
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(tts).toHaveBeenCalledTimes(3);
    expect(tts.mock.calls.map((call) => call[0])).toEqual(["第一句。", "第二句？", "第三句。"]);
  });

  it("feeds each completed sentence to speech while the reply streams", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("問題"));
    emit(submitResponse(submitId() ?? "none"));

    emit(opsFrame([userEntry(1, "問題")], liveFrame("先想想什麼是正義。然後")));
    expect(result.current.phase).toBe("streaming");
    await waitFor(() => expect(tts).toHaveBeenCalledTimes(1));
    expect(tts.mock.calls[0]?.[0]).toBe("先想想什麼是正義。");
    expect(result.current.phase).toBe("streaming");

    emit(opsFrame([userEntry(1, "問題"), assistantEntry(2, "先想想什麼是正義。然後問問自己。")]));
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(tts).toHaveBeenCalledTimes(2);
    expect(tts.mock.calls[1]?.[0]).toBe("然後問問自己。");
  });

  it("never voices svg source while a reply streams in a diagram (#434)", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("問題"));
    emit(submitResponse(submitId() ?? "none"));

    emit(opsFrame([userEntry(1, "問題")], liveFrame("這張圖呈現結果。")));
    await waitFor(() => expect(tts).toHaveBeenCalledTimes(1));
    expect(tts.mock.calls[0]?.[0]).toBe("這張圖呈現結果。");

    emit(
      opsFrame(
        [userEntry(1, "問題")],
        liveFrame('這張圖呈現結果。\n```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect width="1"/></svg'),
      ),
    );
    await waitFor(() => expect(result.current.phase).toBe("streaming"));
    expect(tts).toHaveBeenCalledTimes(1);

    emit(
      opsFrame([
        userEntry(1, "問題"),
        assistantEntry(
          2,
          '這張圖呈現結果。\n```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect width="1"/></svg>\n```',
        ),
      ]),
    );
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(tts).toHaveBeenCalledTimes(1);
    expect(tts.mock.calls.filter((call) => String(call[0]).includes("svg"))).toHaveLength(0);
  });

  it("a reply truncated before the fence closes never reads the raw svg source (#434)", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("問題"));
    emit(submitResponse(submitId() ?? "none"));
    emit(
      opsFrame([
        userEntry(1, "問題"),
        assistantEntry(2, '先說。\n```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect width="1"/>'),
      ]),
    );
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(tts).toHaveBeenCalledTimes(1);
    expect(tts.mock.calls[0]?.[0]).toBe("先說。");
  });

  it("a diagram-only reply truncated before the fence closes stays silent (#434)", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("問題"));
    emit(submitResponse(submitId() ?? "none"));
    emit(
      opsFrame([userEntry(1, "問題"), assistantEntry(2, '```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect/>')]),
    );
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(tts).not.toHaveBeenCalled();
  });

  it("replaying a reply whose fence never closed still never reads svg source (#434)", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(
      viewFrame([
        userEntry(1, "問題"),
        assistantEntry(2, '先說。\n```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect width="1"/>'),
      ]),
    );
    act(() => result.current.replay());
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(tts).toHaveBeenCalledTimes(1);
    expect(tts.mock.calls[0]?.[0]).toBe("先說。");
  });

  it("does not re-emit streamed sentences when the settled text is a trimmed copy", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("問題"));
    emit(submitResponse(submitId() ?? "none"));

    emit(opsFrame([userEntry(1, "問題")], liveFrame(" 第一句。第二句")));
    await waitFor(() => expect(tts).toHaveBeenCalledTimes(1));
    expect(tts.mock.calls[0]?.[0]).toBe("第一句。");

    emit(settledEvent(must(submitOperationId(), "submit operationId"), { status: "done", text: " 第一句。第二句 " }));
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(tts).toHaveBeenCalledTimes(2);
    expect(tts.mock.calls[1]?.[0]).toBe("第二句");
    expect(tts.mock.calls.filter((call) => call[0] === "第一句。")).toHaveLength(1);
  });

  it("cancels the unplayed sentence queue when a new message is sent after the reply completes", async () => {
    audioPlay.mockImplementation(
      (_bytes: unknown, options: { signal: AbortSignal }) =>
        new Promise<void>((resolve) => {
          if (options.signal.aborted) return resolve();
          options.signal.addEventListener("abort", () => resolve(), { once: true });
        }),
    );
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("問題"));
    emit(submitResponse(submitId() ?? "none"));
    emit(opsFrame([userEntry(1, "問題")], liveFrame("第一句。第二句。第三句。")));
    await waitFor(() => expect(tts).toHaveBeenCalledTimes(2));
    expect(result.current.phase).toBe("streaming");

    emit(opsFrame([userEntry(1, "問題"), assistantEntry(2, "第一句。第二句。第三句。")]));
    expect(result.current.phase).toBe("speaking");

    act(() => result.current.send("第二問"));
    expect(result.current.phase).toBe("thinking");
    expect(tts).toHaveBeenCalledTimes(2);
    expect(abortedSignal(tts.mock.calls[0], "playing tts").aborted).toBe(true);
    expect(abortedSignal(tts.mock.calls[1], "prepared tts").aborted).toBe(true);
  });

  it("sends no speech requests for streamed sentences while muted", async () => {
    companion.setMuted(true);
    try {
      const { result } = renderHook(() => useDialogue("a_1", "u_1"));
      emit(viewFrame([]));
      act(() => result.current.send("問題"));
      emit(submitResponse(submitId() ?? "none"));
      emit(opsFrame([userEntry(1, "問題")], liveFrame("先想想什麼是正義。然後問問自己。")));
      expect(result.current.phase).toBe("streaming");
      emit(opsFrame([userEntry(1, "問題"), assistantEntry(2, "先想想什麼是正義。然後問問自己。")]));
      await waitFor(() => expect(result.current.phase).toBe("idle"));
      expect(tts).not.toHaveBeenCalled();
    } finally {
      companion.setMuted(false);
    }
  });

  it("interrupt cancels the streaming queue and returns to idle", async () => {
    audioPlay.mockImplementation(
      (_bytes: unknown, options: { signal: AbortSignal }) =>
        new Promise<void>((resolve) => {
          if (options.signal.aborted) return resolve();
          options.signal.addEventListener("abort", () => resolve(), { once: true });
        }),
    );
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("問題"));
    emit(submitResponse(submitId() ?? "none"));
    emit(opsFrame([userEntry(1, "問題")], liveFrame("第一句。第二句。第三句。")));
    await waitFor(() => expect(tts).toHaveBeenCalledTimes(2));

    act(() => result.current.interrupt());
    expect(result.current.phase).toBe("idle");
    expect(tts).toHaveBeenCalledTimes(2);
    expect(abortedSignal(tts.mock.calls[0], "first tts").aborted).toBe(true);
    expect(abortedSignal(tts.mock.calls[1], "prepared tts").aborted).toBe(true);
  });

  it("keeps the replay hint when a streamed sentence fails to synthesize", async () => {
    const { result } = renderHook(() => useDialogue("a_1", "u_1"));
    emit(viewFrame([]));
    act(() => result.current.send("問題"));
    emit(submitResponse(submitId() ?? "none"));
    tts.mockRejectedValueOnce(new Error("502"));
    emit(
      opsFrame(
        [userEntry(1, "問題"), assistantEntry(2, "先想想什麼是正義。然後問問自己。")],
        liveFrame("先想想什麼是正義。然後問問自己。"),
      ),
    );
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(result.current.ttsFailed).toBe(true);

    act(() => result.current.replay());
    await waitFor(() => expect(result.current.phase).toBe("idle"));
    expect(result.current.ttsFailed).toBe(false);
    expect(tts.mock.calls.slice(-2).map((call) => call[0])).toEqual(["先想想什麼是正義。", "然後問問自己。"]);
  });
});

describe("classroom restrictions", () => {
  it("notifies the restriction handler and surfaces ClassroomMuted without retrying", async () => {
    const onRestricted = vi.fn();
    const { result } = renderHook(() => useDialogue("a_1", "u_1", { onRestricted }));
    emit(viewFrame([userEntry(1, "舊問題")]));
    act(() => {
      expect(result.current.send("被禁言時送出")).toBe(true);
    });
    emit(errorResponse(submitId(), "ClassroomMuted"));
    await act(async () => {});
    expect(onRestricted).toHaveBeenCalledTimes(1);
    expect(result.current.error).toEqual({ code: "ClassroomMuted" });
    expect(result.current.phase).toBe("idle");
  });

  it("notifies the restriction handler when a classroom ban blocks conclude", async () => {
    const onRestricted = vi.fn();
    const { result } = renderHook(() => useDialogue("a_1", "u_1", { onRestricted }));
    emit(viewFrame([userEntry(1, "舊問題"), assistantEntry(2, "舊回答")]));
    act(() => {
      expect(result.current.send("還有問題")).toBe(true);
    });
    const submitFrame = agent.sent.map((raw) => JSON.parse(raw)).find((frame) => frame.method === "submit");
    emit({
      type: "response",
      id: submitFrame.id,
      ok: true,
      method: "submit",
      value: { operationId: "op", session: "s" },
    });
    act(() => {
      expect(result.current.conclude()).toBe(true);
    });
    const concludeFrame = agent.sent.map((raw) => JSON.parse(raw)).find((frame) => frame.method === "conclude");
    emit(errorResponse(concludeFrame.id, "ClassroomBanned"));
    await act(async () => {});
    expect(onRestricted).toHaveBeenCalledTimes(1);
    expect(result.current.error).toEqual({ code: "ClassroomBanned" });
  });
});
