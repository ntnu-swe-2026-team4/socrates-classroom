import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { contractFetch, entryFixture, fetchPath, helloFrame, viewFrame } from "./helpers";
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
  prompts: ["你的直覺是拉還是不拉？為什麼？"] as const,
  axes: [],
  classroomId: "cls-1",
};

const GUIDANCE = {
  "zh-TW":
    "先讀完下面的討論命題，然後直接說出你的第一個判斷和理由。這裡沒有標準答案，也不會打分數——蘇格拉底會用追問陪你把想法想得更清楚。",
  en: "Read the question below, then say your first judgment and the reason behind it. There are no standard answers here and nothing is graded — Socrates will keep asking questions to help you think it through.",
  es: "Lee la pregunta de abajo y luego di tu primer juicio y el motivo que lo respalda. Aquí no hay respuestas correctas ni calificaciones: Sócrates seguirá preguntando para ayudarte a pensarlo mejor.",
  ja: "下の討論命題を読んでから、最初の判断と理由を直接述べてください。ここに正解はなく、採点もありません——ソクラテスが問いを重ねて、考えをより明確にする手助けをします。",
  de: "Lies die Frage unten und nenne dann dein erstes Urteil sowie deinen Grund dafür. Es gibt keine Standardantworten und nichts wird benotet — Sokrates wird weiter fragen, um dir beim Durchdenken zu helfen.",
  fr: "Lisez la question ci-dessous, puis exprimez votre premier jugement et la raison qui le motive. Il n'y a pas de réponse standard et rien n'est noté — Socrate continuera à vous poser des questions pour vous aider à approfondir votre réflexion.",
  pt: "Leia a pergunta abaixo e diga seu primeiro julgamento e a razão por trás dele. Não há respostas certas aqui e nada vale nota — Sócrates continuará fazendo perguntas para ajudar você a refletir.",
  ko: "아래 질문을 읽고 처음 드는 판단과 이유를 말해 보세요. 정답도 채점도 없습니다 — 소크라테스가 계속 질문을 던지며 스스로 깊이 생각하도록 도와줄 것입니다.",
  th: "อ่านคำถามด้านล่าง แล้วบอกการตัดสินใจแรกและเหตุผลของคุณ ที่นี่ไม่มีคำตอบตายตัวและไม่มีการให้คะแนน โสเครติสจะคอยถามคำถามเพื่อช่วยให้คุณขบคิดให้รอบด้าน",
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
  if (pathname === "/api/me")
    return Response.json({ id: "u_1", name: "Member", isAdmin: false, emailVerified: true, isAnonymous: false });
  if (pathname === "/api/me/preferences") return Response.json({ dialogueGuidance: "multiplist" });
  if (pathname === "/api/notifications") return Response.json({ items: [], unread: 0 });
  if (pathname === "/api/activities/act-1") {
    return Response.json({
      id: "act-1",
      classroomId: "cls-1",
      classroomName: "Ethics",
      participantId: "p_member",
      participantKind: "member",
      joinCode: null,
      joinUrl: null,
      mode: "live",
      idleTimeoutMinutes: 5,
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
});

test("#805: the empty classroom dialogue opens with guidance, the quoted statement and a static opening question", async () => {
  mount("/dialogue?activityId=act-1", dialogueHandler);

  await screen.findByText(topic.statement);
  expect(dialogueTurns()[0]?.endsWith(GUIDANCE["zh-TW"])).toBe(true);
  expect(dialogueTurns()).toHaveLength(2);
  expect(dialogueTurns()[1]).toContain(topic.prompts[0]);
  expect(document.querySelector<HTMLElement>("[data-intro-statement]")?.textContent).toBe(topic.statement);
  expect(document.querySelector<HTMLElement>("[data-opening-question]")?.textContent).toContain(topic.prompts[0]);
  expect(screen.getByText("討論命題")).toBeTruthy();
  expect(screen.queryByRole("button", { name: topic.prompts[0] })).toBeNull();
  expect(screen.queryByRole("button", { name: translate("zh-TW", "dlg_another_question") })).toBeNull();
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

test("#805: the topic quote persists while the guidance and opening question give way to the transcript", async () => {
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
  expect(document.querySelector("[data-opening-question]")).toBeNull();
  expect(screen.queryByText(topic.prompts[0])).toBeNull();
  expect(dialogueTurns().some((turn) => turn.endsWith(GUIDANCE["zh-TW"]))).toBe(false);
  expect(screen.getByText("為什麼？")).toBeTruthy();
});

test("#805: the guest trial keeps its greeting and shows one cycling opening question instead of starter buttons", {
  timeout: 15000,
}, async () => {
  mount("/try", tryHandler);

  await waitFor(() => expect(dialogueTurns()[0]?.includes("你好，我是蘇格拉底。")).toBe(true), { timeout: 5000 });
  expect(dialogueTurns()[1]).toContain(translate("zh-TW", "chat_suggest_1"));
  for (const key of ["chat_suggest_1", "chat_suggest_2", "chat_suggest_3"] as const) {
    expect(screen.queryByRole("button", { name: translate("zh-TW", key) })).toBeNull();
  }
  expect(screen.getByRole("button", { name: translate("zh-TW", "dlg_another_question") })).toBeTruthy();
  expect(document.querySelector("[data-intro-statement]")).toBeNull();
  expect(screen.queryByText("討論命題")).toBeNull();
});
