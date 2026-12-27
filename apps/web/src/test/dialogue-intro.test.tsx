import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { clientFrames, contractFetch, entryFixture, fetchPath, helloFrame, viewFrame } from "./helpers";
import { LOCALES } from "@socrates/contract";
import { setLocale, translate } from "@/i18n";
import { routeTree } from "@/routeTree.gen";

type AgentOptions = {
  agent: string;
  name: string;
  enabled?: boolean;
  onOpen?: (event: { target: unknown }) => void;
  onMessage?: (event: { data: string }) => void;
};

const socket = vi.hoisted(
  (): {
    send: ReturnType<typeof vi.fn>;
    addEventListener: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
    readyState: number;
    OPEN: number;
    options: AgentOptions | null;
  } => ({
    send: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    readyState: 1,
    OPEN: 1,
    options: null,
  }),
);

vi.mock("agents/react", () => ({
  useAgent: (options: AgentOptions) => {
    if (options.enabled !== false) socket.options = options;
    return socket;
  },
}));
vi.mock("@/hooks/useVoiceInput", () => ({
  useVoiceInput: () => ({
    state: "idle",
    error: null,
    preview: "",
    prepare: () => {},
    start: async () => {},
    stop: () => {},
  }),
}));
vi.mock("@/components/SocratesCompanion", () => ({ SocratesWindow: () => null, SocratesCompanion: () => null }));

const topic = {
  id: "topic-1",
  title: "電車難題：你會拉桿嗎？",
  statement: "一輛失控電車即將撞上五個人；你可以拉桿讓它轉向另一條軌道，但會撞死一個人。你拉嗎？",
  prompts: ["你的直覺是拉還是不拉？為什麼？"],
  axes: [],
  classroomId: "cls-1",
};

const GUIDANCE = {
  "zh-TW":
    "先讀完下面的討論命題，然後直接說出你的第一個判斷和理由。這裡沒有標準答案，也不會打分數——蘇格拉底會用追問陪你把想法想得更清楚。",
  en: "Read the question below, then say your first judgment and the reason behind it. There are no standard answers here and nothing is graded — Socrates will keep asking questions to help you think it through.",
  es: "Lee la pregunta de abajo y luego di tu primer juicio y el motivo que lo respalda. Aquí no hay respuestas correctas ni calificaciones: Sócrates seguirá preguntando para ayudarte a pensarlo mejor.",
  ja: "下の討論命題を読んでから、最初の判断と理由を直接述べてください。ここに正解はなく、採点もありません——ソクラテスが問いを重ねて、考えをより明確にする手助けをします。",
};

function stubBrowserApis() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

function mount(path: string, handler: (pathname: string) => Response) {
  vi.stubGlobal("fetch", vi.fn(contractFetch(async (input: RequestInfo | URL) => handler(fetchPath(input)))));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function dialogueHandler(pathname: string): Response {
  if (pathname === "/api/me") return Response.json({ id: "u_1", name: "Member", isAdmin: false, emailVerified: true });
  if (pathname === "/api/me/preferences") return Response.json({ dialogueGuidance: "multiplist" });
  if (pathname === "/api/notifications") return Response.json({ items: [], unread: 0 });
  if (pathname === "/api/activities/act-1") {
    return Response.json({
      id: "act-1",
      classroomId: "cls-1",
      classroomName: "Ethics",
      participantId: "p_member",
      participantKind: "member",
      mode: "live",
      topic,
      status: "active",
      finishedAt: null,
    });
  }
  return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
}

function tryHandler(pathname: string): Response {
  if (pathname === "/api/me") return Response.json(null);
  if (pathname === "/api/solo/guest") {
    return Response.json({ guestId: "g_abc", threadId: "solo_try", expiresAt: "2026-12-09T00:00:00.000Z" });
  }
  return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
}

function dialogueTurns(): string[] {
  return [...document.querySelectorAll(".stream-scroll .anim-rise")].map((node) => node.textContent ?? "");
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setLocale("zh-TW");
  socket.options = null;
  socket.send.mockClear();
  stubBrowserApis();
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

test("#804: the first classroom dialogue message is student-facing guidance followed by quoted topic material", async () => {
  mount("/dialogue?activityId=act-1", dialogueHandler);

  await screen.findByText(topic.statement);
  expect(dialogueTurns()[0]?.endsWith(GUIDANCE["zh-TW"])).toBe(true);
  expect(dialogueTurns()).toHaveLength(1);
  expect(document.querySelector<HTMLElement>("[data-intro-statement]")?.textContent).toBe(topic.statement);
  expect(screen.getByText("討論命題")).toBeTruthy();
  expect(screen.getByRole("button", { name: topic.prompts[0] })).toBeTruthy();
});

test("#804: the raw statement never plays the role of a Socrates bubble", async () => {
  mount("/dialogue?activityId=act-1", dialogueHandler);
  await screen.findByText(topic.statement);

  for (const turn of dialogueTurns()) {
    expect(turn).not.toContain(topic.statement);
  }
  expect(document.querySelectorAll("[data-intro-statement]")).toHaveLength(1);
});

const LANGS = LOCALES;

test("#804: the opening guidance is student-facing in every interface language", async () => {
  for (const locale of LANGS) {
    const guidance = GUIDANCE[locale];
    localStorage.clear();
    socket.options = null;
    cleanup();
    setLocale(locale);
    mount("/dialogue?activityId=act-1", dialogueHandler);
    await screen.findByText(topic.statement);
    expect(dialogueTurns()[0]?.endsWith(guidance)).toBe(true);
    expect(document.querySelector<HTMLElement>("[data-intro-statement]")?.textContent).toBe(topic.statement);
  }
});

test("#804: the topic quote and label persist while the guidance and prompts give way to the transcript", async () => {
  mount("/dialogue?activityId=act-1", dialogueHandler);
  await screen.findByText(topic.statement);
  expect(screen.getByText("討論命題")).toBeTruthy();

  socket.options?.onOpen?.({ target: socket });
  socket.options?.onMessage?.({ data: JSON.stringify(helloFrame()) });
  socket.options?.onMessage?.({
    data: JSON.stringify(
      viewFrame([
        entryFixture({ id: 1, kind: "pi.user", text: "我會拉桿" }),
        entryFixture({ id: 2, kind: "pi.assistant", text: "為什麼？" }),
      ]),
    ),
  });

  await waitFor(() => expect(screen.getByText("我會拉桿")).toBeTruthy());
  expect(screen.getByText("討論命題")).toBeTruthy();
  expect(document.querySelector<HTMLElement>("[data-intro-statement]")?.textContent).toBe(topic.statement);
  expect(screen.queryByRole("button", { name: topic.prompts[0] })).toBeNull();
  expect(dialogueTurns().some((turn) => turn.endsWith(GUIDANCE["zh-TW"]))).toBe(false);
  expect(screen.getByText("為什麼？")).toBeTruthy();
});

test.each(LANGS)(
  "#805: the %s guest trial offers three prompts and sends the selected one once",
  {
    timeout: 15000,
  },
  async (locale) => {
    setLocale(locale);
    const selected = translate(locale, "chat_suggest_2");
    mount("/try", tryHandler);
    fireEvent.click(
      await screen.findByRole("radio", { name: (label) => label.includes(translate(locale, "guidance_multiplist")) }),
    );
    fireEvent.click(screen.getByRole("button", { name: translate(locale, "guidance_start") }));
    await screen.findByText(translate(locale, "guest_trial_statement"));
    const prompts = [translate(locale, "chat_suggest_1"), selected, translate(locale, "chat_suggest_3")];
    const group = screen.getByRole("group", { name: translate(locale, "admin_topic_prompts") });
    expect(within(group).getAllByRole("button")).toHaveLength(3);
    for (const name of prompts)
      expect(within(group).getByRole<HTMLButtonElement>("button", { name }).disabled).toBe(true);
    const submissions = () =>
      clientFrames(socket.send.mock.calls.map(([raw]) => String(raw)))
        .filter((frame) => frame.method === "submit")
        .map((frame) => frame.params.input);
    expect(submissions()).toEqual([]);
    act(() => {
      socket.options?.onOpen?.({ target: socket });
      socket.options?.onMessage?.({ data: JSON.stringify(helloFrame()) });
      socket.options?.onMessage?.({ data: JSON.stringify(viewFrame([])) });
    });
    const button = within(group).getByRole<HTMLButtonElement>("button", { name: selected });
    await waitFor(() => expect(button.disabled).toBe(false));
    expect(submissions()).toEqual([]);
    const input = screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: translate(locale, "dlg_input_placeholder"),
    });
    fireEvent.change(input, { target: { value: "What is justice?" } });
    expect(input.value).toBe("What is justice?");
    expect(submissions()).toEqual([]);
    fireEvent.change(input, { target: { value: "" } });
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(submissions()).toEqual([selected]));
    act(() => {
      socket.options?.onMessage?.({
        data: JSON.stringify(viewFrame([entryFixture({ id: 1, kind: "pi.user", text: selected })], undefined, 1)),
      });
    });
    await waitFor(() => expect(screen.queryByText(translate(locale, "guest_trial_statement"))).toBeNull());
    for (const name of prompts) expect(screen.queryByRole("button", { name })).toBeNull();
    expect(screen.queryByRole("group", { name: translate(locale, "admin_topic_prompts") })).toBeNull();
    expect(screen.getByText(selected)).toBeTruthy();
    expect(submissions()).toEqual([selected]);
  },
);

test("#804: the guest trial keeps its own Socrates greeting and all three starter buttons", {
  timeout: 15000,
}, async () => {
  mount("/try", tryHandler);
  fireEvent.click(await screen.findByRole("radio", { name: /我常想知道/ }));
  fireEvent.click(screen.getByRole("button", { name: translate("zh-TW", "guidance_start") }));

  await waitFor(() => expect(dialogueTurns()[0]?.includes("你好，我是蘇格拉底。")).toBe(true), { timeout: 5000 });
  for (const key of ["chat_suggest_1", "chat_suggest_2", "chat_suggest_3"] as const) {
    expect(screen.getByRole("button", { name: translate("zh-TW", key) })).toBeTruthy();
  }
  expect(document.querySelector("[data-intro-statement]")).toBeNull();
  expect(screen.queryByText("討論命題")).toBeNull();
});
