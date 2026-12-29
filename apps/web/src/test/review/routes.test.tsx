import type { ReactNode } from "react";
import { contractFetch, fetchInit, fetchMockOf, fetchPath, helloFrame, must } from "../helpers";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { focusManager, onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { activityLiveOptions } from "@/api/queries";
import { setLocale } from "@/i18n";
import { onExpression } from "@/lib/companion";
import { rememberClassroomInvite, takeClassroomInvite } from "@/lib/classroomInvite";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

const agent = vi.hoisted((): { options: null | { onMessage?: (event: { data: unknown }) => void } } => ({
  options: null,
}));
vi.mock("agents/react", () => ({
  useAgent: (options: { enabled?: boolean; onMessage?: (event: { data: unknown }) => void }) => {
    if (options.enabled !== false) agent.options = options;
    return {
      send: () => {},
      readyState: 0,
      OPEN: 1,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
  },
}));

let greeted = false;

function emitView<T extends { id: number }>(entries: T[]) {
  if (!greeted) {
    greeted = true;
    agent.options?.onMessage?.({ data: JSON.stringify(helloFrame()) });
  }
  agent.options?.onMessage?.({
    data: JSON.stringify({
      type: "event",
      event: "view",
      seq: 0,
      cursor: entries.at(-1)?.id ?? 0,
      view: { conversation: { id: 1 }, entries, docs: {} },
    }),
  });
}

const topic = {
  id: "topic-1",
  title: "Invitation topic",
  statement: "Discuss justice",
  summary: "A dilemma",
  prompts: [],
  axes: [],
  classroomId: "class-1",
};
const history = [
  {
    id: 1,
    conversationId: "c1",
    kind: "pi.user",
    model: [{ role: "user", content: "My saved question" }],
  },
  {
    id: 2,
    conversationId: "c1",
    kind: "pi.assistant",
    model: [{ role: "assistant", content: [{ type: "text", text: "The saved reply" }] }],
  },
];

beforeEach(() => {
  localStorage.clear();
  setLocale("en");
  greeted = false;
  agent.options = null;
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "student-1", name: "Student", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/join/abcdef": {
            scope: "classroom",
            code: "abcdef",
            classroomName: "Class",
            activities: [{ activityId: "activity-1", topic }],
          },
          "/api/activities/activity-1": {
            id: "activity-1",
            classroomId: "class-1",
            classroomName: "Class",
            participantId: "p_1",
            participantKind: "member",
            joinCode: null,
            joinUrl: null,
            mode: "live",
            idleTimeoutMinutes: 5,
            topic,
            status: "active",
            finishedAt: null,
          },
          "/api/topics": [topic],
        };
        if (path.endsWith("socrates.glb")) return new Response(new Uint8Array());
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const liveActivity = {
  id: "activity-1",
  classroomId: "class-1",
  classroomName: "Class",
  participantId: "p_1",
  participantKind: "member",
  joinCode: null,
  joinUrl: null,
  mode: "live",
  idleTimeoutMinutes: 5,
  topic,
  status: "active",
  finishedAt: null,
};

function roomSummary(role: "teacher" | "student") {
  return {
    id: "class-1",
    name: "Class",
    role,
    teacherName: "Teacher",
    memberCount: 3,
    code: role === "teacher" ? "abcdef" : null,
    url: role === "teacher" ? "http://localhost/join/abcdef" : null,
    currentActivities: [],
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

async function loadLocation(url: string, responses: Record<string, unknown>, statuses: Record<string, number> = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), {
          status: statuses[path] ?? 200,
          headers: { "Content-Type": "application/json" },
        });
      }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [url] }),
    context: { queryClient: client },
  });
  await router.load();
  const location = router.state.location;
  client.clear();
  return location;
}

async function loadPath(url: string, responses: Record<string, unknown>, statuses: Record<string, number> = {}) {
  return (await loadLocation(url, responses, statuses)).pathname;
}

async function mountRoute(url: string, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [url] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return () => {
    cleanup();
    client.clear();
  };
}

test("F01: a signed-out visitor picks guest and gets the name field and required consent", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": null,
          "/api/join/abcdef": {
            scope: "classroom",
            code: "abcdef",
            classroomName: "Class",
            activities: [{ activityId: "activity-1", topic }],
          },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/join/abcdef");
  try {
    expect(await screen.findByRole("heading", { name: "Invitation topic" })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Your name" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Join as a guest/ }));
    expect(await screen.findByRole("textbox", { name: "Your name" })).toBeTruthy();
    expect(screen.getByRole("checkbox")).toHaveProperty("checked", false);
    expect(screen.getByRole("button", { name: "Start the dialogue" })).toBeTruthy();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("F01b: a signed-in user joins under their account name without retyping it", async () => {
  const dispose = await mountRoute("/join/abcdef");
  try {
    expect(await screen.findByText(/You'll join as/)).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Your name" })).toBeNull();
    expect(screen.getByRole("button", { name: "Sign out and switch account" })).toBeTruthy();
    expect(screen.getByRole("checkbox")).toHaveProperty("checked", false);
  } finally {
    dispose();
  }
});

test("F03: real dialogue route restores the user bubble rather than an assistant bubble", async () => {
  const dispose = await mountRoute("/dialogue?activityId=activity-1");
  try {
    await waitFor(() => expect(agent.options).not.toBeNull());
    emitView(history);
    const question = await screen.findByText("My saved question");
    await screen.findByText("The saved reply");
    await waitFor(() => expect(question.closest(".flex-row-reverse")).not.toBeNull());
    expect(screen.getByText("The saved reply").closest(".flex-row-reverse")).toBeNull();
  } finally {
    dispose();
  }
});

test("#569: a visitor to an empty classroom sees a sign-in prompt that preserves the invite and draft", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": null,
          "/api/join/abcdef": { scope: "classroom", code: "abcdef", classroomName: "Class", activities: [] },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return Response.json(responses[path]);
      }),
    ),
  );
  const dispose = await mountRoute("/join/abcdef?draft=why%20so");
  try {
    await screen.findByText(/no live activity in progress/i);
    const login = await screen.findByRole("link", { name: /sign in/i });
    const next = new URL(login.getAttribute("href") ?? "", "http://localhost");
    expect(next.pathname).toBe("/login");
    expect(next.searchParams.get("next")).toBe("/join/abcdef?draft=why%20so");
    expect(screen.queryByRole("button", { name: /join as a guest/i })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#569: consent enrolls a signed-in student in an empty classroom without starting a dialogue", async () => {
  const user = { id: "student-1", name: "Student", isAdmin: false, emailVerified: true };
  const requests: string[] = [];
  let joinBody: unknown;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf((url, init) => {
        requests.push(url.pathname);
        if (url.pathname === "/api/me") return Response.json(user);
        if (url.pathname === "/api/join/abcdef")
          return Response.json({ scope: "classroom", code: "abcdef", classroomName: "Class", activities: [] });
        if (url.pathname === "/api/join" && init.method === "POST") {
          joinBody = JSON.parse(typeof init.body === "string" ? init.body : "{}");
          return Response.json({ kind: "classroom_only", user, classroomId: "class-1", activityId: null });
        }
        if (url.pathname === "/api/classrooms") return Response.json([roomSummary("student")]);
        if (url.pathname === "/api/classrooms/class-1/activities")
          return Response.json({ items: [], nextCursor: null });
        throw new Error(`Unexpected request: ${url.pathname}`);
      }),
    ),
  );
  localStorage.setItem("socrates_activity", "previous");
  const dispose = await mountRoute("/join/abcdef?draft=why%20so");
  try {
    const enroll = await screen.findByRole("button", { name: "Join classroom" });
    expect(enroll).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(enroll);
    await screen.findByText("No topic in progress.");
    expect(joinBody).toEqual({ code: "abcdef", tosAccepted: true });
    expect(requests.filter((path) => path.startsWith("/api/activities/"))).toEqual([]);
    expect(localStorage.getItem("socrates_activity")).toBe("previous");
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#569: if sign-in expires before enrolling in an empty classroom, the page returns to the sign-in prompt", async () => {
  let expired = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf((url) => {
        if (url.pathname === "/api/me") {
          return Response.json(
            expired ? null : { id: "student-1", name: "Student", isAdmin: false, emailVerified: true },
          );
        }
        if (url.pathname === "/api/join/abcdef") {
          return Response.json({ scope: "classroom", code: "abcdef", classroomName: "Class", activities: [] });
        }
        if (url.pathname === "/api/join") {
          expired = true;
          return Response.json({ code: "unauthorized", message: "Sign in" }, { status: 401 });
        }
        throw new Error(`Unexpected request: ${url.pathname}`);
      }),
    ),
  );
  const dispose = await mountRoute("/join/abcdef");
  try {
    const enroll = await screen.findByRole("button", { name: "Join classroom" });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(enroll);
    expect(await screen.findByRole("link", { name: /sign in/i })).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#569: a provider login landing restores a remembered six-code invite with its draft once", async () => {
  sessionStorage.clear();
  rememberClassroomInvite("/join/abc123?draft=why%20so");
  const location = await loadLocation("/home", {
    "/api/me": { id: "student-1", name: "Student", isAdmin: false, emailVerified: true },
    "/api/join/abc123": { scope: "classroom", code: "abc123", classroomName: "Class", activities: [] },
  });
  expect(location.pathname).toBe("/join/abc123");
  expect(location.search).toMatchObject({ draft: "why so" });
  expect(takeClassroomInvite()).toBeUndefined();
});

test("#90: an emotion already in the loaded history does not replay an expression", async () => {
  const heard: Array<string | null> = [];
  const stop = onExpression((name) => heard.push(name));
  const dispose = await mountRoute("/dialogue?activityId=activity-1");
  try {
    await waitFor(() => expect(agent.options).not.toBeNull());
    emitView([
      ...history,
      {
        id: 3,
        conversationId: "c1",
        kind: "app.emotion",
        data: { emotion: "happy", confidence: 0.9, probabilities: { happy: 0.9 } },
      },
    ]);
    await screen.findByText("The saved reply");
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(heard).toEqual([]);
  } finally {
    stop();
    dispose();
  }
});

test("#185: a signed-in teacher creates a classroom inline from the index and lands on its page", async () => {
  const created: Array<{ path: string; body: unknown }> = [];
  let createdRoom = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const path = url.pathname;
        if (path === "/api/classrooms" && init.method === "POST") {
          created.push({ path, body: JSON.parse(typeof init.body === "string" ? init.body : "{}") });
          createdRoom = true;
          return new Response(
            JSON.stringify({ classroomId: "class-9", code: "code999", url: "http://localhost/join/code999" }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }
        const room = {
          id: "class-9",
          name: "My class",
          role: "teacher",
          teacherName: "Teacher",
          memberCount: 1,
          code: "code999",
          url: "http://localhost/join/code999",
          currentActivities: [],
          createdAt: "2026-01-01T00:00:00.000Z",
        };
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/classrooms": createdRoom ? [room] : [],
          "/api/classrooms/class-9/activities": { items: [], nextCursor: null },
          "/api/classrooms/class-9/topics": [],
          "/api/config": { reportAxes: "ai" },
          "/api/topics": [],
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/classrooms?view=teaching");
  try {
    fireEvent.click(await screen.findByRole("button", { name: "New class" }));
    fireEvent.change(await screen.findByRole("textbox", { name: "Classroom name" }), {
      target: { value: "My class" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create classroom" }));
    expect(await screen.findByRole("heading", { name: "My class" })).toBeTruthy();
    expect(created.map((call) => call.body)).toEqual([{ name: "My class" }]);
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#185: the classroom page covers the retired wizard flow: AI topic → start the activity", async () => {
  const generatedTopic = {
    id: "gen_123_0",
    title: "Generated topic",
    statement: "A generated dilemma",
    prompts: ["Why?"],
    axes: [],
  };
  const persisted = { ...generatedTopic, id: "topic-persisted", classroomId: "class-9" };
  const generatedTask = {
    id: "bg_1",
    kind: "topic_generation",
    status: "ready",
    progress: 100,
    title: "justice",
    classroomId: "class-9",
    direction: "justice",
    drafts: [generatedTopic],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    error: null,
  };
  const activity = {
    classroomId: "class-9",
    code: "code999",
    url: "http://localhost/join/code999",
    activityId: "activity-9",
    mode: "live",
    joinCode: "ghjkmn",
    joinUrl: "http://localhost/join/ghjkmn",
    idleTimeoutMinutes: 5,
  };
  const calls: Array<{ path: string; body: unknown }> = [];
  let generated = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const path = url.pathname;
        if (init.method === "POST" && path === "/api/topics/generate") generated = true;
        if (init.method === "POST" && path !== "/api/topics/generate") {
          calls.push({ path, body: JSON.parse(typeof init.body === "string" ? init.body : "{}") });
        }
        const topicAdded = calls.some((call) => call.path === "/api/classrooms/class-9/topics");
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/config": { reportAxes: "ai" },
          "/api/topics": [],
          "/api/topics/generate": generatedTask,
          "/api/background-tasks": [generatedTask],
          "/api/classrooms": [
            {
              id: "class-9",
              name: "Class 9",
              role: "teacher",
              teacherName: "Teacher",
              memberCount: 3,
              code: "code999",
              url: "http://localhost/join/code999",
              currentActivities: [],
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          ],
          "/api/classrooms/class-9/activities": { items: [], nextCursor: null },
          "/api/classrooms/class-9/topics": topicAdded ? [persisted] : [],
        };
        if (init.method === "POST" && path === "/api/classrooms/class-9/activities") {
          return new Response(JSON.stringify(activity), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (init.method === "POST" && path === "/api/classrooms/class-9/topics") {
          return new Response(JSON.stringify(persisted), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        const body = path === "/api/background-tasks" ? (generated ? [generatedTask] : []) : responses[path];
        return new Response(JSON.stringify(body), {
          status:
            init.method === "POST" && path === "/api/topics/generate"
              ? 202
              : init.method === "POST" && path !== "/api/topics/generate"
                ? 201
                : 200,
          headers: { "Content-Type": "application/json" },
        });
      }),
    ),
  );
  const dispose = await mountRoute("/classrooms/class-9");
  try {
    fireEvent.click(await screen.findByRole("button", { name: /Add a topic/ }));
    fireEvent.click(await screen.findByRole("tab", { name: "AI generate" }));
    const direction = await screen.findByPlaceholderText("Topic direction");
    fireEvent.change(direction, { target: { value: "justice" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    fireEvent.click(await screen.findByRole("button", { name: /Generated topic/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add to topics" }));
    await waitFor(() => expect(calls.some((call) => call.path === "/api/classrooms/class-9/topics")).toBe(true));

    const startSection = (await screen.findByRole("button", { name: "Start activity" })).closest("section");
    expect(startSection).not.toBeNull();
    if (!(startSection instanceof HTMLElement)) throw new Error("start activity section not found");
    const activitySection = within(startSection);
    fireEvent.click(await activitySection.findByRole("button", { name: /Generated topic/ }));
    fireEvent.click(activitySection.getByRole("button", { name: "Start activity" }));
    await waitFor(() => expect(calls.length).toBe(2));

    expect(calls.map((call) => call.path)).toEqual([
      "/api/classrooms/class-9/topics",
      "/api/classrooms/class-9/activities",
    ]);
    expect(must(calls[0], "topic gen call").body).toMatchObject({
      title: "Generated topic",
      statement: "A generated dilemma",
    });
    expect(must(calls[1], "start call").body).toMatchObject({
      topicId: "topic-persisted",
      mode: "live",
      idleTimeoutMinutes: 5,
      reportAxes: "ai",
    });
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#123: picking a generated candidate adds the resolved default topic without an axes editor", async () => {
  const matched = {
    id: "t_fx_trolley",
    title: "電車難題：你會拉桿嗎？",
    statement: "一輛失控電車即將撞上五個人。你拉嗎？",
    prompts: ["你的直覺是拉還是不拉？為什麼？"],
    axes: [{ name: "拉桿的理由", left: "看結果：救多數", right: "看手段：不能親手害人" }],
    sourceLang: "zh",
    axesSourceLang: "zh",
  };
  const matchedTask = {
    id: "bg_2",
    kind: "topic_generation",
    status: "ready",
    progress: 100,
    title: "電車難題",
    classroomId: "class-9",
    direction: "電車難題",
    drafts: [matched],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    error: null,
  };
  const calls: Array<{ path: string; body: unknown }> = [];
  let generated = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const path = url.pathname;
        if (init.method === "POST" && path === "/api/topics/generate") generated = true;
        if (init.method === "POST") calls.push({ path, body: JSON.parse(String(init.body)) });
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/config": { reportAxes: "teacher" },
          "/api/topics": [],
          "/api/topics/generate": matchedTask,
          "/api/background-tasks": [matchedTask],
          "/api/classrooms": [
            {
              id: "class-9",
              name: "Class 9",
              role: "teacher",
              teacherName: "Teacher",
              memberCount: 3,
              code: "code999",
              url: "http://localhost/join/code999",
              currentActivities: [],
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          ],
          "/api/classrooms/class-9/activities": { items: [], nextCursor: null },
          "/api/classrooms/class-9/topics": calls.some((call) => call.path === "/api/classrooms/class-9/topics")
            ? [{ ...matched, id: "topic-persisted", classroomId: "class-9" }]
            : [],
        };
        if (path === "/api/classrooms/class-9/topics" && init.method === "POST") {
          return new Response(JSON.stringify({ ...matched, id: "topic-persisted", classroomId: "class-9" }), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        const body = path === "/api/background-tasks" ? (generated ? [matchedTask] : []) : responses[path];
        return new Response(JSON.stringify(body), {
          status:
            init.method === "POST" && path === "/api/topics/generate"
              ? 202
              : init.method === "POST" && path !== "/api/topics/generate"
                ? 201
                : 200,
          headers: { "Content-Type": "application/json" },
        });
      }),
    ),
  );
  const dispose = await mountRoute("/classrooms/class-9?tab=topics");
  try {
    fireEvent.click(await screen.findByRole("tab", { name: "AI generate" }));
    const direction = await screen.findByPlaceholderText("Topic direction");
    fireEvent.change(direction, { target: { value: "電車難題" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    fireEvent.click(await screen.findByRole("button", { name: /電車難題/ }));
    expect(screen.queryByLabelText("What this axis asks 1")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Add to topics" }));
    await waitFor(() => expect(calls.some((call) => call.path === "/api/classrooms/class-9/topics")).toBe(true));
    const createCall = calls.find((call) => call.path === "/api/classrooms/class-9/topics");
    expect(must(createCall, "create call").body).toMatchObject({
      title: "電車難題：你會拉桿嗎？",
      statement: "一輛失控電車即將撞上五個人。你拉嗎？",
      prompts: ["你的直覺是拉還是不拉？為什麼？"],
      sourceLang: "zh",
    });
    expect(must(createCall, "create call").body).not.toHaveProperty("axes");
    expect(must(createCall, "create call").body).not.toHaveProperty("axesLang");
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("classroom cards replace the current topic title when the interface language changes", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const path = url.pathname;
        if (path === "/api/me")
          return Response.json({
            id: "teacher-1",
            name: "Teacher",
            isAdmin: false,
            emailVerified: false,
            isAnonymous: false,
          });
        if (path !== "/api/classrooms") throw new Error(`Unexpected request: ${path}`);
        const lang = new Headers(init.headers).get("Accept-Language");
        return Response.json([
          {
            ...roomSummary("teacher"),
            currentActivities: [
              {
                activityId: "activity-1",
                topicId: "topic-1",
                topicTitle: lang === "es" ? "Bibliotecas de herramientas" : "Tool libraries",
                topicStatement: "",
                translationStatus: "ready",
                mode: "live",
                idleTimeoutMinutes: 5,
                createdAt: "2026-01-01T00:00:00.000Z",
              },
            ],
          },
        ]);
      }),
    ),
  );
  const dispose = await mountRoute("/classrooms?view=teaching");
  try {
    expect(await screen.findByText("Tool libraries")).toBeTruthy();
    act(() => setLocale("es"));
    expect(await screen.findByText("Bibliotecas de herramientas")).toBeTruthy();
    expect(screen.queryByText("Tool libraries")).toBeNull();
  } finally {
    dispose();
  }
});

test("the classroom list keeps joined courses and managed classrooms on separate views", async () => {
  const rooms = [
    { ...roomSummary("student"), id: "class-joined", name: "Joined course" },
    { ...roomSummary("teacher"), id: "class-owned", name: "Owned classroom" },
  ];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "user-1", name: "User", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/classrooms": rooms,
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  let dispose = await mountRoute("/classrooms");
  try {
    expect(await screen.findByRole("heading", { name: "Joined course" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "My courses" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Owned classroom" })).toBeNull();
    expect(screen.queryByRole("button", { name: "New class" })).toBeNull();
    dispose();
    dispose = await mountRoute("/classrooms?view=teaching");
    expect(await screen.findByRole("heading", { name: "Owned classroom" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Manage classrooms" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Joined course" })).toBeNull();
    expect(screen.getByRole("button", { name: "New class" })).toBeTruthy();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("t.live: a classroom member who is not the owner is redirected to the classroom", async () => {
  const path = await loadPath("/t/live/activity-1", {
    "/api/me": { id: "student-1", name: "Student", isAdmin: false, emailVerified: false, isAnonymous: false },
    "/api/activities/activity-1": liveActivity,
    "/api/classrooms": [roomSummary("student")],
  });
  expect(path).toBe("/classrooms/class-1");
});

test("t.live: the classroom owner stays on the live page", async () => {
  const path = await loadPath("/t/live/activity-1", {
    "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false },
    "/api/activities/activity-1": liveActivity,
    "/api/classrooms": [roomSummary("teacher")],
  });
  expect(path).toBe("/t/live/activity-1");
});

test("#571: the live page offers a way back to its classroom", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/activities/activity-1": liveActivity,
          "/api/classrooms": [roomSummary("teacher")],
        };
        if (!(path in responses))
          return new Response(JSON.stringify({ message: "Conflict", code: "conflict" }), {
            status: 409,
            headers: { "Content-Type": "application/json" },
          });
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/t/live/activity-1");
  const link = await screen.findByRole("link", { name: "Back to classroom" });
  expect(link.getAttribute("href")).toBe("/classrooms/class-1");
  dispose();
});

test("t.live: a non-member is redirected to the classroom list", async () => {
  const path = await loadPath(
    "/t/live/activity-1",
    {
      "/api/me": { id: "student-1", name: "Student", isAdmin: false, emailVerified: false, isAnonymous: false },
      "/api/activities/activity-1": { message: "Forbidden", code: "forbidden" },
    },
    { "/api/activities/activity-1": 403 },
  );
  expect(path).toBe("/classrooms");
});

test("join error surfaces the code-specific message (ApiError from @/api, not shared)", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        if (path === "/api/me") {
          return new Response("null", { headers: { "Content-Type": "application/json" } });
        }
        if (path === "/api/join/abcdef") {
          return new Response(
            JSON.stringify({
              scope: "classroom",
              code: "abcdef",
              classroomName: "Class",
              activities: [{ activityId: "activity-1", topic }],
            }),
            {
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        if (path === "/api/join" && req.method === "POST") {
          return new Response(JSON.stringify({ message: "name_taken", code: "name_taken" }), {
            status: 409,
            headers: { "Content-Type": "application/json" },
          });
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const dispose = await mountRoute("/join/abcdef");
  try {
    fireEvent.click(await screen.findByRole("button", { name: /Join as a guest/ }));
    const name = await screen.findByRole("textbox", { name: "Your name" });
    fireEvent.change(name, { target: { value: "Late Joiner" } });
    const consent = screen.getByRole("checkbox");
    fireEvent.click(consent);
    const submit = screen.getByRole("button", { name: "Start the dialogue" });
    await waitFor(() => expect(submit).toHaveProperty("disabled", false));
    fireEvent.click(submit);
    expect(await screen.findByText(/already taken/)).toBeTruthy();
  } finally {
    dispose();
  }
});

test("#181: a failing identity check on /home redirects to login instead of erroring", async () => {
  const path = await loadPath("/home", { "/api/me": { message: "壞了", code: "internal_error" } }, { "/api/me": 500 });
  expect(path).toBe("/login");
});

test("visiting /home redirects a signed-in user to classrooms", async () => {
  const path = await loadPath("/home", {
    "/api/me": { id: "user-1", name: "Rui", isAdmin: false, emailVerified: true, isAnonymous: false },
    "/api/classrooms": [],
  });
  expect(path).toBe("/classrooms");
});

function stubStoaObservers() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

test("#178: the colonnade login page renders provider buttons from the probe and no demo or guest entry", async () => {
  stubStoaObservers();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": null,
          "/api/auth/providers": { providers: ["google", "facebook"] },
          "/api/notifications": {
            items: [{ id: "n1", title: "Maintenance window", body: "", createdAt: "2026-01-01T00:00:00.000Z" }],
            unread: null,
          },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/login");
  try {
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
    expect((await screen.findByRole("link", { name: "Sign in with Google" })).getAttribute("href")).toBe(
      "/api/auth/oauth/google/start",
    );
    expect(screen.getByRole("link", { name: "Sign in with Facebook" }).getAttribute("href")).toBe(
      "/api/auth/oauth/facebook/start",
    );
    expect(screen.getByTitle("Back to the story").getAttribute("href")).toBe("/");
    expect(screen.queryByRole("link", { name: "Back to the story" })).toBeNull();
    expect(screen.getByRole("link", { name: "Forgot password?" }).getAttribute("href")).toBe("/forgot-password");
    expect(screen.getByLabelText("Have an invite code?")).toBeTruthy();
    expect(screen.getByText("Maintenance window")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Continue as guest" })).toBeNull();
    expect(screen.queryByRole("button", { name: /demo teacher/ })).toBeNull();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("the login megaphone opens a notice center listing every announcement and closes from the same corner", async () => {
  stubStoaObservers();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": null,
          "/api/auth/providers": { providers: [] },
          "/api/notifications": {
            items: [
              { id: "n2", title: "Newest notice", body: "Details", createdAt: "2026-02-01T00:00:00.000Z" },
              { id: "n1", title: "Older notice", body: "", createdAt: "2026-01-01T00:00:00.000Z" },
            ],
            unread: null,
          },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/login");
  try {
    const megaphone = await screen.findByRole("button", { name: "System announcements · 2" });
    expect(megaphone.querySelector("[data-notice-dot]")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "System announcements" })).toBeNull();
    fireEvent.click(megaphone);
    const center = screen.getByRole("region", { name: "System announcements" });
    expect(within(center).getByText("Newest notice")).toBeTruthy();
    expect(within(center).getByText("Older notice")).toBeTruthy();
    const close = screen.getByRole("button", { name: "Close announcements" });
    expect(close.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(close);
    expect(screen.queryByRole("region", { name: "System announcements" })).toBeNull();
    const reopened = screen.getByRole("button", { name: "System announcements · 2" });
    expect(reopened.querySelector("[data-notice-dot]")).toBeNull();
    expect(localStorage.getItem("socrates_notice_seen")).toBe("2026-02-01T00:00:00.000Z");
    fireEvent.click(reopened);
    expect(screen.getByRole("region", { name: "System announcements" })).toBeTruthy();
    const backdrop = document.querySelector<HTMLElement>("[data-notice-backdrop]");
    if (!backdrop) throw new Error("backdrop missing");
    fireEvent.click(backdrop);
    expect(screen.queryByRole("region", { name: "System announcements" })).toBeNull();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#178: an unconfigured probe disables the buttons and a failed feed hides the notice bar", async () => {
  stubStoaObservers();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const status = path === "/api/notifications" ? 401 : 200;
        const responses: Record<string, unknown> = {
          "/api/me": null,
          "/api/auth/providers": { providers: [] },
          "/api/notifications": { message: "unauthorized", code: "unauthorized" },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), {
          status,
          headers: { "Content-Type": "application/json" },
        });
      }),
    ),
  );
  const dispose = await mountRoute("/login");
  try {
    expect(await screen.findByRole("button", { name: "Sign in with Google · Not configured" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign in with Facebook · Not configured" })).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Announcements")).toBeNull());
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

function stubLoginPage(login?: { status: number; code: string }) {
  stubStoaObservers();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        if (path === "/api/auth/login" && login) {
          return new Response(JSON.stringify({ message: login.code, code: login.code }), {
            status: login.status,
            headers: { "Content-Type": "application/json" },
          });
        }
        const responses: Record<string, unknown> = {
          "/api/me": null,
          "/api/auth/providers": { providers: [] },
          "/api/notifications": { items: [], unread: null },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
}

test.each([
  ["account_disabled", "This account has been disabled. Please contact an administrator."],
  ["oauth_state_invalid", "The sign-in timed out. Please try signing in again."],
  ["oauth_email_unverified", "The email on this third-party account is not verified. Verify it, then sign in again."],
  ["oauth_failed", "Third-party sign-in failed. Please try again."],
])("#317: returning to /login with error=%s explains the reason", async (code, message) => {
  stubLoginPage();
  const dispose = await mountRoute(`/login?error=${code}`);
  try {
    expect((await screen.findByRole("alert")).textContent).toBe(message);
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("the sign-in form reserves the register-only rows without exposing them", async () => {
  stubLoginPage();
  const dispose = await mountRoute("/login");
  try {
    await screen.findByRole("link", { name: "Forgot password?" });
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByLabelText("Display name")).toBeNull();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "I don't have an account" }));
    expect(screen.getByRole("checkbox")).toHaveProperty("checked", false);
    expect(screen.getByLabelText("Display name")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Forgot password?" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "I already have an account" }));
    expect(screen.queryByLabelText("Display name")).toBeNull();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test.each([
  [403, "account_disabled", "This account has been disabled. Please contact an administrator."],
  [429, "rate_limited", "Too many attempts. Please try again later."],
  [401, "unauthorized", "Wrong email or password."],
  [422, "validation", "Check the email format; passwords need at least 8 characters."],
  [500, "internal_error", "Something went wrong"],
])("#317: a password sign-in rejected with %i %s explains the reason", async (status, code, message) => {
  stubLoginPage({ status, code });
  const dispose = await mountRoute("/login");
  try {
    fireEvent.change(await screen.findByRole("textbox", { name: "Email" }), { target: { value: "a@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
    const submit = screen
      .getAllByRole("button", { name: "Sign in" })
      .find((button) => button.getAttribute("type") === "submit");
    if (!submit) throw new Error("submit button missing");
    fireEvent.click(submit);
    expect((await screen.findByRole("alert")).textContent).toBe(message);
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#178: a signed-in admin landing on /login is redirected to the admin console", async () => {
  const path = await loadPath("/login", {
    "/api/me": { id: "admin-1", name: "Admin", isAdmin: true, emailVerified: false, isAnonymous: false },
  });
  expect(path).toBe("/admin");
});

test("#178: register mode gates the account form on name, email, password, and consent", async () => {
  stubStoaObservers();
  const calls: Array<{ path: string; body: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        if (req.method === "POST") calls.push({ path, body: req.json ?? {} });
        const responses: Record<string, unknown> = {
          "/api/me": null,
          "/api/auth/providers": { providers: [] },
          "/api/notifications": { items: [], unread: null },
          "/api/auth/signup": {
            id: "user-9",
            name: "New User",
            isAdmin: false,
            emailVerified: false,
            isAnonymous: false,
            classroomId: null,
          },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }),
    ),
  );
  const dispose = await mountRoute("/login?mode=register");
  try {
    const submit = await screen.findByRole("button", { name: "Create account" });
    expect(submit).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByRole("textbox", { name: "Display name" }), { target: { value: "New User" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), { target: { value: "new@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Pw7qx9Kz2Vt!mQe" } });
    expect(submit).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(submit).toHaveProperty("disabled", false);
    fireEvent.click(submit);
    await waitFor(() =>
      expect(calls).toEqual([
        {
          path: "/api/auth/signup",
          body: { name: "New User", email: "new@example.com", password: "Pw7qx9Kz2Vt!mQe", tosAccepted: true },
        },
      ]),
    );
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#617: register validation copy states the 15–128 setting rule", async () => {
  stubStoaObservers();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        if (path === "/api/auth/signup") {
          return Response.json({ code: "validation", message: "invalid" }, { status: 422 });
        }
        const responses: Record<string, unknown> = {
          "/api/me": null,
          "/api/auth/providers": { providers: [] },
          "/api/notifications": { items: [], unread: null },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/login?mode=register");
  try {
    fireEvent.change(await screen.findByRole("textbox", { name: "Display name" }), { target: { value: "New User" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), { target: { value: "new@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Pw7qx9Kz2Vt!mQe" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Check the email format; passwords need 15–128 characters.",
    );
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#797: signup lands the new account inside the default classroom", async () => {
  stubStoaObservers();
  const signedUp = {
    id: "user-9",
    name: "New User",
    isAdmin: false,
    emailVerified: false,
    isAnonymous: false,
    classroomId: "c-default",
  };
  let me: unknown = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        if (path === "/api/me") return Response.json(me);
        if (path === "/api/auth/providers") return Response.json({ providers: [] });
        if (path === "/api/auth/signup" && req.method === "POST") {
          me = signedUp;
          return Response.json(signedUp);
        }
        if (path === "/api/classrooms") {
          return Response.json([
            {
              id: "c-default",
              name: "Demo",
              role: "student",
              teacherName: "Demo",
              memberCount: 1,
              code: null,
              url: null,
              currentActivities: [],
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          ]);
        }
        if (path === "/api/classrooms/c-default/topics") return Response.json([]);
        if (path === "/api/classrooms/c-default/activities") return Response.json({ items: [], nextCursor: null });
        if (path === "/api/config") return Response.json({ reportAxes: "ai" });
        if (path.endsWith("socrates.glb")) return new Response(new Uint8Array());
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/login?mode=register"] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  try {
    const submit = await screen.findByRole("button", { name: "Create account" });
    fireEvent.change(screen.getByRole("textbox", { name: "Display name" }), { target: { value: "New User" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), { target: { value: "new@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Pw7qx9Kz2Vt!mQe" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(submit);
    await waitFor(() => expect(router.state.location.pathname).toBe("/classrooms/c-default"));
  } finally {
    cleanup();
    client.clear();
    vi.unstubAllGlobals();
  }
});

test("#797: an explicit next beats the default-classroom landing for invite recovery", async () => {
  stubStoaObservers();
  const token = "a".repeat(32);
  const signedUp = {
    id: "user-9",
    name: "New User",
    isAdmin: false,
    emailVerified: false,
    isAnonymous: false,
    classroomId: "c-default",
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        if (path === "/api/me") return Response.json(null);
        if (path === "/api/auth/providers") return Response.json({ providers: [] });
        if (path === "/api/auth/signup" && req.method === "POST") return Response.json(signedUp);
        if (path === `/api/classroom-invites/${token}`) {
          return Response.json({
            classroomId: "c-invite",
            classroomName: "Invited",
            activityId: null,
            scope: "classroom",
            expiresAt: null,
            finishedAt: null,
            topic,
          });
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [`/login?mode=register&next=/join/i/${token}`] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  try {
    const submit = await screen.findByRole("button", { name: "Create account" });
    fireEvent.change(screen.getByRole("textbox", { name: "Display name" }), { target: { value: "New User" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), { target: { value: "new@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Pw7qx9Kz2Vt!mQe" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(submit);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/join/i/${token}`));
  } finally {
    cleanup();
    client.clear();
    vi.unstubAllGlobals();
  }
});

test("#302: the login hint refers to guests instead of students across all locales", async () => {
  stubStoaObservers();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": null,
          "/api/auth/providers": { providers: [] },
          "/api/notifications": { items: [], unread: null },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/login");
  try {
    expect(
      await screen.findByText("Sign in, register, or continue as a guest — every route starts your Socratic dialogue."),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /繁體中文 · 中/ }));
    expect(await screen.findByText("登入、註冊或訪客進入——三種方式都能直接開始蘇格拉底對話。")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Español · ES" }));
    expect(
      await screen.findByText(
        "Inicia sesión, regístrate o entra como invitado: todas las opciones inician tu diálogo socrático.",
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "日本語 · JA" }));
    expect(
      await screen.findByText("サインイン・新規登録・ゲスト参加のどれでも、ソクラテス対話をすぐに始められます。"),
    ).toBeTruthy();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#243 review: a signed-out /dialogue without an activity redirects straight to login", async () => {
  const path = await loadPath("/dialogue", { "/api/me": null });
  expect(path).toBe("/login");
});

test("#243 review: a signed-in join hitting name_taken shows account guidance, not the pick-another-name hint", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        const me = { id: "student-1", name: "Student", isAdmin: false, emailVerified: false, isAnonymous: false };
        if (path === "/api/me") {
          return new Response(JSON.stringify(me), { headers: { "Content-Type": "application/json" } });
        }
        if (path === "/api/join/abcdef") {
          return new Response(
            JSON.stringify({
              scope: "classroom",
              code: "abcdef",
              classroomName: "Class",
              activities: [{ activityId: "activity-1", topic }],
            }),
            {
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        if (path === "/api/join" && req.method === "POST") {
          return new Response(JSON.stringify({ message: "name_taken", code: "name_taken" }), {
            status: 409,
            headers: { "Content-Type": "application/json" },
          });
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const dispose = await mountRoute("/join/abcdef");
  try {
    expect(await screen.findByText(/You'll join as/)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Start the dialogue" }));
    expect(await screen.findByText(/switch accounts/i)).toBeTruthy();
    expect(screen.queryByText(/already taken — pick another/i)).toBeNull();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#243 review: a signed-in join still reaches home when fetching the activity fails", async () => {
  const me = { id: "student-1", name: "Student", isAdmin: false, emailVerified: false, isAnonymous: false };
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        if (path === "/api/me") {
          return new Response(JSON.stringify(me), { headers: { "Content-Type": "application/json" } });
        }
        if (path === "/api/join/abcdef") {
          return new Response(
            JSON.stringify({
              scope: "classroom",
              code: "abcdef",
              classroomName: "Class",
              activities: [{ activityId: "activity-1", topic }],
            }),
            {
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        if (path === "/api/join" && req.method === "POST") {
          return new Response(
            JSON.stringify({ user: me, activityId: "activity-1", participantId: "p_2", kind: "member" }),
            { headers: { "Content-Type": "application/json" } },
          );
        }
        if (path === "/api/activities/activity-1") {
          return new Response(JSON.stringify({ message: "壞了", code: "internal_error" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (path === "/api/classrooms") {
          return new Response(JSON.stringify([]), { headers: { "Content-Type": "application/json" } });
        }
        if (path.endsWith("socrates.glb")) return new Response(new Uint8Array());
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/join/abcdef"] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  try {
    expect(await screen.findByText(/You'll join as/)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Start the dialogue" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/classrooms"));
    expect(screen.queryByRole("alert")).toBeNull();
  } finally {
    cleanup();
    client.clear();
    vi.unstubAllGlobals();
  }
});

test("F01c: a signed-in join posts without a name", async () => {
  let joinBody: Record<string, unknown> | null = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        const me = { id: "student-1", name: "Student", isAdmin: false, emailVerified: false, isAnonymous: false };
        const responses: Record<string, unknown> = {
          "/api/me": me,
          "/api/join/abcdef": {
            scope: "classroom",
            code: "abcdef",
            classroomName: "Class",
            activities: [{ activityId: "activity-1", topic }],
          },
          "/api/activities/activity-1": {
            id: "activity-1",
            classroomId: "class-1",
            classroomName: "Class",
            participantId: "p_2",
            participantKind: "member",
            joinCode: null,
            joinUrl: null,
            mode: "live",
            idleTimeoutMinutes: 5,
            topic,
            status: "active",
            finishedAt: null,
          },
        };
        if (path === "/api/join" && req.method === "POST") {
          const parsed: unknown = req.json;
          if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
            joinBody = Object.fromEntries(Object.entries(parsed).map(([key, value]) => [key, value]));
          }
          return new Response(
            JSON.stringify({ user: me, activityId: "activity-1", participantId: "p_2", kind: "member" }),
            { headers: { "Content-Type": "application/json" } },
          );
        }
        if (path === "/api/classrooms")
          return new Response(JSON.stringify([]), { headers: { "Content-Type": "application/json" } });
        if (path === "/api/classrooms/class-1/topics")
          return new Response(JSON.stringify([]), { headers: { "Content-Type": "application/json" } });
        if (path.endsWith("socrates.glb")) return new Response(new Uint8Array());
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/join/abcdef");
  try {
    expect(await screen.findByText(/You'll join as/)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Start the dialogue" }));
    await waitFor(() => expect(joinBody).not.toBeNull());
    expect(joinBody).toMatchObject({ code: "abcdef", tosAccepted: true });
    expect(joinBody).not.toHaveProperty("name");
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

function stubClassroomActivitySwitch(onInvite: (activityId: string) => Promise<Response> | Response) {
  const topicA = {
    id: "topic-a",
    classroomId: "class-1",
    title: "Topic A",
    statement: "Statement A",
    prompts: [],
    axes: [],
  };
  const topicB = {
    id: "topic-b",
    classroomId: "class-1",
    title: "Topic B",
    statement: "Statement B",
    prompts: [],
    axes: [],
  };
  let currentActivities = [
    {
      activityId: "activity-a",
      topicId: topicA.id,
      topicTitle: topicA.title,
      topicStatement: topicA.statement,
      translationStatus: "ready",
      mode: "live",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];
  let activities = [
    {
      id: "activity-a",
      mode: "live",
      topicTitle: topicA.title,
      createdAt: "2026-01-01T00:00:00.000Z",
      finishedAt: null,
    },
  ];
  class TestSocket extends EventTarget {
    close() {}
  }
  vi.stubGlobal("WebSocket", TestSocket);
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const path = url.pathname;
        const json = (body: unknown, status = 200) =>
          new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
        if (path === "/api/me")
          return json({ id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false });
        if (path === "/api/classrooms") return json([{ ...roomSummary("teacher"), currentActivities }]);
        if (path === "/api/classrooms/class-1/topics") return json([topicA, topicB]);
        if (path === "/api/topics") return json([]);
        if (path === "/api/config") return json({ reportAxes: "ai" });
        if (path === "/api/classrooms/class-1/members") {
          return json({ items: [], nextCursor: null, teacher: { id: "teacher-1", name: "Teacher" } });
        }
        if (path === "/api/classrooms/class-1/invites" && init.method === "GET") {
          return json({ items: [], nextCursor: null });
        }
        if (path === "/api/classrooms/class-1/activities" && init.method === "GET") {
          return json({ items: activities, nextCursor: null });
        }
        if (path === "/api/activities/activity-b") {
          return json({
            id: "activity-b",
            classroomId: "class-1",
            classroomName: "Class",
            participantId: null,
            participantKind: "member",
            mode: "live",
            topic: topicB,
            status: "active",
            finishedAt: null,
          });
        }
        if (path === "/api/activities/activity-b/live") return json({ message: "Conflict", code: "conflict" }, 409);
        if (path === "/api/classrooms/class-1/activities" && init.method === "POST") {
          currentActivities = [
            ...currentActivities,
            {
              activityId: "activity-b",
              topicId: topicB.id,
              topicTitle: topicB.title,
              topicStatement: topicB.statement,
              translationStatus: "ready",
              mode: "live",
              createdAt: "2026-01-02T00:00:00.000Z",
            },
          ];
          activities = [
            {
              id: "activity-b",
              mode: "live",
              topicTitle: topicB.title,
              createdAt: "2026-01-02T00:00:00.000Z",
              finishedAt: null,
            },
            ...activities,
          ];
          return json(
            {
              classroomId: "class-1",
              code: "abcdef",
              url: "http://localhost/join/abcdef",
              activityId: "activity-b",
              mode: "live",
            },
            201,
          );
        }
        if (path === "/api/classrooms/class-1/invites" && init.method === "POST") {
          const parsed: unknown = JSON.parse(typeof init.body === "string" ? init.body : "{}");
          const activityId: unknown =
            typeof parsed === "object" && parsed !== null ? Reflect.get(parsed, "activityId") : undefined;
          if (typeof activityId !== "string" || activityId.length === 0) {
            throw new Error("Expected activityId in classroom invite payload");
          }
          return await onInvite(activityId);
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
}

test("#314: starting a new live activity on the classroom page resets the activity invite card", async () => {
  const inviteCalls: string[] = [];
  stubClassroomActivitySwitch((activityId) => {
    inviteCalls.push(activityId);
    const token = activityId === "activity-a" ? "tok-a" : "tok-b";
    return new Response(
      JSON.stringify({
        id: `iv_${token}`,
        classroomId: "class-1",
        activityId,
        scope: "activity_guest",
        token,
        url: `/join/i/${token}`,
        createdAt: "2026-01-01T00:00:00.000Z",
        expiresAt: "2026-12-01T00:00:00.000Z",
        revokedAt: null,
      }),
      { status: 201, headers: { "Content-Type": "application/json" } },
    );
  });
  const dispose = await mountRoute("/classrooms/class-1?tab=members");
  try {
    const scope = await screen.findByLabelText("Invitation type");
    fireEvent.change(scope, { target: { value: "activity_guest" } });
    const create = screen.getByRole("button", { name: "Create an invite link" });
    await waitFor(() => expect(create).toHaveProperty("disabled", false));
    fireEvent.click(create);
    expect(await screen.findByText(/\/join\/i\/tok-a/)).toBeTruthy();

    fireEvent.click(screen.getByRole("link", { name: "Activities" }));
    expect(await screen.findByRole("heading", { name: "Topic A" })).toBeTruthy();
    const startSection = screen.getByRole("heading", { name: "Start a new topic" }).closest("section");
    if (!(startSection instanceof HTMLElement)) throw new Error("start activity section not found");
    fireEvent.click(await within(startSection).findByRole("button", { name: /Topic B/ }));
    fireEvent.click(screen.getByRole("button", { name: "Start activity" }));
    expect(await screen.findByRole("heading", { name: "Live dashboard" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("link", { name: "Back to classroom" }));
    expect(await screen.findByRole("heading", { name: "Topic B" })).toBeTruthy();

    fireEvent.click(await screen.findByRole("link", { name: "Members" }));
    fireEvent.change(await screen.findByLabelText("Invitation type"), { target: { value: "activity_guest" } });
    const nextCreate = screen.getByRole("button", { name: "Create an invite link" });
    await waitFor(() => expect(nextCreate).toHaveProperty("disabled", false));
    expect(screen.queryByText(/\/join\/i\/tok-a/)).toBeNull();
    fireEvent.click(nextCreate);
    expect(await screen.findByText(/\/join\/i\/tok-b/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Activity"), { target: { value: "activity-a" } });
    expect(screen.queryByText(/\/join\/i\/tok-b/)).toBeNull();
    expect(inviteCalls).toEqual(["activity-a", "activity-b"]);
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#314: an in-flight invite creation for the previous activity does not populate the new activity card", async () => {
  const pending: { resolve: ((response: Response) => void) | null } = { resolve: null };
  stubClassroomActivitySwitch((activityId) => {
    if (activityId !== "activity-a") throw new Error(`Unexpected invite activity: ${activityId}`);
    return new Promise<Response>((resolve) => {
      pending.resolve = resolve;
    });
  });
  const dispose = await mountRoute("/classrooms/class-1?tab=members");
  try {
    fireEvent.change(await screen.findByLabelText("Invitation type"), { target: { value: "activity_guest" } });
    const create = screen.getByRole("button", { name: "Create an invite link" });
    await waitFor(() => expect(create).toHaveProperty("disabled", false));
    fireEvent.click(create);
    await waitFor(() => expect(pending.resolve).not.toBeNull());

    fireEvent.click(screen.getByRole("link", { name: "Activities" }));
    expect(await screen.findByRole("heading", { name: "Topic A" })).toBeTruthy();
    const startSection = screen.getByRole("heading", { name: "Start a new topic" }).closest("section");
    if (!(startSection instanceof HTMLElement)) throw new Error("start activity section not found");
    fireEvent.click(await within(startSection).findByRole("button", { name: /Topic B/ }));
    fireEvent.click(screen.getByRole("button", { name: "Start activity" }));
    expect(await screen.findByRole("heading", { name: "Live dashboard" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("link", { name: "Back to classroom" }));
    expect(await screen.findByRole("heading", { name: "Topic B" })).toBeTruthy();

    fireEvent.click(await screen.findByRole("link", { name: "Members" }));
    fireEvent.change(await screen.findByLabelText("Invitation type"), { target: { value: "activity_guest" } });
    const nextCreate = screen.getByRole("button", { name: "Create an invite link" });
    await waitFor(() => expect(nextCreate).toHaveProperty("disabled", false));

    pending.resolve?.(
      new Response(
        JSON.stringify({
          id: "iv_tok-a",
          classroomId: "class-1",
          activityId: "activity-a",
          scope: "activity_guest",
          token: "tok-a",
          url: "/join/i/tok-a",
          createdAt: "2026-01-01T00:00:00.000Z",
          expiresAt: "2026-12-01T00:00:00.000Z",
          revokedAt: null,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(screen.queryByText(/\/join\/i\/tok-a/)).toBeNull();
    expect(nextCreate).toHaveProperty("disabled", false);
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#182: prioritizes flags, pages a large roster, and searches all students", async () => {
  const user = userEvent.setup();
  const asOf = "2026-11-23T01:00:00.000Z";
  const students = Array.from({ length: 1000 }, (_, index) => ({
    id: String(index),
    name: `Student ${String(index).padStart(4, "0")}`,
    kind: "member",
    status: index === 999 ? "active" : "not_started",
    rounds: index === 999 ? 2 : 0,
    lastActiveAt: index === 999 ? asOf : null,
    concludedAt: null,
    conclusionProposed: false,
    flags: index === 999 ? [{ id: "1", type: "off_topic" }] : [],
    tone: index === 999 ? "confused" : null,
    mode: null,
  }));
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/activities/activity-1": liveActivity,
          "/api/classrooms": [roomSummary("teacher")],
          "/api/activities/activity-1/live": {
            activityId: "activity-1",
            idleTimeoutMinutes: 5,
            status: "active",
            finishedAt: null,
            joinCode: null,
            joinUrl: null,
            asOf,
            systemHealth: { kind: "healthy" },
            byokQuota: { kind: "unused" },
            students,
          },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return Response.json(responses[path]);
      }),
    ),
  );
  const dispose = await mountRoute("/t/live/activity-1");
  try {
    const table = await screen.findByRole("table", { name: "Live student roster" });
    const firstPage = within(table).getAllByRole("row");
    expect(firstPage).toHaveLength(51);
    expect(must(firstPage[1], "second row").textContent).toContain("Student 0999");
    expect(must(firstPage[1], "second row").textContent).toContain("ToneConfused");
    expect(must(firstPage[2], "third row").textContent).toContain("No tone yet");
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(within(table).queryByText("Student 0999")).toBeNull();
    await user.type(screen.getByRole("searchbox", { name: "Search students" }), "0842");
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(within(table).getByText("Student 0842")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Finish & view report" }));
    const dialog = await screen.findByRole("alertdialog", { name: "End this activity?" });
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
  } finally {
    dispose();
  }
});

const LIVE_ASOF = "2026-11-23T01:00:00.000Z";

function liveStudent(
  id: string,
  name: string,
  status: string,
  lastActiveAt: string | null,
  concludedAt: string | null,
  conclusionProposed = false,
) {
  return {
    id,
    name,
    kind: "member",
    status,
    rounds: 3,
    lastActiveAt,
    concludedAt,
    conclusionProposed,
    flags: [],
    tone: null,
    mode: null,
  };
}

async function mountLiveRoster(students: unknown[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/activities/activity-1": liveActivity,
          "/api/classrooms": [roomSummary("teacher")],
          "/api/activities/activity-1/live": {
            activityId: "activity-1",
            joinCode: null,
            joinUrl: null,
            idleTimeoutMinutes: 5,
            asOf: LIVE_ASOF,
            status: "active",
            finishedAt: null,
            systemHealth: { kind: "healthy" },
            byokQuota: { kind: "unused" },
            students,
          },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return Response.json(responses[path]);
      }),
    ),
  );
  const dispose = await mountRoute("/t/live/activity-1");
  const table = await screen.findByRole("table", { name: "Live student roster" });
  const names = () =>
    within(table)
      .getAllByRole("rowheader")
      .map((cell) => cell.textContent);
  return { table, names, dispose };
}

test("#666: an ended student is labelled, filterable, and listed after everyone still talking", async () => {
  const user = userEvent.setup();
  const { table, names, dispose } = await mountLiveRoster([
    liveStudent("a", "Ended Ann", "concluded", "2026-11-23T00:10:00.000Z", "2026-11-23T00:12:00.000Z"),
    liveStudent("b", "Idle Ivy", "idle", "2026-11-23T00:50:00.000Z", null),
    liveStudent("c", "Active Al", "active", LIVE_ASOF, null),
  ]);
  try {
    expect(names()).toEqual(["Idle Ivy", "Active Al", "Ended Ann"]);
    expect(must(within(table).getAllByRole("row")[3], "ended row").textContent).toContain("Ended");
    await user.selectOptions(screen.getByRole("combobox", { name: "Status" }), "concluded");
    expect(names()).toEqual(["Ended Ann"]);
  } finally {
    dispose();
  }
});

test("#666: among ended students, the one who finished earliest is listed last", async () => {
  const { names, dispose } = await mountLiveRoster([
    liveStudent("a", "Ended Ann", "concluded", "2026-11-23T00:10:00.000Z", "2026-11-23T00:12:00.000Z"),
    liveStudent("d", "Ended Bob", "concluded", "2026-11-23T00:40:00.000Z", "2026-11-23T00:42:00.000Z"),
    liveStudent("e", "Ended Cy", "concluded", "2026-11-23T00:30:00.000Z", "2026-11-23T00:32:00.000Z"),
  ]);
  try {
    expect(names()).toEqual(["Ended Bob", "Ended Cy", "Ended Ann"]);
  } finally {
    dispose();
  }
});

test("#666: a student the model proposed to end is labelled without changing the status or the order", async () => {
  const { table, names, dispose } = await mountLiveRoster([
    liveStudent("a", "Proposed Pat", "active", LIVE_ASOF, null, true),
    liveStudent("b", "Plain Pam", "active", LIVE_ASOF, null),
    liveStudent("c", "Ended Ed", "concluded", "2026-11-23T00:10:00.000Z", "2026-11-23T00:12:00.000Z", true),
  ]);
  try {
    expect(names()).toEqual(["Plain Pam", "Proposed Pat", "Ended Ed"]);
    const rows = within(table).getAllByRole("row");
    expect(must(rows[2], "proposed row").textContent).toContain("Proposed to end");
    expect(must(rows[1], "plain row").textContent).not.toContain("Proposed to end");
    expect(must(rows[3], "ended row").textContent).not.toContain("Proposed to end");
  } finally {
    dispose();
  }
});

test("#620: the summary counts idle students and explains how each status is decided", async () => {
  const { dispose } = await mountLiveRoster([
    liveStudent("a", "Active Al", "active", "2026-11-23T00:59:30.000Z", null),
    liveStudent("b", "Idle Ivy", "idle", "2026-11-23T00:55:00.000Z", null),
    liveStudent("c", "Idle Ike", "idle", "2026-11-22T23:30:00.000Z", null),
    { ...liveStudent("d", "Silent Sam", "not_started", null, null), rounds: 0 },
  ]);
  try {
    const stat = (label: string) =>
      must(screen.getAllByText(label, { selector: "dt" })[0], label).nextElementSibling?.textContent;
    expect(stat("Students")).toBe("4");
    expect(stat("Recently active")).toBe("1");
    expect(stat("Idle")).toBe("2");
    expect(stat("Not started")).toBe("1");
    const legend = screen.getByText("How is status decided?").closest("details");
    expect(legend?.textContent).toContain("Sent a message in the last 5 minutes.");
    expect(legend?.textContent).toContain("Has spoken, but not in the last 5 minutes.");
  } finally {
    dispose();
  }
});

test("#620: each row shows when the student last spoke, measured against the snapshot time", async () => {
  const { table, dispose } = await mountLiveRoster([
    {
      ...liveStudent("a", "Active Al", "active", "2026-11-23T00:59:30.000Z", null),
      flags: [{ id: "1", type: "off_topic" }],
    },
    liveStudent("b", "Idle Ivy", "idle", "2026-11-23T00:55:00.000Z", null),
    liveStudent("c", "Idle Ike", "idle", "2026-11-22T23:30:00.000Z", null),
    { ...liveStudent("d", "Silent Sam", "not_started", null, null), rounds: 0 },
    { ...liveStudent("e", "Syncing Sue", "unknown", null, null), rounds: null },
  ]);
  try {
    const row = (name: string) => must(within(table).getByText(name).closest("tr"), name).textContent;
    expect(row("Active Al")).toContain("Spoke just now");
    const timestamp = within(table).getByText("Spoke just now", { selector: "time" });
    expect(timestamp.closest("tr")?.classList.contains("bg-flag-wash")).toBe(true);
    expect(timestamp.closest("td")?.classList.contains("text-ink-soft")).toBe(true);
    expect(timestamp.closest(".text-ink-faint")).toBeNull();
    expect(row("Idle Ivy")).toContain("Spoke 5 min ago");
    expect(row("Idle Ike")).toContain("Spoke at");
    expect(row("Silent Sam")).toContain("No messages yet");
    expect(row("Syncing Sue")).not.toMatch(/Spoke|No messages yet/);
  } finally {
    dispose();
  }
});

test("#621: tone labels are readable and students without a signal get an explicit empty state", async () => {
  const { table, dispose } = await mountLiveRoster([
    { ...liveStudent("a", "Classified Cal", "active", LIVE_ASOF, null), tone: "confused" },
    {
      ...liveStudent("b", "Pending Pat", "idle", "2026-11-23T00:55:00.000Z", null),
      flags: [{ id: "1", type: "off_topic" }],
    },
    { ...liveStudent("c", "Silent Sam", "not_started", null, null), rounds: 0 },
    { ...liveStudent("d", "Syncing Sue", "unknown", null, null), rounds: null },
  ]);
  try {
    const row = (name: string) => must(within(table).getByText(name).closest("tr"), name).textContent;
    expect(row("Classified Cal")).toContain("ToneConfused");
    expect(row("Classified Cal")).not.toContain("No tone yet");
    expect(row("Pending Pat")).toContain("No tone yet");
    expect(row("Silent Sam")).toContain("No tone yet");
    expect(row("Syncing Sue")).toContain("No tone yet");
    const pending = within(table).getByRole("row", { name: /Pending Pat/ });
    expect(pending.classList.contains("bg-flag-wash")).toBe(true);
    for (const label of within(table).getAllByText("No tone yet")) {
      expect(label.closest("td")?.classList.contains("text-ink-soft")).toBe(true);
      expect(label.closest(".text-ink-faint")).toBeNull();
    }
  } finally {
    dispose();
  }
});

let liveSystemHealth: unknown = { kind: "healthy" };
let liveByokQuota: unknown = { kind: "unused" };

function stubLiveBoard(state: { status: number; lifecycle: "active" | "finished" }) {
  const liveCalls = { count: 0 };
  liveSystemHealth = { kind: "healthy" };
  liveByokQuota = { kind: "unused" };
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = new URL(input instanceof Request ? input.url : String(input), "http://localhost").pathname;
        if (path === "/api/activities/activity-1/live") {
          liveCalls.count++;
          if (state.status !== 200) {
            const code = state.status === 403 ? "forbidden" : "internal_error";
            return Response.json({ message: code, code }, { status: state.status });
          }
          return Response.json({
            activityId: "activity-1",
            joinCode: null,
            joinUrl: null,
            idleTimeoutMinutes: 5,
            asOf: LIVE_ASOF,
            status: state.lifecycle,
            finishedAt: state.lifecycle === "finished" ? LIVE_ASOF : null,
            systemHealth: liveSystemHealth,
            byokQuota: liveByokQuota,
            students: [liveStudent("a", "Active Al", "active", LIVE_ASOF, null)],
          });
        }
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/activities/activity-1": liveActivity,
          "/api/classrooms": [roomSummary("teacher")],
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return Response.json(responses[path]);
      }),
    ),
  );
  return liveCalls;
}

test("#624: a persistently failing teacher key shows a plain-language health warning that clears on recovery", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  stubLiveBoard({ status: 200, lifecycle: "active" });
  const dispose = await mountRoute("/t/live/activity-1", client);
  try {
    expect(await screen.findByRole("rowheader", { name: "Active Al" })).toBeTruthy();
    expect(screen.queryByText(/temporarily unavailable/)).toBeNull();
    liveSystemHealth = {
      kind: "degraded",
      scope: "teacher",
      providers: ["glm"],
      retryableAt: "2026-11-23T01:02:00.000Z",
    };
    await act(() => client.refetchQueries({ queryKey: activityLiveOptions("activity-1").queryKey }));
    expect((await screen.findByRole("alert")).textContent).toContain("Your AI key (glm) is temporarily unavailable");
    expect(screen.getByRole("alert").textContent).toMatch(/Expected to recover after \d{1,2}:\d{2}/);
    liveSystemHealth = { kind: "healthy" };
    await act(() => client.refetchQueries({ queryKey: activityLiveOptions("activity-1").queryKey }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.getByRole("rowheader", { name: "Active Al" })).toBeTruthy();
  } finally {
    dispose();
  }
});

test("#624: a degraded platform is worded differently from a failing teacher key", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  stubLiveBoard({ status: 200, lifecycle: "active" });
  const dispose = await mountRoute("/t/live/activity-1", client);
  try {
    expect(await screen.findByRole("rowheader", { name: "Active Al" })).toBeTruthy();
    liveSystemHealth = { kind: "degraded", scope: "platform", providers: ["workers-ai"], retryableAt: null };
    await act(() => client.refetchQueries({ queryKey: activityLiveOptions("activity-1").queryKey }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The platform AI service is responding unreliably (workers-ai)");
    expect(alert.textContent).not.toContain("Expected to recover");
    expect(alert.textContent).not.toContain("Your AI key");
  } finally {
    dispose();
  }
});

test("#624: BYOK quota pressure warns before exhaustion and recovers when the quota clears", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  stubLiveBoard({ status: 200, lifecycle: "active" });
  const dispose = await mountRoute("/t/live/activity-1", client);
  try {
    expect(await screen.findByRole("rowheader", { name: "Active Al" })).toBeTruthy();
    liveByokQuota = { kind: "warning", providers: ["glm"] };
    await act(() => client.refetchQueries({ queryKey: activityLiveOptions("activity-1").queryKey }));
    expect((await screen.findByRole("alert")).textContent).toContain("Your AI key (glm) is close to its monthly quota");
    liveByokQuota = { kind: "exhausted", providers: ["glm", "openrouter"] };
    await act(() => client.refetchQueries({ queryKey: activityLiveOptions("activity-1").queryKey }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Your AI key (glm, openrouter) has used up its monthly quota",
    );
    liveByokQuota = { kind: "unused" };
    await act(() => client.refetchQueries({ queryKey: activityLiveOptions("activity-1").queryKey }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  } finally {
    dispose();
  }
});

test("#623: a failed background update keeps the roster, says so, and recovers with Retry", async () => {
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const state = { status: 200, lifecycle: "active" as const };
  stubLiveBoard(state);
  const dispose = await mountRoute("/t/live/activity-1", client);
  try {
    expect(await screen.findByRole("rowheader", { name: "Active Al" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    state.status = 500;
    await act(() => client.refetchQueries({ queryKey: activityLiveOptions("activity-1").queryKey }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Updates unavailable/);
    expect(screen.getByRole("rowheader", { name: "Active Al" })).toBeTruthy();
    state.status = 200;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.getByText(/Updated at/)).toBeTruthy();
  } finally {
    dispose();
  }
});

test("#623: going offline is told apart from a failed update", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  stubLiveBoard({ status: 200, lifecycle: "active" });
  const dispose = await mountRoute("/t/live/activity-1", client);
  try {
    expect(await screen.findByRole("rowheader", { name: "Active Al" })).toBeTruthy();
    act(() => onlineManager.setOnline(false));
    void client.refetchQueries({ queryKey: activityLiveOptions("activity-1").queryKey });
    expect((await screen.findByRole("alert")).textContent).toMatch(/You’re offline/);
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  } finally {
    act(() => onlineManager.setOnline(true));
    dispose();
  }
});

test("#623: a roster the teacher can no longer view offers a way back to the classrooms", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const state = { status: 200, lifecycle: "active" as const };
  stubLiveBoard(state);
  const dispose = await mountRoute("/t/live/activity-1", client);
  try {
    expect(await screen.findByRole("rowheader", { name: "Active Al" })).toBeTruthy();
    state.status = 403;
    await act(() => client.refetchQueries({ queryKey: activityLiveOptions("activity-1").queryKey }));
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("link", { name: "Back to classrooms" }).getAttribute("href")).toBe("/classrooms");
    expect(within(alert).queryByRole("link", { name: "Sign in" })).toBeNull();
  } finally {
    dispose();
  }
});

test("#623: an ended activity is labelled, links to the report and stops refetching", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const calls = stubLiveBoard({ status: 200, lifecycle: "finished" });
  const dispose = await mountRoute("/t/live/activity-1", client);
  try {
    expect(await screen.findByText("Activity ended")).toBeTruthy();
    expect(screen.getByRole("link", { name: "View report" }).getAttribute("href")).toBe("/report/activity-1");
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    act(() => onlineManager.setOnline(true));
    expect(calls.count).toBe(1);
  } finally {
    focusManager.setFocused(undefined);
    dispose();
  }
});

test("#182: announces only new flags and hides the roster after permission is revoked", async () => {
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
  const options = activityLiveOptions("activity-1");
  const asOf = "2026-11-23T01:00:00.000Z";
  let flag = "1";
  let responseStatus = 200;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        if (path === "/api/activities/activity-1/live" && responseStatus !== 200) {
          const code =
            responseStatus === 401 ? "unauthorized" : responseStatus === 403 ? "forbidden" : "internal_error";
          return Response.json({ message: code, code }, { status: responseStatus });
        }
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/activities/activity-1": liveActivity,
          "/api/classrooms": [roomSummary("teacher")],
          "/api/activities/activity-1/live": {
            activityId: "activity-1",
            joinCode: null,
            joinUrl: null,
            idleTimeoutMinutes: 5,
            asOf,
            status: "active",
            finishedAt: null,
            systemHealth: { kind: "healthy" },
            byokQuota: { kind: "unused" },
            students: [
              {
                id: "student",
                name: "Student",
                kind: "member",
                status: "active",
                rounds: 1,
                lastActiveAt: asOf,
                concludedAt: null,
                conclusionProposed: false,
                flags: [{ id: flag, type: "off_topic" }],
                tone: null,
                mode: null,
              },
            ],
          },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return Response.json(responses[path]);
      }),
    ),
  );
  const dispose = await mountRoute("/t/live/activity-1", client);
  try {
    expect(await screen.findByRole("rowheader", { name: "Student" })).toBeTruthy();
    expect(screen.queryByText("New flags: 1")).toBeNull();
    flag = "2";
    await act(() => client.refetchQueries({ queryKey: options.queryKey }));
    expect(await screen.findByText("New flags: 1")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    await act(() => client.refetchQueries({ queryKey: options.queryKey }));
    expect(screen.queryByText("New flags: 1")).toBeNull();
    responseStatus = 500;
    await act(() => client.refetchQueries({ queryKey: options.queryKey }));
    expect(await screen.findByText(/Updates unavailable/)).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "Student" })).toBeTruthy();
    responseStatus = 401;
    await act(() => client.refetchQueries({ queryKey: options.queryKey }));
    const expiredAlert = must(
      (await screen.findByText(/Your session has expired/)).closest<HTMLElement>("[role=alert]"),
      "expired alert",
    );
    expect(within(expiredAlert).getByRole("link", { name: "Sign in" })).toBeTruthy();
    expect(screen.queryByRole("rowheader", { name: "Student" })).toBeNull();
    responseStatus = 403;
    await act(() => client.refetchQueries({ queryKey: options.queryKey }));
    const forbiddenAlert = must(
      (await screen.findByText("You can’t view the roster for this activity.")).closest<HTMLElement>("[role=alert]"),
      "forbidden alert",
    );
    expect(within(forbiddenAlert).queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(screen.queryByRole("rowheader", { name: "Student" })).toBeNull();
  } finally {
    dispose();
  }
});

function stubTestActivitySlots(
  initialSlots: Array<{
    id: string;
    name: string;
    rounds: number;
    lastUtterance: string | null;
    concludedAt: string | null;
  }>,
) {
  let slots = [...initialSlots];
  const createCounts: number[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const path = url.pathname;
        if (path === "/api/activities/activity-1/slots" && init.method === "POST") {
          const parsed: unknown = JSON.parse(typeof init.body === "string" ? init.body : "{}");
          const count: unknown =
            typeof parsed === "object" && parsed !== null ? Reflect.get(parsed, "count") : undefined;
          if (typeof count !== "number") throw new Error("Expected numeric count in slot create payload");
          createCounts.push(count);
          for (let i = 0; i < count; i += 1) {
            const index = slots.length + 1;
            slots = [
              ...slots,
              { id: `slot-${index}`, name: `Test ${index}`, rounds: 0, lastUtterance: "", concludedAt: null },
            ];
          }
          return new Response(JSON.stringify({ activityId: "activity-1", mode: "test", maxSlots: 6, slots }), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          });
        }
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false },
          "/api/activities/activity-1": { ...liveActivity, mode: "test" },
          "/api/classrooms": [roomSummary("teacher")],
          "/api/activities/activity-1/slots": { activityId: "activity-1", mode: "test", maxSlots: 6, slots },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  return createCounts;
}

test("#303: t.live test-slot count input can be cleared with Backspace and retyped to submit", async () => {
  const user = userEvent.setup();
  const createCounts = stubTestActivitySlots([]);
  const dispose = await mountRoute("/t/live/activity-1");
  try {
    const found = await screen.findByRole("spinbutton", { name: "How many to add" });
    if (!(found instanceof HTMLInputElement)) throw new Error("slot count control is not an input");
    const input = found;
    const submit = screen.getByRole("button", { name: "Add test dialogues" });
    await waitFor(() => expect(submit).toHaveProperty("disabled", false));
    expect(input.value).toBe("1");

    await user.click(input);
    await user.keyboard("{Backspace}");
    expect(input.value).toBe("");
    expect(submit).toHaveProperty("disabled", true);
    expect(screen.queryByRole("alert")).toBeNull();

    await user.keyboard("3");
    expect(input.value).toBe("3");
    expect(submit).toHaveProperty("disabled", false);
    expect(screen.getByText("After adding: 3 student analyses in the report")).toBeTruthy();

    await user.click(submit);
    await waitFor(() => expect(createCounts).toEqual([3]));
    await waitFor(() => expect(input.value).toBe("1"));
    expect(await screen.findByText("Test 3")).toBeTruthy();
  } finally {
    dispose();
  }
});

test("#303: t.live test-slot count input rejects out-of-range and non-integer values with inline guidance", async () => {
  const user = userEvent.setup();
  const createCounts = stubTestActivitySlots([
    { id: "slot-1", name: "Test 1", rounds: 0, lastUtterance: "", concludedAt: null },
    { id: "slot-2", name: "Test 2", rounds: 0, lastUtterance: "", concludedAt: null },
  ]);
  const dispose = await mountRoute("/t/live/activity-1");
  try {
    const found = await screen.findByRole("spinbutton", { name: "How many to add" });
    if (!(found instanceof HTMLInputElement)) throw new Error("slot count control is not an input");
    const input = found;
    const submit = screen.getByRole("button", { name: "Add test dialogues" });
    await waitFor(() => expect(submit).toHaveProperty("disabled", false));

    await user.clear(input);
    await user.type(input, "5");
    expect(input.value).toBe("5");
    expect(submit).toHaveProperty("disabled", true);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain("4");

    await user.clear(input);
    await user.type(input, "0");
    expect(input.value).toBe("0");
    expect(submit).toHaveProperty("disabled", true);
    expect(screen.getByRole("alert").textContent).toContain("4");

    await user.clear(input);
    await user.type(input, "1.5");
    expect(input.value).toBe("1.5");
    expect(submit).toHaveProperty("disabled", true);
    expect(screen.getByRole("alert").textContent).toContain("4");

    await user.clear(input);
    await user.type(input, "2{Enter}");
    await waitFor(() => expect(createCounts).toEqual([2]));
    expect(screen.queryByRole("alert")).toBeNull();
  } finally {
    dispose();
  }
});

function stubFailedReport(options: { rooms: Array<ReturnType<typeof roomSummary>> | null; activityError?: boolean }) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const json = (body: unknown, status = 200) =>
          new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
        if (path === "/api/me")
          return json({ id: "user-1", name: "User", isAdmin: false, emailVerified: false, isAnonymous: false });
        if (path === "/api/activities/activity-1/report") {
          return json({ status: "failed", error: { code: "generation_failed" } });
        }
        if (path === "/api/activities/activity-1") {
          if (options.activityError) return json({ code: "internal_error", message: "boom" }, 500);
          return json({ ...liveActivity, status: "finished", finishedAt: "2026-01-01T00:00:00.000Z" });
        }
        if (path === "/api/classrooms") {
          if (options.rooms === null) return json({ code: "internal_error", message: "boom" }, 500);
          return json(options.rooms);
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
}

test("#638: report failed shows student guidance without the teacher button for a classroom student", async () => {
  stubFailedReport({
    rooms: [roomSummary("student"), { ...roomSummary("teacher"), id: "class-other" }],
  });
  const dispose = await mountRoute("/report/activity-1");
  try {
    expect(await screen.findByText("Report generation failed — ask your teacher to run it again.")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(/Finish the activity again/i)).toBeNull();
  } finally {
    dispose();
  }
});

test("#672: report failed shows the teacher regenerate button for the classroom owner", async () => {
  stubFailedReport({ rooms: [roomSummary("teacher")] });
  const dispose = await mountRoute("/report/activity-1");
  try {
    expect(await screen.findByRole("button", { name: "Regenerate report" })).toBeTruthy();
    expect(
      screen.getByText(
        "Report generation failed — the model's response could not be parsed, or something else went wrong.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("Report generation failed — ask your teacher to run it again.")).toBeNull();
  } finally {
    dispose();
  }
});

test("#638: report failed falls back to student guidance when role lookup fails", async () => {
  stubFailedReport({ rooms: null, activityError: true });
  const dispose = await mountRoute("/report/activity-1");
  try {
    expect(await screen.findByText("Report generation failed — ask your teacher to run it again.")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  } finally {
    dispose();
  }
});

test("#316: a loaded report does not fetch activity or classroom lists for the failed-report role check", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const json = (body: unknown) =>
          new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
        if (path === "/api/me")
          return json({ id: "student-1", name: "Student", isAdmin: false, emailVerified: false, isAnonymous: false });
        if (path === "/api/activities/activity-1/report") {
          return json({
            status: "ready",
            report: {
              role: "student",
              topicTitle: topic.title,
              participantName: "Student",
              pseudonym: "Student",
              analysis: null,
              indicators: null,
              engagement: { visibility: "hidden" },
              violations: [],
              positions: [],
            },
          });
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const dispose = await mountRoute("/report/activity-1");
  try {
    expect(await screen.findByRole("heading", { name: "Class report" })).toBeTruthy();
    expect(screen.getByText(topic.title)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download student report PDF" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Download group report PDF" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Download all student reports PDF" })).toBeNull();
  } finally {
    dispose();
  }
});

const engagementFixture = {
  substance: { level: 2, turns: [1, 3], evidence: "Gives short reasons of their own" },
  uptake: { level: 0, turns: [], evidence: "" },
  focus: { level: 3, turns: [2], evidence: "Every line is about the topic" },
};

function stubTeacherReport(visibility: { classReport: boolean; student: boolean }, saveFails = false) {
  const puts: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const path = url.pathname;
        const json = (body: unknown) =>
          new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
        if (path === "/api/me")
          return json({ id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false });
        if (path === "/api/activities/activity-1/engagement-visibility" && init.method === "PUT") {
          const body = JSON.parse(typeof init.body === "string" ? init.body : "{}");
          puts.push(body);
          if (saveFails) {
            return new Response(JSON.stringify({ message: "boom", code: "internal_error" }), {
              status: 500,
              headers: { "Content-Type": "application/json" },
            });
          }
          return json(body);
        }
        if (path === "/api/activities/activity-1/report") {
          return json({
            status: "partial",
            missing: ["class_report"],
            report: {
              role: "teacher",
              topicTitle: topic.title,
              classReport: null,
              engagementVisibility: visibility,
              students: [
                {
                  participantId: "p1",
                  participantName: "Ana",
                  participantKind: "member",
                  pseudonym: "S1",
                  analysis: null,
                  indicators: null,
                  engagement: { visibility: "shown", value: engagementFixture },
                  excerpts: [
                    { turn: 1, assistant: null, student: "My opening" },
                    { turn: 3, assistant: "Why?", student: "My answer" },
                  ],
                  violations: [],
                  positions: [],
                },
              ],
            },
          });
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  return puts;
}

test("#452: teachers can download the group report and a combined set of student reports", async () => {
  stubTeacherReport({ classReport: false, student: false });
  const dispose = await mountRoute("/report/activity-1");
  try {
    expect(await screen.findByRole("button", { name: "Download group report PDF" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download all student reports PDF" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Individual" }));
    expect(screen.getByRole("button", { name: "Download student report PDF" })).toBeTruthy();
  } finally {
    dispose();
  }
});

test("#267: the teacher toggles engagement sharing; both options start off", async () => {
  const puts = stubTeacherReport({ classReport: false, student: false });
  const dispose = await mountRoute("/report/activity-1");
  try {
    const ownFound = await screen.findByRole("checkbox", { name: "Each student's own report" });
    const groupFound = screen.getByRole("checkbox", { name: "The group report" });
    if (!(ownFound instanceof HTMLInputElement) || !(groupFound instanceof HTMLInputElement)) {
      throw new Error("engagement visibility controls are not checkboxes");
    }
    const own = ownFound;
    const group = groupFound;
    expect(own.checked).toBe(false);
    expect(group.checked).toBe(false);
    expect(screen.queryByRole("table")).toBeNull();
    fireEvent.click(own);
    await waitFor(() => expect(puts).toEqual([{ classReport: false, student: true }]));
    await waitFor(() => expect(own.checked).toBe(true));
  } finally {
    dispose();
  }
});

test("#267: a failed save shows an alert and the checkbox goes back to the stored value", async () => {
  const puts = stubTeacherReport({ classReport: false, student: false }, true);
  const dispose = await mountRoute("/report/activity-1");
  try {
    const groupFound = await screen.findByRole("checkbox", { name: "The group report" });
    if (!(groupFound instanceof HTMLInputElement)) throw new Error("group control is not a checkbox");
    const group = groupFound;
    fireEvent.click(group);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(puts).toEqual([{ classReport: true, student: false }]);
    expect(group.checked).toBe(false);
  } finally {
    dispose();
  }
});

test("#267: the group view lists engagement by pseudonym only when shared there", async () => {
  stubTeacherReport({ classReport: true, student: false });
  const dispose = await mountRoute("/report/activity-1");
  try {
    const table = await screen.findByRole("table");
    expect(within(table).getByRole("rowheader", { name: "S1" })).toBeTruthy();
    expect(within(table).queryByText("Ana")).toBeNull();
    expect(
      within(table)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["2/3", "0/3", "3/3"]);
  } finally {
    dispose();
  }
});

test("#267: the teacher's individual view always shows the student's engagement with a single disclosure per cited assessment", async () => {
  stubTeacherReport({ classReport: false, student: false });
  const dispose = await mountRoute("/report/activity-1");
  try {
    fireEvent.click(await screen.findByRole("tab", { name: "Individual" }));
    expect(await screen.findByRole("heading", { name: "Engagement" })).toBeTruthy();
    expect(screen.getByText("Gives short reasons of their own")).toBeTruthy();
    const toggle = screen.getByRole("button", { name: "View cited dialogue (2)" });
    expect(screen.queryByText("My opening")).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByText("My opening")).toBeTruthy();
    expect(screen.getByText("Why?")).toBeTruthy();
    expect(screen.getByText("My answer")).toBeTruthy();
    fireEvent.click(toggle);
    expect(screen.queryByText("My opening")).toBeNull();
    expect(screen.queryByText("My answer")).toBeNull();
    expect(screen.getByText("Turn 2")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Turn 2" })).toBeNull();
    expect(screen.getByText("Not seen in this conversation")).toBeTruthy();
  } finally {
    dispose();
  }
});

test.each([
  [{ visibility: "shown", value: engagementFixture }, true],
  [{ visibility: "hidden" }, false],
])("#267: a student's own report shows engagement only when the server sends it", async (engagement, shown) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const json = (body: unknown) =>
          new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
        if (path === "/api/me")
          return json({ id: "student-1", name: "Student", isAdmin: false, emailVerified: false, isAnonymous: false });
        if (path === "/api/activities/activity-1/report") {
          return json({
            status: "ready",
            report: {
              role: "student",
              topicTitle: topic.title,
              participantName: "Student",
              pseudonym: "S1",
              analysis: null,
              indicators: null,
              engagement,
              violations: [],
              positions: [],
            },
          });
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const dispose = await mountRoute("/report/activity-1");
  try {
    expect(await screen.findByRole("heading", { name: "Class report" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Engagement" }) !== null).toBe(shown);
    expect(screen.queryByRole("checkbox")).toBeNull();
  } finally {
    dispose();
  }
});

test.each([
  "/report/activity-1",
  "/classrooms",
  "/classrooms/room-1?tab=members",
  "/settings?section=keys",
  "/admin",
  "/admin?tab=users",
  "/admin?tab=topics",
  "/t/live/activity-1",
])("#318: a signed-out visit to %s goes to login carrying the address to return to", async (url) => {
  const location = await loadLocation(url, { "/api/me": null });
  expect(location.pathname).toBe("/login");
  expect(location.search).toMatchObject({ next: url });
});

test("#185: the console redirects non-admins away from /admin", async () => {
  const path = await loadPath("/admin", {
    "/api/me": { id: "student-1", name: "Student", isAdmin: false, emailVerified: false, isAnonymous: false },
  });
  expect(path).toBe("/classrooms");
});

const systemTopic = {
  id: "system-topic-1",
  classroomId: null,
  title: "Fairness",
  statement: "Is it always fair to apply the same rules?",
  summary: "Equality and equity",
  prompts: ["Who benefits from uniform rules?"],
  axes: [{ name: "公平", left: "一視同仁", right: "因應情況" }],
  sourceLang: "en",
  axesSourceLang: "zh",
  translationStatuses: { zh: "ready", en: "ready", es: "failed", ja: "unqueued" },
};

function mockSystemTopics(
  write: (path: string, init: RequestInit) => Response = () => {
    throw new Error("Unexpected system topic write");
  },
  read: () => unknown[] = () => [systemTopic],
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const path = url.pathname;
        if (path === "/api/me")
          return Response.json({
            id: "u-admin",
            name: "Admin",
            isAdmin: true,
            emailVerified: false,
            isAnonymous: false,
          });
        if (path === "/api/admin/topics" && init.method === "GET") return Response.json(read());
        if (path.startsWith("/api/admin/topics")) return write(path, init);
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
}

test("#632: an admin can create a system topic with its original content and language", async () => {
  let topics: object[] = [];
  mockSystemTopics(
    (path, init) => {
      expect(path).toBe("/api/admin/topics");
      expect(init.method).toBe("POST");
      expect(init.body).toBeTypeOf("string");
      expect(JSON.parse(String(init.body))).toEqual({
        title: "Justicia",
        statement: "¿Qué hace justa una regla?",
        summary: "Un dilema",
        prompts: ["¿A quién afecta?"],
        axes: [],
        sourceLang: "es",
      });
      const created = {
        ...systemTopic,
        title: "Justicia",
        statement: "¿Qué hace justa una regla?",
        sourceLang: "es",
        translationStatuses: { zh: "pending", en: "pending", es: "ready", ja: "unqueued" },
      };
      topics = [created];
      return Response.json(created, { status: 201 });
    },
    () => topics,
  );
  const dispose = await mountRoute("/admin?tab=topics");
  try {
    fireEvent.click(await screen.findByRole("button", { name: "Add system topic" }));
    const editor = within(screen.getByRole("dialog", { name: "Add system topic" }));
    fireEvent.change(editor.getByLabelText("Topic title"), { target: { value: "Justicia" } });
    fireEvent.change(editor.getByLabelText("Statement"), { target: { value: "¿Qué hace justa una regla?" } });
    fireEvent.change(editor.getByLabelText("Summary"), { target: { value: "Un dilema" } });
    fireEvent.change(editor.getByLabelText("Topic language"), { target: { value: "es" } });
    fireEvent.click(editor.getByRole("button", { name: "Add prompt" }));
    fireEvent.change(editor.getByLabelText("Prompt 1"), { target: { value: "¿A quién afecta?" } });
    fireEvent.click(editor.getByRole("button", { name: "Save topic" }));
    expect(await screen.findByRole("heading", { name: "Justicia" })).toBeTruthy();
  } finally {
    dispose();
  }
});

test("#447: removing the last axis saves a system topic with empty axes", async () => {
  let current = systemTopic;
  mockSystemTopics(
    (path, init) => {
      expect(path).toBe("/api/admin/topics/system-topic-1");
      expect(init.method).toBe("PATCH");
      expect(JSON.parse(String(init.body))).toEqual({
        title: "Fairness",
        statement: "Is it always fair to apply the same rules?",
        summary: "Equality and equity",
        prompts: ["Who benefits from uniform rules?"],
        axes: [],
        sourceLang: "en",
      });
      current = { ...systemTopic, axes: [] };
      return Response.json(current);
    },
    () => [current],
  );
  const dispose = await mountRoute("/admin?tab=topics");
  try {
    fireEvent.click(await screen.findByRole("button", { name: "Edit Fairness" }));
    const editor = within(screen.getByRole("dialog", { name: "Edit system topic" }));
    fireEvent.click(editor.getByRole("button", { name: "Remove this axis 1" }));
    expect(editor.queryByRole("textbox", { name: "What this axis asks 1" })).toBeNull();
    const save = editor.getByRole("button", { name: "Save topic" });
    expect(save).toHaveProperty("disabled", false);
    fireEvent.click(save);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Edit system topic" })).toBeNull());
    expect(await screen.findByRole("heading", { name: "Fairness" })).toBeTruthy();
  } finally {
    dispose();
  }
});

test("#632: editing preserves the source prompt and axis language and can clear a summary", async () => {
  let current = systemTopic;
  mockSystemTopics(
    (path, init) => {
      expect(path).toBe("/api/admin/topics/system-topic-1");
      expect(init.method).toBe("PATCH");
      expect(JSON.parse(String(init.body))).toEqual({
        title: "Fairness revised",
        statement: "Is it always fair to apply the same rules?",
        prompts: ["Who benefits from uniform rules?"],
        axes: [{ name: "公平", left: "一視同仁", right: "因應情況" }],
        sourceLang: "en",
        axesSourceLang: "zh",
      });
      current = { ...systemTopic, title: "Fairness revised", summary: "" };
      return Response.json(current);
    },
    () => [current],
  );
  const dispose = await mountRoute("/admin?tab=topics");
  try {
    fireEvent.click(await screen.findByRole("button", { name: "Edit Fairness" }));
    const editor = within(screen.getByRole("dialog", { name: "Edit system topic" }));
    fireEvent.change(editor.getByLabelText("Topic title"), { target: { value: "Fairness revised" } });
    fireEvent.change(editor.getByLabelText("Summary"), { target: { value: "" } });
    fireEvent.click(editor.getByRole("button", { name: "Save topic" }));
    expect(await screen.findByRole("heading", { name: "Fairness revised" })).toBeTruthy();
  } finally {
    dispose();
  }
});

test("#632: a failed translation can be retried from the system topic list", async () => {
  let current = systemTopic;
  mockSystemTopics(
    (path, init) => {
      expect(path).toBe("/api/admin/topics/system-topic-1/retry");
      expect(init.method).toBe("POST");
      current = { ...systemTopic, translationStatuses: { zh: "ready", en: "ready", es: "pending", ja: "unqueued" } };
      return Response.json({ queued: 1 }, { status: 202 });
    },
    () => [current],
  );
  const dispose = await mountRoute("/admin?tab=topics");
  try {
    expect(await screen.findByText("Failed")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry translation for Fairness" }));
    expect(await screen.findByText("Pending")).toBeTruthy();
    expect(screen.queryByText("Failed")).toBeNull();
  } finally {
    dispose();
  }
});

test("#632: deleting a system topic requires confirmation and removes it from the list", async () => {
  let topics = [systemTopic];
  mockSystemTopics(
    (path, init) => {
      expect(path).toBe("/api/admin/topics/system-topic-1");
      expect(init.method).toBe("DELETE");
      topics = [];
      return new Response(null, { status: 204 });
    },
    () => topics,
  );
  const dispose = await mountRoute("/admin?tab=topics");
  try {
    fireEvent.click(await screen.findByRole("button", { name: "Delete Fairness" }));
    const confirmation = within(screen.getByRole("alertdialog", { name: "Delete Fairness?" }));
    expect(screen.getByRole("heading", { name: "Fairness" })).toBeTruthy();
    fireEvent.click(confirmation.getByRole("button", { name: "Delete topic" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Fairness" })).toBeNull());
  } finally {
    dispose();
  }
});

test("#185: the overview tab shows account-level counts", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "admin-1", name: "Admin", isAdmin: true, emailVerified: false, isAnonymous: false },
          "/api/admin/overview": { users: 12, classrooms: 3, runningActivities: 2 },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/admin");
  try {
    const statOf = (label: string) => {
      const card = screen.getByText(label).closest("[data-stat]");
      if (!(card instanceof HTMLElement)) throw new Error(`stat card for ${label} not found`);
      return within(card).getByText(/^[0-9]+$/).textContent;
    };
    expect(await screen.findByText("Registered accounts")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Administration Overview" })).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Admin sections" })).toBeNull();
    expect(statOf("Registered accounts")).toBe("12");
    expect(statOf("Classrooms")).toBe("3");
    expect(statOf("Activities running")).toBe("2");
    expect(screen.queryByRole("button", { name: "Create" })).toBeNull();
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

const adminUserFixture = {
  id: "u-a",
  name: "Lin",
  email: "lin@socrates.tw",
  isAdmin: false,
  disabled: false,
  createdAt: "2026-01-01T00:00:00.000Z",
};

test("#185: the users tab creates an account and disables one behind a confirmation", async () => {
  const calls: Array<{ path: string; body: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        if (req.method === "POST" || req.method === "PATCH") {
          calls.push({ path, body: req.json ?? {} });
        }
        const responses: Record<string, unknown> = {
          "/api/me": { id: "admin-1", name: "Admin", isAdmin: true, emailVerified: false, isAnonymous: false },
          "/api/admin/users": [adminUserFixture],
        };
        if (req.method === "POST" && path === "/api/admin/users") {
          return new Response(
            JSON.stringify({ ...adminUserFixture, id: "u-new", name: "New User", email: "new@socrates.tw" }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }
        if (req.method === "PATCH" && path === "/api/admin/users/u-a") {
          return new Response(JSON.stringify({ ...adminUserFixture, disabled: true }), {
            headers: { "Content-Type": "application/json" },
          });
        }
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/admin?tab=users");
  try {
    fireEvent.change(await screen.findByRole("textbox", { name: "Name" }), { target: { value: "New User" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), { target: { value: "new@socrates.tw" } });
    fireEvent.change(screen.getByLabelText("Initial password"), { target: { value: "Pw7qx9Kz2Vt!mQe" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("Created New User")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Disable" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Disable" }));
    await waitFor(() => expect(calls.length).toBe(2));

    expect(calls.map((call) => call.path)).toEqual(["/api/admin/users", "/api/admin/users/u-a"]);
    expect(must(calls[0], "create user call").body).toEqual({
      name: "New User",
      email: "new@socrates.tw",
      password: "Pw7qx9Kz2Vt!mQe",
    });
    expect(must(calls[1], "disable call").body).toEqual({ disabled: true });
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#360: the providers tab shows the pool, teacher survey, and the static YAML chain", async () => {
  let zdrApproved = false;
  const calls: Array<{ path: string; body: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        if (req.method === "POST" && path === "/api/admin/keys/ak_1/zdr") {
          zdrApproved = true;
          return new Response(
            JSON.stringify({
              id: "ak_1",
              provider: "cloudflare-workers-ai",
              last4: "tok3",
              maxConcurrency: null,
              monthlyQuotaUsd: null,
              quotaWindow: "monthly",
              monthCostUsd: 0,
              monthTokens: 0,
              sortOrder: 0,
              updatedAt: "2026-11-23T00:00:00.000Z",
              zdr: {
                status: "approved",
                retentionSource: "https://developers.cloudflare.com/workers-ai/platform/data-usage/",
                verifiedAt: "2026-11-23",
                stale: false,
              },
              models: [
                {
                  model: "@cf/zai-org/glm-5.3",
                  maxConcurrency: null,
                  rpmLimit: null,
                  spendCapMonthly: null,
                  sortOrder: 0,
                },
              ],
            }),
            { headers: { "Content-Type": "application/json" } },
          );
        }
        if (req.method === "PUT" && path === "/api/admin/keys/order") {
          calls.push({ path, body: req.json ?? {} });
          return new Response(JSON.stringify({ keys: ["ak_2", "ak_1"] }), {
            headers: { "Content-Type": "application/json" },
          });
        }
        if (req.method === "PUT" && path === "/api/admin/keys/ak_1/models") {
          calls.push({ path, body: req.json ?? {} });
          const parsed: unknown = req.json;
          const fieldOf = (key: string): unknown =>
            typeof parsed === "object" && parsed !== null ? Reflect.get(parsed, key) : undefined;
          const model = fieldOf("model");
          const maxConcurrency = fieldOf("maxConcurrency");
          return new Response(
            JSON.stringify({
              id: "ak_1",
              provider: "cloudflare-workers-ai",
              model: typeof model === "string" ? model : "@cf/zai-org/glm-5.3",
              maxConcurrency: typeof maxConcurrency === "number" ? maxConcurrency : null,
              rpmLimit: null,
              spendCapMonthly: null,
            }),
            { headers: { "Content-Type": "application/json" } },
          );
        }
        const responses: Record<string, unknown> = {
          "/api/me": { id: "admin-1", name: "Admin", isAdmin: true, emailVerified: false, isAnonymous: false },
          "/api/admin/keys": [
            {
              id: "ak_1",
              provider: "cloudflare-workers-ai",
              last4: "tok3",
              maxConcurrency: null,
              monthlyQuotaUsd: 20,
              quotaWindow: "monthly",
              monthCostUsd: 3.5,
              monthTokens: 12000,
              sortOrder: 0,
              updatedAt: "2026-11-23T00:00:00.000Z",
              zdr: zdrApproved
                ? {
                    status: "approved",
                    retentionSource: "https://developers.cloudflare.com/workers-ai/platform/data-usage/",
                    verifiedAt: "2026-11-23",
                    stale: false,
                  }
                : { status: "unverified" },
              models: [
                {
                  model: "@cf/zai-org/glm-5.3",
                  maxConcurrency: null,
                  rpmLimit: null,
                  spendCapMonthly: null,
                  sortOrder: 0,
                },
              ],
            },
            {
              id: "ak_2",
              provider: "openrouter",
              last4: "rou2",
              maxConcurrency: null,
              monthlyQuotaUsd: null,
              quotaWindow: "monthly",
              monthCostUsd: 0,
              monthTokens: 0,
              sortOrder: 1,
              updatedAt: "2026-11-23T00:00:00.000Z",
              zdr: {
                status: "approved",
                retentionSource: "https://openrouter.ai/docs/guides/features/zdr",
                verifiedAt: "2026-10-01",
                stale: true,
              },
              models: [],
            },
          ],
          "/api/admin/keys/providers": [{ id: "cloudflare-workers-ai", name: "Cloudflare Workers AI" }],
          "/api/admin/keys/providers/cloudflare-workers-ai/models": [
            { id: "@cf/zai-org/glm-4.7-flash", name: "GLM 4.7 Flash" },
          ],
          "/api/admin/teacher-keys": [
            {
              userId: "u_fx_lin",
              userName: "林老師",
              userEmail: "lin@socrates.tw",
              provider: "openrouter",
              last4: "teac",
              disabled: false,
              disabledAt: null,
              monthlyQuotaUsd: 10,
              quotaWindow: "monthly",
              monthCostUsd: 7.9,
              monthTokens: 40000,
              updatedAt: "2026-11-22T00:00:00.000Z",
              models: [{ model: "z-ai/glm-5.3-flash", sortOrder: 0 }],
            },
          ],
          "/api/admin/platform-chain": {
            mode: "static",
            members: [
              {
                provider: "workers-ai",
                model: "@cf/zai-org/glm-5.3",
                credential: "platform",
                maxConcurrency: 20,
                priority: 1,
              },
            ],
          },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/admin?tab=providers");
  try {
    expect(await screen.findByText("Platform pool admin keys")).toBeTruthy();
    const poolRow = must((await screen.findByText("····tok3")).closest("li"), "pool row");
    expect(within(poolRow).getByText("cloudflare-workers-ai")).toBeTruthy();
    expect(within(poolRow).getByText("ZDR unverified")).toBeTruthy();
    const staleRow = must((await screen.findByText("····rou2")).closest("li"), "stale row");
    expect(within(staleRow).getByText("ZDR verification stale")).toBeTruthy();
    expect(within(staleRow).getByRole("button", { name: "Approve ZDR" })).toBeTruthy();

    expect(screen.getByText("Teacher keys survey")).toBeTruthy();
    const teacherRow = must(screen.getByText("林老師").closest("li"), "teacher row");
    expect(within(teacherRow).getByText("····teac")).toBeTruthy();

    expect(screen.getByText("YAML platform chain (read-only)")).toBeTruthy();
    expect(screen.getByText("@cf/zai-org/glm-5.3")).toBeTruthy();

    fireEvent.click(within(poolRow).getByRole("button", { name: "Approve ZDR" }));
    const zdrDialog = await screen.findByRole("dialog");
    fireEvent.change(within(zdrDialog).getByRole("textbox", { name: "Official retention statement URL" }), {
      target: { value: "https://developers.cloudflare.com/workers-ai/platform/data-usage/" },
    });
    fireEvent.click(within(zdrDialog).getByRole("button", { name: "Approve ZDR" }));
    expect(await screen.findByText("ZDR approved")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^cloudflare-workers-ai/ }));
    expect(await screen.findByText("Add model entry")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search models…" }), {
      target: { value: "4.7" },
    });
    fireEvent.click(await screen.findByText("@cf/zai-org/glm-4.7-flash"));
    await waitFor(() =>
      expect(calls).toContainEqual({
        path: "/api/admin/keys/ak_1/models",
        body: { model: "@cf/zai-org/glm-4.7-flash" },
      }),
    );

    const openrouterHandle = screen.getByRole("button", {
      name: "Drag to reorder — the higher one is tried first openrouter",
    });
    fireEvent.keyDown(openrouterHandle, { altKey: true, key: "ArrowUp" });
    await waitFor(() =>
      expect(calls).toContainEqual({
        path: "/api/admin/keys/order",
        body: { keys: ["ak_2", "ak_1"] },
      }),
    );
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#360: the concurrency editor flags an invalid draft before any save attempt", async () => {
  const calls: Array<{ method: string; path: string; body: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        const method = req.method;
        if (req.method === "PUT" && path === "/api/admin/keys/order") {
          calls.push({ method: req.method, path, body: req.json ?? {} });
          return new Response(JSON.stringify({ keys: ["ak_1"] }), { headers: { "Content-Type": "application/json" } });
        }
        if (req.method === "PUT" && path === "/api/admin/keys/ak_1/models") {
          calls.push({ method: req.method, path, body: req.json ?? {} });
          const parsed: unknown = req.json;
          const fieldOf = (key: string): unknown =>
            typeof parsed === "object" && parsed !== null ? Reflect.get(parsed, key) : undefined;
          const model = fieldOf("model");
          const maxConcurrency = fieldOf("maxConcurrency");
          return new Response(
            JSON.stringify({
              id: "ak_1",
              provider: "cloudflare-workers-ai",
              model: typeof model === "string" ? model : "@cf/zai-org/glm-5.3",
              maxConcurrency: typeof maxConcurrency === "number" ? maxConcurrency : null,
              rpmLimit: null,
              spendCapMonthly: null,
            }),
            { headers: { "Content-Type": "application/json" } },
          );
        }
        const responses: Record<string, unknown> = {
          "/api/me": { id: "admin-1", name: "Admin", isAdmin: true, emailVerified: false, isAnonymous: false },
          "/api/admin/keys": [
            {
              id: "ak_1",
              provider: "cloudflare-workers-ai",
              last4: "tok3",
              maxConcurrency: null,
              monthlyQuotaUsd: 20,
              quotaWindow: "monthly",
              monthCostUsd: 3.5,
              monthTokens: 12000,
              sortOrder: 0,
              updatedAt: "2026-11-23T00:00:00.000Z",
              zdr: { status: "unverified" },
              models: [
                {
                  model: "@cf/zai-org/glm-5.3",
                  maxConcurrency: null,
                  rpmLimit: null,
                  spendCapMonthly: null,
                  sortOrder: 0,
                },
              ],
            },
          ],
          "/api/admin/keys/providers": [],
          "/api/admin/keys/providers/cloudflare-workers-ai/models": [],
          "/api/admin/teacher-keys": [],
          "/api/admin/platform-chain": { mode: "static", members: [] },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${method} ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/admin?tab=providers");
  try {
    fireEvent.click(await screen.findByRole("button", { name: /^cloudflare-workers-ai/ }));
    const modelRow = must((await screen.findByText("@cf/zai-org/glm-5.3")).closest("li"), "model entry row");
    fireEvent.click(within(modelRow).getByRole("button", { name: "Edit concurrency limit @cf/zai-org/glm-5.3" }));
    const draft = within(modelRow).getByRole("spinbutton", { name: "Edit concurrency limit" });
    fireEvent.change(draft, { target: { value: "0" } });
    expect(screen.getByText("Enter a whole number from 1 to 100, or leave it empty")).toBeTruthy();
    fireEvent.click(within(modelRow).getByRole("button", { name: "Save concurrency limit" }));
    expect(calls.filter((call) => call.path === "/api/admin/keys/ak_1/models")).toHaveLength(0);
    fireEvent.change(draft, { target: { value: "8" } });
    expect(screen.queryByText("Enter a whole number from 1 to 100, or leave it empty")).toBeNull();
    fireEvent.click(within(modelRow).getByRole("button", { name: "Save concurrency limit" }));
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: "PUT",
        path: "/api/admin/keys/ak_1/models",
        body: { model: "@cf/zai-org/glm-5.3", maxConcurrency: 8 },
      }),
    );
    await waitFor(() =>
      expect(within(modelRow).queryByRole("spinbutton", { name: "Edit concurrency limit" })).toBeNull(),
    );
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#360: the quota editor clears its inline error once the draft is valid again", async () => {
  const calls: Array<{ method: string; path: string; body: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        const method = req.method;
        if (req.method === "PUT" && path === "/api/admin/keys/ak_1") {
          calls.push({ method: req.method, path, body: req.json ?? {} });
          const parsed: unknown = req.json;
          const quota =
            typeof parsed === "object" && parsed !== null ? Reflect.get(parsed, "monthlyQuotaUsd") : undefined;
          return new Response(
            JSON.stringify({
              id: "ak_1",
              provider: "cloudflare-workers-ai",
              last4: "tok3",
              maxConcurrency: null,
              monthlyQuotaUsd: typeof quota === "number" ? quota : 20,
              quotaWindow: "monthly",
              monthCostUsd: 3.5,
              monthTokens: 12000,
              sortOrder: 0,
              updatedAt: "2026-11-23T00:00:00.000Z",
              zdr: { status: "unverified" },
              models: [
                {
                  model: "@cf/zai-org/glm-5.3",
                  maxConcurrency: null,
                  rpmLimit: null,
                  spendCapMonthly: null,
                  sortOrder: 0,
                },
              ],
            }),
            { headers: { "Content-Type": "application/json" } },
          );
        }
        const responses: Record<string, unknown> = {
          "/api/me": { id: "admin-1", name: "Admin", isAdmin: true, emailVerified: false, isAnonymous: false },
          "/api/admin/keys": [
            {
              id: "ak_1",
              provider: "cloudflare-workers-ai",
              last4: "tok3",
              maxConcurrency: null,
              monthlyQuotaUsd: 20,
              quotaWindow: "monthly",
              monthCostUsd: 3.5,
              monthTokens: 12000,
              sortOrder: 0,
              updatedAt: "2026-11-23T00:00:00.000Z",
              zdr: { status: "unverified" },
              models: [
                {
                  model: "@cf/zai-org/glm-5.3",
                  maxConcurrency: null,
                  rpmLimit: null,
                  spendCapMonthly: null,
                  sortOrder: 0,
                },
              ],
            },
          ],
          "/api/admin/keys/providers": [],
          "/api/admin/keys/providers/cloudflare-workers-ai/models": [],
          "/api/admin/teacher-keys": [],
          "/api/admin/platform-chain": { mode: "static", members: [] },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${method} ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/admin?tab=providers");
  try {
    fireEvent.click(await screen.findByRole("button", { name: /^cloudflare-workers-ai/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Quota USD (optional)" }));
    const draft = screen.getByRole("spinbutton", { name: "Quota USD (optional)" });
    fireEvent.change(draft, { target: { value: "0" } });
    expect(screen.getByText("Enter a positive amount in USD, or leave it empty")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save the quota" }));
    expect(calls.filter((call) => call.path === "/api/admin/keys/ak_1")).toHaveLength(0);
    fireEvent.change(draft, { target: { value: "25" } });
    expect(screen.queryByText("Enter a positive amount in USD, or leave it empty")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save the quota" }));
    await waitFor(() =>
      expect(calls).toContainEqual({ method: "PUT", path: "/api/admin/keys/ak_1", body: { monthlyQuotaUsd: 25 } }),
    );
    await waitFor(() => expect(screen.queryByRole("spinbutton", { name: "Quota USD (optional)" })).toBeNull());
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#360: the add-key sheet blocks an invalid quota before any create attempt", async () => {
  const calls: Array<{ method: string; path: string; body: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        const method = req.method;
        if (req.method === "POST" && path === "/api/admin/keys") {
          calls.push({ method: req.method, path, body: req.json ?? {} });
          return new Response(
            JSON.stringify({
              id: "ak_2",
              provider: "openai",
              last4: "tok9",
              maxConcurrency: null,
              monthlyQuotaUsd: 25,
              quotaWindow: "monthly",
              monthCostUsd: 0,
              monthTokens: 0,
              sortOrder: 1,
              updatedAt: "2026-12-04T00:00:00.000Z",
              zdr: { status: "unverified" },
              models: [],
            }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }
        const responses: Record<string, unknown> = {
          "/api/me": { id: "admin-1", name: "Admin", isAdmin: true, emailVerified: false, isAnonymous: false },
          "/api/admin/keys": [
            {
              id: "ak_1",
              provider: "cloudflare-workers-ai",
              last4: "tok3",
              maxConcurrency: null,
              monthlyQuotaUsd: 20,
              quotaWindow: "monthly",
              monthCostUsd: 3.5,
              monthTokens: 12000,
              sortOrder: 0,
              updatedAt: "2026-11-23T00:00:00.000Z",
              zdr: { status: "unverified" },
              models: [
                {
                  model: "@cf/zai-org/glm-5.3",
                  maxConcurrency: null,
                  rpmLimit: null,
                  spendCapMonthly: null,
                  sortOrder: 0,
                },
              ],
            },
          ],
          "/api/settings/keys/providers": [{ id: "openai", name: "OpenAI" }],
          "/api/admin/teacher-keys": [],
          "/api/admin/platform-chain": { mode: "static", members: [] },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${method} ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/admin?tab=providers");
  const user = userEvent.setup();
  try {
    fireEvent.click(await screen.findByRole("button", { name: "Add key" }));
    fireEvent.click(await screen.findByRole("button", { name: "OpenAI" }));
    const dialog = screen.getByRole("dialog", { name: "Add key" });
    fireEvent.change(screen.getByLabelText("Key (stored encrypted; only the last four show afterwards)"), {
      target: { value: "sk-test-0001" },
    });
    const quota = within(dialog).getByRole("spinbutton", { name: "Quota USD (optional)" });
    fireEvent.change(quota, { target: { value: "0" } });
    expect(screen.getByText("Enter a positive amount in USD, or leave it empty")).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "Add key" }));
    expect(calls).toHaveLength(0);
    fireEvent.change(quota, { target: { value: "25" } });
    expect(screen.queryByText("Enter a positive amount in USD, or leave it empty")).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: "Add key" }));
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: "POST",
        path: "/api/admin/keys",
        body: { provider: "openai", key: "sk-test-0001", monthlyQuotaUsd: 25 },
      }),
    );
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#360: the notify tab posts an announcement to the feed", async () => {
  const calls: Array<{ path: string; body: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        if (req.method === "POST") calls.push({ path, body: req.json ?? {} });
        const responses: Record<string, unknown> = {
          "/api/me": { id: "admin-1", name: "Admin", isAdmin: true, emailVerified: false, isAnonymous: false },
          "/api/notifications": { items: [], unread: 0 },
        };
        if (req.method === "POST" && path === "/api/admin/notifications") {
          return new Response(
            JSON.stringify({ id: "n_1", title: "Maintenance", body: "Tonight", createdAt: "2026-01-01T00:00:00.000Z" }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/admin?tab=notify");
  try {
    fireEvent.change(await screen.findByRole("textbox", { name: "Title" }), { target: { value: "Maintenance" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Message (optional)" }), {
      target: { value: "Tonight" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send notice" }));
    await waitFor(() => expect(calls.length).toBe(1));
    expect(calls[0]).toMatchObject({
      path: "/api/admin/notifications",
      body: { title: "Maintenance", body: "Tonight" },
    });
    const titleBox = screen.getByRole("textbox", { name: "Title" });
    if (!(titleBox instanceof HTMLInputElement)) throw new Error("title control is not an input");
    expect(titleBox.value).toBe("");
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

test("#318: signing in with a return address lands back on that page", async () => {
  stubStoaObservers();
  let signedIn = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const req = await fetchInit(input, init);
        const user = { id: "u1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false };
        if (path === "/api/auth/login" && req.method === "POST") signedIn = true;
        const responses: Record<string, unknown> = {
          "/api/me": signedIn ? user : null,
          "/api/auth/login": user,
          "/api/auth/providers": { providers: [] },
          "/api/notifications": { items: [], unread: null },
          "/api/classrooms": [],
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/classrooms"] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  try {
    expect(router.state.location.pathname).toBe("/login");
    fireEvent.change(await screen.findByRole("textbox", { name: "Email" }), { target: { value: "a@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
    const submit = screen
      .getAllByRole("button", { name: "Sign in" })
      .find((button) => button.getAttribute("type") === "submit");
    if (!submit) throw new Error("submit button missing");
    fireEvent.click(submit);
    await waitFor(() => expect(router.state.location.pathname).toBe("/classrooms"));
  } finally {
    cleanup();
    client.clear();
    vi.unstubAllGlobals();
  }
});

test("#318: the join page sends account holders to login with the invite address to return to", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": null,
          "/api/join/abcdef": {
            scope: "classroom",
            code: "abcdef",
            classroomName: "Class",
            activities: [{ activityId: "activity-1", topic }],
          },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const dispose = await mountRoute("/join/abcdef?draft=why%20so");
  try {
    await screen.findByRole("heading", { name: "Invitation topic" });
    const link = screen.getAllByRole("link").find((item) => item.getAttribute("href")?.startsWith("/login"));
    const next = new URL(link?.getAttribute("href") ?? "", "http://localhost").searchParams.get("next");
    expect(next).toBe("/join/abcdef?draft=why%20so");
  } finally {
    dispose();
    vi.unstubAllGlobals();
  }
});

function finishedActivity(participantId: string | null) {
  return {
    id: "activity-1",
    classroomId: "class-1",
    classroomName: "Class",
    participantId,
    participantKind: participantId ? "member" : null,
    joinCode: null,
    joinUrl: null,
    mode: "live",
    idleTimeoutMinutes: 5,
    topic,
    status: "finished",
    finishedAt: "2026-12-01T00:00:00.000Z",
  };
}

function stubActivity(activity: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        if (path === "/api/me")
          return Response.json({
            id: "student-1",
            name: "Student",
            isAdmin: false,
            emailVerified: false,
            isAnonymous: false,
          });
        if (path === "/api/activities/activity-1") return Response.json(activity);
        if (path.endsWith("socrates.glb")) return new Response(new Uint8Array());
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
}

test("#679: reopening an ended activity shows the saved dialogue with the input closed", async () => {
  stubActivity(finishedActivity("p_1"));
  const dispose = await mountRoute("/dialogue?activityId=activity-1");
  try {
    await waitFor(() => expect(agent.options).not.toBeNull());
    emitView(history);
    expect(await screen.findByText("My saved question")).toBeTruthy();
    expect(screen.getByText("The activity has ended; the dialogue is closed.")).toBeTruthy();
  } finally {
    dispose();
  }
});

test("#679: an ended activity the student never joined says there is nothing to review and links back", async () => {
  stubActivity(finishedActivity(null));
  const dispose = await mountRoute("/dialogue?activityId=activity-1");
  try {
    expect(
      await screen.findByText("You didn't take part in this activity, so there is no dialogue to review."),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to classroom" }).getAttribute("href")).toBe("/classrooms/class-1");
    expect(agent.options).toBeNull();
  } finally {
    dispose();
  }
});
