import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useBtw } from "@/hooks/useBtw";
import { SOCRATES_WS_PROTOCOL } from "@socrates/contract";
import { clientFrames, helloFrame, must } from "./helpers";

type AgentOptions = {
  enabled?: boolean;
  protocols?: string;
  onOpen?: (event: { target: unknown }) => void;
  maxRetries?: number;
  onMessage?: (event: { data: unknown }) => void;
  onClose?: (event: { code: number }) => void;
};

const agent = vi.hoisted((): { options: AgentOptions | null; sent: string[] } => ({ options: null, sent: [] }));

vi.mock("agents/react", () => ({
  useAgent: (options: AgentOptions) => {
    const first = agent.options === null;
    agent.options = options;
    const socket = {
      send: (data: string) => agent.sent.push(data),
      readyState: WebSocket.OPEN,
      OPEN: WebSocket.OPEN,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    if (first && options.enabled !== false) options.onOpen?.({ target: socket });
    return socket;
  },
}));

let greeted = false;

// The FSM treats a view before hello as a protocol violation, so the first frame of every
// connection greets first.
function emit(frame: object) {
  if (!greeted) {
    greeted = true;
    emit(helloFrame());
  }
  act(() => {
    agent.options?.onMessage?.({ data: JSON.stringify(frame) });
  });
}

function btwResponse(id: string, session: string) {
  return { type: "response", id, ok: true, method: "btw", value: { session } };
}

function errorResponse(id: string, code: string) {
  return { type: "response", id, ok: false, error: { code, message: code } };
}

function sent() {
  return clientFrames(agent.sent);
}

const user = (id: number, text: string) => ({ id, kind: "pi.user", model: [{ role: "user", content: text }] });
const assistant = (id: number, text: string) => ({
  id,
  kind: "pi.assistant",
  model: [{ role: "assistant", content: [{ type: "text", text }], stopReason: "stop" }],
});
const view = (entries: object[]) => ({
  type: "event",
  event: "view",
  seq: 0,
  cursor: (entries as Array<{ id: number }>).at(-1)?.id ?? 0,
  view: { conversation: { id: 2 }, entries, docs: {} },
});
const ops = (entries: object[], from = 0) => ({
  type: "event",
  event: "ops",
  from,
  to: from + 1,
  cursor: (entries as Array<{ id: number }>).at(-1)?.id ?? 0,
  ops: [["r", { conversation: { id: 2 }, entries, docs: {} }]],
});

const root = [user(1, "主對話問題"), assistant(2, "蘇格拉底的追問")];

beforeEach(() => {
  agent.options = null;
  agent.sent = [];
  greeted = false;
  sessionStorage.clear();
});

describe("useBtw (side session over its own socket)", () => {
  it("bounds the socket reconnect attempts", () => {
    renderHook(() => useBtw("a_1", "u_1", true));
    expect(Number.isFinite(agent.options?.maxRetries)).toBe(true);
  });

  it("the socket offers the socrates.v2 subprotocol", () => {
    renderHook(() => useBtw("a_1", "u_1", true));
    expect(agent.options?.protocols).toBe(SOCRATES_WS_PROTOCOL);
  });

  it("opens a fresh fork, hides the inherited root entries, and completes a side exchange", async () => {
    const { result } = renderHook(() => useBtw("a_1", "u_1", true));
    const open = must(sent()[0], "btw open frame");
    expect(open).toMatchObject({ method: "btw", params: {} });

    emit(view(root));
    if (open.id === undefined || typeof open.id !== "string") throw new Error("btw frame missing id");
    emit(btwResponse(open.id, "7"));
    await act(async () => {});
    expect(result.current.ready).toBe(true);
    expect(result.current.messages).toEqual([]);
    const stored = sessionStorage.getItem("btw:a_1:u_1");
    if (stored === null) throw new Error("missing btw storage entry");
    expect(JSON.parse(stored)).toEqual({ session: "7", forkHead: 2 });

    act(() => {
      expect(result.current.ask("電車難題是什麼？")).toBe(true);
    });
    expect(result.current.phase).toBe("thinking");
    expect(must(sent().at(-1), "last sent frame")).toMatchObject({
      method: "submit",
      params: { input: "電車難題是什麼？" },
    });

    emit(ops([...root, user(3, "電車難題是什麼？"), assistant(4, "**電車難題**是一個思想實驗。")]));
    expect(result.current.phase).toBe("idle");
    expect(result.current.messages.map((message) => message.role)).toEqual(["user", "assistant"]);
  });

  it("a question asked before binding (the /btw command) is sent once the session is bound", async () => {
    const { result } = renderHook(() => useBtw("a_1", "u_1", true));
    act(() => {
      expect(result.current.ask("功利主義是什麼？")).toBe(true);
    });
    expect(sent().some((frame) => frame.method === "submit")).toBe(false);
    emit(view(root));
    emit(btwResponse(must(sent()[0], "btw open frame").id, "7"));
    await act(async () => {});
    expect(must(sent().at(-1), "last sent frame")).toMatchObject({
      method: "submit",
      params: { input: "功利主義是什麼？" },
    });
  });

  it("re-attaches to the stored session; an UnknownSession reply falls back to a fresh fork", async () => {
    sessionStorage.setItem("btw:a_1:u_1", JSON.stringify({ session: "9", forkHead: 2 }));
    renderHook(() => useBtw("a_1", "u_1", true));
    const attach = must(sent()[0], "attach frame");
    expect(attach).toMatchObject({ method: "btw", params: { session: "9" } });
    emit(errorResponse(attach.id, "UnknownSession"));
    await act(async () => {});
    const retry = must(sent()[1], "retry frame");
    expect(retry).toMatchObject({ method: "btw", params: {} });
    expect(sessionStorage.getItem("btw:a_1:u_1")).toBeNull();
  });

  it("NothingToFork surfaces as an error and leaves the panel unbound", async () => {
    const { result } = renderHook(() => useBtw("a_1", "u_1", true));
    emit(errorResponse(must(sent()[0], "attach frame").id, "NothingToFork"));
    await act(async () => {});
    expect(result.current.error).toEqual({ code: "NothingToFork" });
    expect(result.current.ready).toBe(false);
  });

  it("a 4002 close surfaces the version-mismatch error for the reload prompt", () => {
    const { result } = renderHook(() => useBtw("a_1", "u_1", true));
    act(() => {
      agent.options?.onClose?.({ code: 4002 });
    });
    expect(result.current.error).toEqual({ code: "protocol_version_mismatch" });
  });

  it("a run_failed event fails a pending side exchange", async () => {
    const { result } = renderHook(() => useBtw("a_1", "u_1", true));
    const open = must(sent()[0], "btw open frame");
    if (open.id === undefined) throw new Error("btw frame missing id");
    emit(view(root));
    emit(btwResponse(open.id, "7"));
    await act(async () => {});
    act(() => {
      expect(result.current.ask("電車難題是什麼？")).toBe(true);
    });
    expect(result.current.phase).toBe("thinking");
    emit({ type: "event", event: "run_failed", code: "llm_unavailable" });
    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toEqual({ code: "llm_unavailable" });
  });

  it("a settled event for the in-flight operation completes the round", async () => {
    const { result } = renderHook(() => useBtw("a_1", "u_1", true));
    const open = must(sent()[0], "btw open frame");
    if (open.id === undefined) throw new Error("btw frame missing id");
    emit(view(root));
    emit(btwResponse(open.id, "7"));
    await act(async () => {});
    act(() => {
      expect(result.current.ask("電車難題是什麼？")).toBe(true);
    });
    const submits = () => sent().filter((frame) => frame.method === "submit");
    const opId = must(submits().at(-1), "submit frame").params.operationId;
    emit({
      type: "event",
      event: "settled",
      operationId: typeof opId === "string" ? opId : "",
      session: "7",
      outcome: { status: "unanswered", reason: "deadline" },
    });
    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toEqual({ code: "llm_unavailable" });
  });
});
