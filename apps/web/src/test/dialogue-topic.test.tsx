import { act, cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DialogueView, type DialogueIntro } from "@/components/DialogueView";
import { setLocale } from "@/i18n";
import type { EntryRecord } from "@earendil-works/pi-durable";
import type { ServerMessage } from "@socrates/contract";
import type { AssistantMessage } from "@earendil-works/pi-ai";
import { conversationIdOf, entryIdOf, helloFrame, must, viewFrame } from "./helpers";

type AgentOptions = {
  enabled?: boolean;
  onOpen?: (event: { target: unknown }) => void;
  onMessage?: (event: { data: unknown }) => void;
};

const agent = vi.hoisted((): { options: AgentOptions | null; sent: string[] } => ({
  options: null,
  sent: [],
}));

vi.mock("agents/react", () => ({
  useAgent: (options: AgentOptions) => {
    const detached = {
      send: () => {},
      readyState: 0,
      OPEN: 0,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    if (options.enabled === false) return detached;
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

const calls = vi.hoisted(() => ({ tts: vi.fn() }));
vi.mock("@/api", () => ({ tts: (...args: unknown[]) => calls.tts(...args) }));

vi.mock("@/hooks/useVoiceInput", () => ({
  useVoiceInput: () => ({
    state: "idle",
    preview: "",
    error: null,
    prepare: () => {},
    start: async () => {},
    stop: () => {},
  }),
}));

vi.mock("@/components/SocratesCompanion", () => ({ SocratesWindow: () => null }));

const STATEMENT = "What makes a punishment just?";
const TOPIC: DialogueIntro = { kind: "topic", statement: STATEMENT };

let greeted = false;

function emit(frame: ServerMessage) {
  if (!greeted) {
    greeted = true;
    act(() => {
      agent.options?.onMessage?.({ data: JSON.stringify(helloFrame()) });
    });
  }
  act(() => {
    agent.options?.onMessage?.({ data: JSON.stringify(frame) });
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

function assistantEntry(id: number, text: string): EntryRecord {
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
    stopReason: "stop",
  };
  return { id: entryIdOf(id), conversationId: conversationIdOf("1"), kind: "pi.assistant", model: [message] };
}

function mountView(props: { intro?: DialogueIntro }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <DialogueView threadId="activity-1" userId="u_1" title="Justice" {...props} />
    </QueryClientProvider>,
  );
}

function transcriptOf(container: HTMLElement): string {
  return must(container.querySelector(".stream-scroll"), "transcript scroller").textContent ?? "";
}

function precedes(a: Element, b: Element): boolean {
  return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

beforeEach(() => {
  agent.options = null;
  agent.sent = [];
  greeted = false;
  calls.tts.mockReset();
  calls.tts.mockResolvedValue(undefined);
  setLocale("en");
});
afterEach(cleanup);

test("#771: the topic statement stays in the transcript after the conversation starts", () => {
  const { container } = mountView({ intro: TOPIC });
  emit(viewFrame([userEntry(1, "Is retribution ever fair?"), assistantEntry(2, "Probe the purpose first.")]));

  const transcript = transcriptOf(container);
  expect(transcript).toContain(STATEMENT);
  expect(must(document.querySelector("[data-intro-statement]"), "quoted statement").textContent).toBe(STATEMENT);
  expect(transcript).toContain("Is retribution ever fair?");
  expect(transcript).toContain("Probe the purpose first.");
});

test("#922: the empty state opens with the statement and no prompt suggestion buttons", () => {
  const { container } = mountView({ intro: TOPIC });
  emit(viewFrame([]));

  expect(must(screen.getByText(STATEMENT), "statement bubble")).toBeTruthy();
  expect(transcriptOf(container)).toContain(STATEMENT);
});

test("the statement precedes the load-earlier control and the windowed entries", () => {
  const { container } = mountView({ intro: TOPIC });
  emit(viewFrame([assistantEntry(5, "A later reply.")], 4));

  const statementNode = must(screen.getByText(STATEMENT), "statement bubble");
  const loadEarlier = screen.getByRole("button", { name: "Load earlier messages" });
  const laterReply = must(screen.getByText("A later reply."), "windowed entry");
  expect(precedes(statementNode, loadEarlier)).toBe(true);
  expect(precedes(loadEarlier, laterReply)).toBe(true);
  expect(transcriptOf(container)).toContain(STATEMENT);
});

test("a dialogue without a statement renders no opening bubble", () => {
  const { container } = mountView({});
  emit(viewFrame([]));

  expect(transcriptOf(container)).toBe("");
  expect(screen.queryByRole("button", { name: "Load earlier messages" })).toBeNull();
});
