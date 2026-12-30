import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DialogueView, type DialogueIntro } from "@/components/DialogueView";
import { setLocale, translate } from "@/i18n";
import type { EntryRecord } from "@earendil-works/pi-durable";
import { LOCALES, type ActivitySelfStatus, type ServerMessage } from "@socrates/contract";
import type { AssistantMessage } from "@earendil-works/pi-ai";
import { clientFrames, conversationIdOf, entryIdOf, helloFrame, must, viewFrame } from "./helpers";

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
const PROMPTS = ["Should punishment ever be cruel?", "Who decides what is just?", "Is revenge justice?"] as const;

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

function mountView(props: { intro?: DialogueIntro; prompts?: string[]; studentStatus?: ActivitySelfStatus }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <DialogueView threadId="activity-1" userId="u_1" title="Justice" {...props} />
    </QueryClientProvider>,
  );
}

function submittedInputs(): string[] {
  return clientFrames(agent.sent)
    .filter((frame) => frame.method === "submit")
    .map((frame) => frame.params.input);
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
  const { container } = mountView({ intro: TOPIC, prompts: [...PROMPTS] });
  emit(viewFrame([userEntry(1, "Is retribution ever fair?"), assistantEntry(2, "Probe the purpose first.")]));

  const transcript = transcriptOf(container);
  expect(transcript).toContain(STATEMENT);
  expect(must(document.querySelector("[data-intro-statement]"), "quoted statement").textContent).toBe(STATEMENT);
  expect(transcript).toContain("Is retribution ever fair?");
  expect(transcript).toContain("Probe the purpose first.");
  expect(screen.queryByText(PROMPTS[0])).toBeNull();
  expect(screen.queryByText(PROMPTS[1])).toBeNull();
  expect(screen.queryByText(PROMPTS[2])).toBeNull();
});

test("#805: the empty state shows prompts[0] as a static Socrates opening bubble, never as a user message", () => {
  const { container } = mountView({ intro: TOPIC, prompts: [...PROMPTS] });
  emit(viewFrame([]));

  const statementNode = must(screen.getByText(STATEMENT), "statement bubble");
  const opening = must(document.querySelector<HTMLElement>("[data-opening-question]"), "opening question bubble");
  expect(opening.textContent).toContain(PROMPTS[0]);
  for (const prompt of PROMPTS) expect(screen.queryByRole("button", { name: prompt })).toBeNull();
  expect(precedes(statementNode, opening)).toBe(true);
  expect(transcriptOf(container)).toContain(STATEMENT);
  expect(transcriptOf(container)).toContain(PROMPTS[0]);
  expect(submittedInputs()).toEqual([]);
});

test("#1030: renders the student's own status in the dialogue header", () => {
  mountView({
    intro: TOPIC,
    prompts: [...PROMPTS],
    studentStatus: {
      participantId: "u_1",
      status: "active",
      conclusionProposed: false,
      rounds: 1,
      lastActiveAt: "2026-01-01T00:00:00.000Z",
      concludedAt: null,
      idleTimeoutMinutes: 5,
      finishedAt: null,
    },
  });
  emit(viewFrame([]));
  expect(screen.getByText("Recently active")).toBeTruthy();
  expect(screen.getByText("Your status")).toBeTruthy();
});

test("#805: 'Another question' cycles through the topic prompts without sending any user message", () => {
  mountView({ intro: TOPIC, prompts: [...PROMPTS] });
  emit(viewFrame([]));
  const next = screen.getByRole("button", { name: "Another question" });
  const openingText = () =>
    must(document.querySelector("[data-opening-question]"), "opening question").textContent ?? "";

  expect(openingText()).toContain(PROMPTS[0]);
  fireEvent.click(next);
  expect(openingText()).toContain(PROMPTS[1]);
  expect(openingText()).not.toContain(PROMPTS[0]);
  fireEvent.click(next);
  expect(openingText()).toContain(PROMPTS[2]);
  fireEvent.click(next);
  expect(openingText()).toContain(PROMPTS[0]);
  expect(submittedInputs()).toEqual([]);
  expect(clientFrames(agent.sent).filter((frame) => frame.method === "submit")).toHaveLength(0);
});

test("#805: the cycle control is localized in every interface language", () => {
  for (const locale of LOCALES) {
    cleanup();
    greeted = false;
    agent.options = null;
    agent.sent = [];
    setLocale(locale);
    mountView({ intro: TOPIC, prompts: [...PROMPTS] });
    emit(viewFrame([]));
    expect(screen.getByRole("button", { name: translate(locale, "dlg_another_question") })).toBeTruthy();
  }
});

test("#805: a single-prompt topic shows no 'Another question' button", () => {
  mountView({ intro: TOPIC, prompts: [PROMPTS[0]] });
  emit(viewFrame([]));

  expect(screen.getByText(PROMPTS[0])).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Another question" })).toBeNull();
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
  expect(document.querySelector("[data-opening-question]")).toBeNull();
  expect(screen.queryByRole("button", { name: "Load earlier messages" })).toBeNull();
});

test("#805: the first typed reply is sent cleanly and carries the displayed opening prompt index", async () => {
  const { container } = mountView({ intro: TOPIC, prompts: [...PROMPTS] });
  emit(viewFrame([]));
  fireEvent.click(screen.getByRole("button", { name: "Another question" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Is retribution ever fair?" } });
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });

  await waitFor(() => expect(submittedInputs()).toEqual(["Is retribution ever fair?"]));
  const submit = clientFrames(agent.sent).find((frame) => frame.method === "submit");
  expect(submit?.method === "submit" ? submit.params.openingPromptIndex : undefined).toBe(1);
  expect(submittedInputs()).not.toContain(PROMPTS[1]);

  emit(viewFrame([userEntry(1, "Is retribution ever fair?"), assistantEntry(2, "Consider desert first.")]));
  await waitFor(() => expect(screen.getByText("Is retribution ever fair?")).toBeTruthy());
  const transcript = transcriptOf(container);
  expect(transcript).toContain(STATEMENT);
  expect(transcript).not.toContain(PROMPTS[1]);
  expect(document.querySelector("[data-opening-question]")).toBeNull();

  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Does desert justify cruelty?" } });
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
  await waitFor(() => expect(submittedInputs()).toEqual(["Is retribution ever fair?", "Does desert justify cruelty?"]));
  const submits = clientFrames(agent.sent).filter((frame) => frame.method === "submit");
  expect(submits).toHaveLength(2);
  expect(submits[1]?.method === "submit" && "openingPromptIndex" in submits[1].params).toBe(false);
});

test("#805: a resumed thread sends no openingPromptIndex on later turns", async () => {
  mountView({ intro: TOPIC, prompts: [...PROMPTS] });
  emit(viewFrame([userEntry(1, "An earlier question"), assistantEntry(2, "An earlier answer")]));

  fireEvent.change(screen.getByRole("textbox"), { target: { value: "A later reply" } });
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });

  await waitFor(() => expect(submittedInputs()).toEqual(["A later reply"]));
  const submit = clientFrames(agent.sent).find((frame) => frame.method === "submit");
  expect(submit?.method === "submit" ? "openingPromptIndex" in submit.params : true).toBe(false);
});
