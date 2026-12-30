import { focusManager, QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { contractFetch, fetchMockOf, must } from "./helpers";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setLocale } from "@/i18n";
import {
  activityOptions,
  backgroundTasksScopeOptions,
  classroomActivitiesOptions,
  classroomsScopeOptions,
} from "@/api/queries";
import { parseJoinTarget } from "@/lib/joinCode";
import { routeTree } from "@/routeTree.gen";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/SocratesCompanion", () => ({ SocratesWindow: () => null }));

const token = "1234567890abcdef1234567890abcdef";
const timestamp = "2026-11-22T03:00:00.000Z";
const student = { id: "student", name: "Student", isAdmin: false, emailVerified: true, isAnonymous: false };
const room = {
  id: "room",
  role: "student",
  name: "Ethics seminar",
  teacherName: "Socrates",
  memberCount: 1,
  code: null,
  url: null,
  currentActivities: [],
  createdAt: timestamp,
};
const post = (body: string) => ({
  id: "post",
  authorId: student.id,
  authorName: student.name,
  authorAvatar: null,
  createdAt: timestamp,
  body,
});
const page = (items: unknown[]) => ({ items, nextCursor: null });
const activityBody = (topic: Record<string, unknown>) => ({
  id: "active",
  classroomId: "room",
  classroomName: "Ethics seminar",
  participantId: null,
  participantKind: null,
  joinCode: null,
  joinUrl: null,
  mode: "live",
  idleTimeoutMinutes: 5,
  topic: { id: "ethics", classroomId: "room", prompts: [], axes: [], ...topic },
  status: "active",
  finishedAt: null,
});
const sockets: TestSocket[] = [];

class TestSocket extends EventTarget {
  constructor(public readonly url: string) {
    super();
    sockets.push(this);
  }

  close() {}
}

function mount(
  path: string,
  respond: (url: URL, init?: RequestInit) => Response | undefined | Promise<Response | undefined>,
  user: typeof student | null = student,
) {
  const fetch = vi.fn(
    fetchMockOf(async (url, init) => {
      if (url.pathname === "/api/me") return Response.json(user);
      const response = await respond(url, init);
      if (response) return response;
      if ((init?.method ?? "GET") === "GET") {
        if (url.pathname === "/api/classrooms/room/topics" || url.pathname === "/api/topics") return Response.json([]);
        if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
      }
      if (url.pathname === "/api/classrooms") return Response.json([room]);
      if (url.pathname === "/api/classrooms/room/activities") return Response.json(page([]));
      if (url.pathname === "/api/activities/activity") {
        return Response.json({
          id: "activity",
          classroomId: "room",
          classroomName: "Ethics",
          participantId: null,
          participantKind: "member",
          joinCode: null,
          joinUrl: null,
          mode: "live",
          idleTimeoutMinutes: 5,
          topic: {
            id: "ethics",
            classroomId: "room",
            title: "Privacy debate",
            statement: "Is tracking justified?",
            prompts: [],
            axes: [],
          },
          status: "active",
          finishedAt: null,
        });
      }
      return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
    }),
  );
  vi.stubGlobal("fetch", fetch);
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
  return { fetch, router, queryClient };
}

beforeEach(() => {
  sockets.length = 0;
  setLocale("en");
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("WebSocket", TestSocket);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("#791: activity history caches each requested language separately", async () => {
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
      const lang = new Headers(input instanceof Request ? input.headers : init?.headers).get("Accept-Language");
      return Response.json(
        page([
          {
            id: "past",
            mode: "live",
            idleTimeoutMinutes: 5,
            topicTitle: lang === "es" ? "Justicia" : "Justice",
            createdAt: timestamp,
            finishedAt: timestamp,
          },
        ]),
      );
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const english = await client.fetchInfiniteQuery(classroomActivitiesOptions("room", "en"));
  const spanish = await client.fetchInfiniteQuery(classroomActivitiesOptions("room", "es"));
  expect(english.pages[0]?.items[0]?.topicTitle).toBe("Justice");
  expect(spanish.pages[0]?.items[0]?.topicTitle).toBe("Justicia");
});

test("#791: switching back to a pending language immediately checks for a completed title and statement", async () => {
  let ready = false;
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
      const es = new Headers(input instanceof Request ? input.headers : init?.headers).get("Accept-Language") === "es";
      const topic = es
        ? { title: "Justicia", statement: "¿Es justo?", translationStatus: "ready" }
        : ready
          ? { title: "Justice", statement: "Is it fair?", translationStatus: "ready" }
          : { title: "正義", statement: "公平嗎？", translationStatus: "pending" };
      return Response.json(activityBody(topic));
    }),
  );
  const observer = new QueryObserver(new QueryClient(), activityOptions("active", "en"));
  const unsubscribe = observer.subscribe(() => {});
  try {
    expect((await observer.refetch()).data?.topic.title).toBe("正義");
    observer.setOptions(activityOptions("active", "es"));
    await waitFor(() => expect(observer.getCurrentResult().data?.topic.statement).toBe("¿Es justo?"));
    ready = true;
    observer.setOptions(activityOptions("active", "en"));
    await waitFor(() =>
      expect(observer.getCurrentResult().data?.topic).toMatchObject({ title: "Justice", statement: "Is it fair?" }),
    );
  } finally {
    unsubscribe();
  }
});

test("#791: an open student dialogue picks up a completed translation", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  let ready = false;
  vi.stubGlobal(
    "fetch",
    contractFetch(async () =>
      Response.json(
        activityBody({
          title: ready ? "Justice" : "正義",
          statement: "?",
          translationStatus: ready ? "ready" : "pending",
        }),
      ),
    ),
  );
  const observer = new QueryObserver(new QueryClient(), activityOptions("active", "en"));
  const unsubscribe = observer.subscribe(() => {});
  try {
    expect((await observer.refetch()).data?.topic.title).toBe("正義");
    ready = true;
    await vi.advanceTimersByTimeAsync(15_000);
    expect(observer.getCurrentResult().data?.topic.title).toBe("Justice");
  } finally {
    unsubscribe();
  }
});

test("#791: a failed translation checks for recovery without polling every 15 seconds", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const replies = [
    Response.json(activityBody({ title: "正義", statement: "?", translationStatus: "failed" })),
    Response.json(activityBody({ title: "Justice", statement: "?", translationStatus: "ready" })),
  ];
  const fetch = vi.fn(
    contractFetch(
      () => replies.shift() ?? Response.json(activityBody({ title: "?", statement: "?", translationStatus: "ready" })),
    ),
  );
  vi.stubGlobal("fetch", fetch);
  const observer = new QueryObserver(new QueryClient(), activityOptions("active", "en"));
  const unsubscribe = observer.subscribe(() => {});
  try {
    expect((await observer.refetch()).data?.topic.translationStatus).toBe("failed");
    await vi.advanceTimersByTimeAsync(15_000);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(285_000);
    expect(observer.getCurrentResult().data?.topic.title).toBe("Justice");
    await vi.advanceTimersByTimeAsync(300_000);
    expect(fetch).toHaveBeenCalledTimes(2);
  } finally {
    unsubscribe();
  }
});

test("#791: pending current and historical topics refresh in place and stop polling when translated", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  let ready = false;
  const { fetch } = mount("/classrooms/room", (url) => {
    const translationStatus = ready ? "ready" : "pending";
    if (url.pathname === "/api/classrooms") {
      return Response.json([
        {
          ...room,
          currentActivities: [
            {
              activityId: "active",
              topicId: "phones",
              topicTitle: ready ? "School phones" : "校園手機",
              topicStatement: ready ? "Ban phones?" : "應該禁用手機嗎？",
              translationStatus,
              mode: "live",
              idleTimeoutMinutes: 5,
              createdAt: timestamp,
            },
          ],
        },
      ]);
    }
    if (url.pathname.endsWith("/activities")) {
      return Response.json(
        page([
          {
            id: "past",
            mode: "live",
            idleTimeoutMinutes: 5,
            createdAt: timestamp,
            finishedAt: timestamp,
            topicTitle: ready ? "Homework" : "家庭作業",
            translationStatus,
          },
        ]),
      );
    }
  });
  expect(await screen.findByText("應該禁用手機嗎？")).toBeTruthy();
  expect(await screen.findByText("家庭作業")).toBeTruthy();
  expect(screen.getAllByText(/Translation in progress/)).toHaveLength(2);
  ready = true;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15_000);
  });
  expect(await screen.findByText("Ban phones?")).toBeTruthy();
  expect(await screen.findByText("School phones")).toBeTruthy();
  expect(await screen.findByText("Homework")).toBeTruthy();
  expect(screen.queryByText(/Translation in progress/)).toBeNull();
  const count = fetch.mock.calls.length;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(30_000);
  });
  expect(fetch).toHaveBeenCalledTimes(count);
});

test.each(["topics", "activities"])(
  "#781: pending or failed %s keeps the full workspace until a successful empty retry",
  async (resource) => {
    let resolve: ((response: Response) => void) | undefined;
    const pending = new Promise<Response>((done) => {
      resolve = done;
    });
    let retry = false;
    mount("/classrooms/room", (url) => {
      if (url.pathname === "/api/classrooms") return Response.json([{ ...room, role: "teacher" }]);
      if (url.pathname === `/api/classrooms/room/${resource}` && !retry) return pending;
    });
    expect(await screen.findByRole("navigation", { name: "Classroom sections" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /set up later/ })).toBeNull();
    must(
      resolve,
      "pending classroom query",
    )(Response.json({ message: "Forbidden", code: "forbidden" }, { status: 403 }));
    const again = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByRole("link", { name: "Topics" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /set up later/ })).toBeNull();
    retry = true;
    fireEvent.click(again);
    expect(await screen.findByRole("button", { name: /set up later/ })).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Classroom sections" })).toBeNull();
  },
);

test("#781: existing topics remain usable when activity history is unavailable", async () => {
  const topic = {
    id: "saved",
    classroomId: "room",
    title: "Existing topic",
    statement: "Is it fair?",
    axes: [],
    prompts: [],
  };
  mount("/classrooms/room", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, role: "teacher" }]);
    if (url.pathname === "/api/classrooms/room/topics") return Response.json([topic]);
    if (url.pathname.endsWith("/activities"))
      return Response.json({ message: "Forbidden", code: "forbidden" }, { status: 403 });
  });
  expect(await screen.findByRole("alert")).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: /Existing topic/ }));
  expect(screen.getByRole("button", { name: "Start activity" }).hasAttribute("disabled")).toBe(false);
  expect(screen.queryByRole("button", { name: /set up later/ })).toBeNull();
});

test("#781: students in an empty classroom keep the regular activities view without teacher setup", async () => {
  mount("/classrooms/room", (url) => {
    if (url.pathname.endsWith("/topics")) return Response.json([]);
  });
  expect(await screen.findByText("No topic in progress.")).toBeTruthy();
  expect(screen.getByRole("navigation", { name: "Classroom sections" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /set up later/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Add a topic/ })).toBeNull();
});

test("#781: teachers with an active discussion keep the regular activity workspace", async () => {
  const activity = {
    activityId: "act-now",
    topicId: "t-now",
    topicTitle: "Ongoing discussion",
    topicStatement: "Live statement",
    mode: "live",
    idleTimeoutMinutes: 5,
    createdAt: timestamp,
    translationStatus: "ready",
  };
  mount("/classrooms/room", (url) => {
    if (url.pathname === "/api/classrooms")
      return Response.json([{ ...room, role: "teacher", currentActivities: [activity] }]);
  });
  expect(await screen.findByText("This classroom has no topics yet.")).toBeTruthy();
  expect(screen.getByText("Ongoing discussion")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /set up later/ })).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("#781: a new teacher chooses one task before editing and can reuse a topic from another class", async () => {
  const teacher = { ...room, role: "teacher" };
  const topic = { id: "old", classroomId: "other", title: "Ethics", statement: "Is it fair?", axes: [], prompts: [] };
  const copy = { ...topic, id: "new", classroomId: "room" };
  let saved = false;
  mount("/classrooms/room", (url, init) => {
    if (url.pathname === "/api/classrooms") return Response.json([teacher, { ...teacher, id: "other", name: "Math" }]);
    if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    if (url.pathname === "/api/topics") return Response.json([]);
    if (url.pathname === "/api/classrooms/other/topics") return Response.json([topic]);
    if (url.pathname === "/api/classrooms/room/topics") return Response.json(saved ? [copy] : []);
    if (url.pathname === "/api/topics/old/copy" && init?.method === "POST") {
      saved = true;
      return Response.json(copy, { status: 201 });
    }
  });
  const add = await screen.findByRole("button", { name: /Add a topic/ });
  expect(screen.getByRole("heading", { level: 2, description: /Step 1 of 2/ })).toBeTruthy();
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.getByRole("link", { name: "Members" }).getAttribute("href")).toContain("tab=members");
  expect(screen.queryByText("Activity history")).toBeNull();
  expect(screen.queryByRole("button", { name: "Start activity" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Custom topic title" })).toBeNull();
  fireEvent.click(add);
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Add a topic", description: /Step 2 of 2/ }));
  const title = screen.getByRole("textbox", { name: "Custom topic title" });
  fireEvent.change(title, { target: { value: "A first draft" } });
  expect(screen.queryByRole("combobox", { name: "Topics from another classroom" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(document.activeElement).toBe(screen.getByRole("button", { name: /Add a topic/ }));
  fireEvent.click(screen.getByRole("button", { name: /Add a topic/ }));
  expect(screen.getByDisplayValue("A first draft")).toBe(screen.getByRole("textbox", { name: "Custom topic title" }));
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  fireEvent.click(screen.getByRole("button", { name: /Copy an existing topic/ }));
  fireEvent.change(screen.getByRole("combobox", { name: "Topics from another classroom" }), {
    target: { value: "other" },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Add to topics" }));
  expect(await screen.findByRole("button", { name: /Ethics/ })).toBeTruthy();
  expect(screen.getByRole("navigation")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Start activity" })).toBeTruthy();
  expect(screen.getByText("Activity history")).toBeTruthy();
});

test("#781: teachers can skip setup and start with a system topic without copying it", async () => {
  const topic = {
    id: "system",
    classroomId: null,
    title: "Equal pay",
    statement: "Is it fair?",
    axes: [],
    prompts: [],
  };
  mount("/classrooms/room", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, role: "teacher" }]);
    if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    if (url.pathname === "/api/topics") return Response.json([topic]);
    if (url.pathname.endsWith("/topics")) return Response.json([]);
  });
  const skip = await screen.findByRole("button", { name: /set up later/ });
  skip.focus();
  fireEvent.click(skip);
  const heading = await screen.findByRole("heading", { level: 1, name: room.name });
  expect(document.activeElement).toBe(heading);
  fireEvent.click(await screen.findByRole("link", { name: "Members" }));
  await screen.findByRole("heading", { name: "Members" });
  fireEvent.click(screen.getByRole("link", { name: "Activities" }));
  fireEvent.click(await screen.findByRole("button", { name: /Equal pay/ }));
  expect(screen.getByRole("button", { name: "Start activity" }).hasAttribute("disabled")).toBe(false);
});

test("#781: a failed refresh after copying lets the teacher retry without adding a duplicate", async () => {
  const teacher = { ...room, role: "teacher" };
  const topic = { id: "old", classroomId: "other", title: "Ethics", statement: "Is it fair?", axes: [], prompts: [] };
  const copy = { ...topic, id: "new", classroomId: "room" };
  let copies = 0;
  let offline = true;
  mount("/classrooms/room", (url, init) => {
    if (url.pathname === "/api/classrooms") return Response.json([teacher, { ...teacher, id: "other", name: "Math" }]);
    if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    if (url.pathname === "/api/topics") return Response.json([]);
    if (url.pathname === "/api/classrooms/other/topics") return Response.json([topic]);
    if (url.pathname === "/api/classrooms/room/topics") {
      if (!copies) return Response.json([]);
      if (offline) return Response.json({ message: "Internal error", code: "internal_error" }, { status: 500 });
      return Response.json([copy]);
    }
    if (url.pathname === "/api/topics/old/copy" && init?.method === "POST") {
      copies++;
      return Response.json(copy, { status: 201 });
    }
  });
  fireEvent.click(await screen.findByRole("button", { name: /Copy an existing topic/ }));
  fireEvent.change(screen.getByRole("combobox", { name: "Topics from another classroom" }), {
    target: { value: "other" },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Add to topics" }));
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.queryByRole("button", { name: "Add to topics" })).toBeNull();
  offline = false;
  fireEvent.click(retry);
  expect(await screen.findByRole("button", { name: /Ethics/ })).toBeTruthy();
  expect(copies).toBe(1);
});

test("#781: teachers can retry an unavailable source classroom without losing their selection", async () => {
  const teacher = { ...room, role: "teacher" };
  let retried = false;
  mount("/classrooms/room", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([teacher, { ...teacher, id: "other", name: "Math" }]);
    if (url.pathname === "/api/classrooms/other/topics") {
      if (retried) return Response.json([]);
      retried = true;
      return Response.json({ message: "Internal error", code: "internal_error" }, { status: 500 });
    }
    if (url.pathname.endsWith("/topics")) return Response.json([]);
  });
  fireEvent.click(await screen.findByRole("button", { name: /Copy an existing topic/ }));
  const select = screen.getByRole("combobox", { name: "Topics from another classroom" });
  fireEvent.change(select, { target: { value: "other" } });
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByText("This classroom has no topics to copy yet.")).toBeTruthy();
  expect(screen.getByDisplayValue("Math")).toBe(select);
});

test("#781: previous activities remain accessible even when the teacher has no saved topics", async () => {
  mount("/classrooms/room", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, role: "teacher" }]);
    if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    if (url.pathname.endsWith("/topics")) return Response.json([]);
    if (url.pathname.endsWith("/activities")) {
      return Response.json(
        page([
          {
            id: "a",
            mode: "test",
            idleTimeoutMinutes: 5,
            createdAt: timestamp,
            finishedAt: timestamp,
            topicTitle: "Past",
          },
        ]),
      );
    }
  });
  expect(await screen.findByText("Past")).toBeTruthy();
  expect(await screen.findByRole("button", { name: "Start activity" })).toBeTruthy();
});

test("#791: teachers can preview translations and identify fallback without changing the classroom language", async () => {
  mount("/classrooms/room?tab=topics", (url, init) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, role: "teacher" }]);
    if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    if (url.pathname === "/api/topics") return Response.json([]);
    if (url.pathname.endsWith("/topics")) {
      const lang = new Headers(init?.headers).get("Accept-Language");
      return Response.json([
        {
          id: "phones",
          classroomId: "room",
          sourceLang: "zh",
          prompts: [],
          axes: [],
          title: lang === "es" ? "Móviles" : "校園手機",
          statement: lang === "es" ? "¿Prohibir los móviles?" : "應該禁用手機嗎？",
          translationStatus: lang === "en" ? "failed" : "ready",
        },
      ]);
    }
  });
  const preview = await screen.findByRole("combobox", { name: "Preview language" });
  await waitFor(() => expect(screen.getAllByText(/Translation failed/)).toHaveLength(1));
  fireEvent.change(preview, { target: { value: "es" } });
  expect(await screen.findByText("¿Prohibir los móviles?")).toBeTruthy();
  expect(screen.getByText("Móviles")).toBeTruthy();
  expect(document.documentElement.lang).toBe("en");
  fireEvent.change(preview, { target: { value: "zh" } });
  await waitFor(() => expect(screen.getAllByText("校園手機")).toHaveLength(1));
  expect(screen.queryByText("Móviles")).toBeNull();
  act(() => setLocale("es"));
  await waitFor(() => expect(screen.getAllByText("Móviles")).toHaveLength(1));
  expect(screen.getAllByText("¿Prohibir los móviles?")).toHaveLength(1);
  expect(screen.queryByText("校園手機")).toBeNull();
});

test("#555: only a displayed announcement can be acknowledged and failed updates can be retried", async () => {
  let unread = true;
  let attempts = 0;
  const { router } = mount("/classrooms/room?tab=announcements", (url, init) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([unread ? { ...room, unreadAnnouncementId: "post" } : room]);
    }
    if (url.pathname.endsWith("/announcements")) return Response.json(page([post("Read the case before class")]));
    if (url.pathname.endsWith("/announcements/post/seen") && init?.method === "POST") {
      attempts++;
      if (attempts === 1) return Response.json({ message: "Internal error", code: "internal_error" }, { status: 500 });
      unread = false;
      return new Response(null, { status: 204 });
    }
  });
  expect(await screen.findByText("Read the case before class")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Announcements Unread" })).toBeTruthy();
  expect(attempts).toBe(0);
  const latest = within(screen.getByRole("listitem"));
  fireEvent.click(latest.getByRole("button", { name: "Mark as read" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Mark as read" })).toBeNull());
  expect(screen.queryByRole("link", { name: /Announcements.*Unread/ })).toBeNull();
  expect(attempts).toBe(2);
  expect(router.state.location.search).toMatchObject({ tab: "announcements" });
});

test("#555: a failed acknowledgement refreshes both the feed and the summary without a second click", async () => {
  let replaced = false;
  let attempts = 0;
  mount("/classrooms/room?tab=announcements", (url, init) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([replaced ? room : { ...room, unreadAnnouncementId: "post" }]);
    }
    if (url.pathname.endsWith("/announcements")) {
      return Response.json(page(replaced ? [] : [post("Removed during acknowledgement")]));
    }
    if (url.pathname.endsWith("/announcements/post/seen") && init?.method === "POST") {
      attempts++;
      replaced = true;
      return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
    }
  });
  expect(await screen.findByText("Removed during acknowledgement")).toBeTruthy();
  expect(screen.getByRole("link", { name: /Announcements.*Unread/ })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
  expect(await screen.findByText("No announcements yet.")).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole("link", { name: /Announcements.*Unread/ })).toBeNull());
  expect(attempts).toBe(1);
});

test("#555: refreshing a stale feed reconciles the announcement list and the unread summary", async () => {
  let published = false;
  mount("/classrooms/room?tab=announcements", (url) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([{ ...room, unreadAnnouncementId: published ? "latest" : "next" }]);
    }
    if (url.pathname.endsWith("/announcements")) {
      const latest = { ...post("Latest announcement"), id: "latest" };
      return Response.json(
        page(published ? [latest] : [post("Older announcement"), { ...post("Oldest announcement"), id: "next" }]),
      );
    }
  });
  expect(await screen.findByText("Older announcement")).toBeTruthy();
  expect(screen.getByRole("link", { name: /Announcements.*Unread/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Mark as read" })).toBeNull();
  published = true;
  fireEvent.click(screen.getByRole("button", { name: "Refresh announcements" }));
  expect(await screen.findByText("Latest announcement")).toBeTruthy();
  expect(await screen.findByRole("button", { name: "Mark as read" })).toBeTruthy();
});

test("#555: an announcement event updates the open feed and the student's unread badge", async () => {
  let published = false;
  mount("/classrooms/room?tab=announcements", (url) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([published ? { ...room, unreadAnnouncementId: "post" } : room]);
    }
    if (url.pathname.endsWith("/announcements")) return Response.json(page(published ? [post("New reading")] : []));
  });
  expect(await screen.findByText("No announcements yet.")).toBeTruthy();
  expect(screen.queryByRole("link", { name: /Announcements.*Unread/ })).toBeNull();
  published = true;
  act(() =>
    must(sockets[0], "classroom socket").dispatchEvent(
      new MessageEvent("message", { data: JSON.stringify({ type: "classroom.changed", resource: "announcements" }) }),
    ),
  );
  expect(await screen.findByText("New reading")).toBeTruthy();
  expect(await screen.findByRole("link", { name: /Announcements.*Unread/ })).toBeTruthy();
  expect(within(screen.getByRole("listitem")).getByRole("button", { name: "Mark as read" })).toBeTruthy();
});

test("deep-links to announcements and hides publishing controls for students", async () => {
  const { router } = mount("/classrooms/room?tab=announcements", (url) => {
    if (url.pathname.endsWith("/announcements")) return Response.json(page([post("Read the case before class")]));
    if (url.pathname.endsWith("/posts")) return Response.json(page([]));
  });
  expect(await screen.findByText("Read the case before class")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Post" })).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Discussion" }));
  await waitFor(() => expect(router.state.location.searchStr).toBe("?tab=board"));
});

test("#1040: broken photos fall back to the author's initial and a new version loads on refresh", async () => {
  let version = "0123456789abcdef";
  mount("/classrooms/room?tab=board", (url) => {
    if (url.pathname.endsWith("/posts")) {
      return Response.json(
        page([
          { ...post("My point"), authorId: "other", authorName: "林同學", authorAvatar: `image:${version}` },
          { ...post("Earlier point"), id: "old", authorId: null, authorName: null },
        ]),
      );
    }
  });
  const thread = must((await screen.findByText("My point")).closest("article"), "thread");
  const image = must(thread.querySelector("img"), "author photo");
  expect(image.getAttribute("src")).toBe(`/api/avatars/other/${version}`);
  expect(image.getAttribute("alt")).toBe("");
  fireEvent.error(image);
  expect(thread.querySelector("img")).toBeNull();
  expect(within(thread).getByText("林").getAttribute("aria-hidden")).toBe("true");
  const deleted = must(screen.getByText("Deleted account").closest("article"), "deleted author");
  expect(deleted.querySelector("img")).toBeNull();
  expect(within(deleted).getByText("D")).toBeTruthy();
  version = "abcdef0123456789";
  act(() =>
    sockets[0]?.dispatchEvent(
      new MessageEvent("message", { data: JSON.stringify({ type: "classroom.changed", resource: "posts" }) }),
    ),
  );
  await waitFor(() => expect(thread.querySelector("img")?.getAttribute("src")).toBe(`/api/avatars/other/${version}`));
});

test("#1040: replies display the selected color and keep Unicode initials intact", async () => {
  mount("/classrooms/room?tab=board", (url) => {
    if (url.pathname.endsWith("/posts")) return Response.json(page([post("What do you think?")]));
    if (url.pathname.endsWith("/replies"))
      return Response.json(
        page([{ ...post("My answer"), id: "reply", authorName: "🌳 Lin", authorAvatar: "color:moss" }]),
      );
  });
  fireEvent.click(await screen.findByRole("button", { name: "Reply" }));
  const reply = must((await screen.findByText("My answer")).closest("article"), "reply");
  expect(within(reply).getByText("🌳").classList.contains("bg-moss")).toBe(true);
  expect(reply.querySelector("img")).toBeNull();
});

test("#486: any reply can be answered from inside its thread, carrying an @mention", async () => {
  const sent: string[] = [];
  let replies = [
    { ...post("I disagree"), id: "r1", authorId: "other", authorName: "Mei Lin" },
    { ...post("@Mei Lin why?"), id: "r2" },
  ];
  mount("/classrooms/room?tab=board", (url, init) => {
    if (url.pathname.endsWith("/posts/post/replies")) {
      if (init?.method !== "POST") return Response.json(page(replies));
      const body: unknown = JSON.parse(String(init.body));
      const text = typeof body === "object" && body !== null && "body" in body ? String(body.body) : "";
      sent.push(text);
      const created = { ...post(text), id: `r${replies.length + 1}` };
      replies = [...replies, created];
      return Response.json(created, { status: 201 });
    }
    if (url.pathname.endsWith("/posts")) return Response.json(page([post("Is lying ever right?")]));
    return undefined;
  });
  expect(await screen.findByText("Is lying ever right?")).toBeTruthy();
  const toggle = screen.getByRole("button", { name: "Reply" });
  expect(toggle.textContent).toBe("");
  fireEvent.click(toggle);
  expect(await screen.findByText("I disagree")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Hide replies" }).textContent).toBe("");
  expect(screen.getByText("@Mei Lin").tagName).toBe("STRONG");

  fireEvent.click(screen.getByRole("button", { name: "Reply @Mei Lin" }));
  const input = screen.getByRole("textbox", { name: "Write a reply…" });
  expect(document.activeElement).toBe(input);
  fireEvent.change(input, { target: { value: "Because trust matters" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText(/Because trust matters/)).toBeTruthy();
  expect(sent).toEqual(["@Mei Lin Because trust matters"]);

  fireEvent.click(screen.getAllByRole("button", { name: "Reply @Student" })[0] ?? toggle);
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.change(input, { target: { value: "A plain reply" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(sent).toEqual(["@Mei Lin Because trust matters", "A plain reply"]));
});

test("retries the same draft with the original idempotency key and reloads after a classroom event", async () => {
  const keys: Array<string | null> = [];
  let items = [post("Initial topic")];
  mount("/classrooms/room?tab=board", (url, init) => {
    if (!url.pathname.endsWith("/posts")) return undefined;
    if (init?.method === "POST") {
      const body: unknown = JSON.parse(typeof init.body === "string" ? init.body : "{}");
      keys.push(typeof body === "object" && body !== null && "requestKey" in body ? String(body.requestKey) : null);
      if (keys.length === 1)
        return Response.json({ message: "Internal error", code: "internal_error" }, { status: 503 });
      const created = { ...post("My argument"), id: "created" };
      items = [created, ...items];
      return Response.json(created, { status: 201 });
    }
    return Response.json(page(items));
  });
  expect(await screen.findByText("Initial topic")).toBeTruthy();
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "My argument" } });
  fireEvent.click(screen.getByRole("button", { name: "Post" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Post" }));
  expect(await screen.findByText("My argument")).toBeTruthy();
  expect(keys).toEqual([expect.any(String), keys[0]]);
  expect(sockets[0]?.url).toMatch(/\/api\/classrooms\/room\/events$/);
  items = [post("A classmate posted")];
  act(() =>
    sockets[0]?.dispatchEvent(
      new MessageEvent("message", { data: JSON.stringify({ type: "classroom.changed", resource: "posts" }) }),
    ),
  );
  expect(await screen.findByText("A classmate posted")).toBeTruthy();
});

test("opens a classroom invitation without joining and preserves the invitation on the sign-in link", async () => {
  const { fetch } = mount(
    `/join/i/${token}`,
    (url) => {
      if (url.pathname === `/api/classroom-invites/${token}`) {
        return Response.json({
          classroomId: "room",
          classroomName: room.name,
          activityId: null,
          scope: "classroom",
          expiresAt: timestamp,
          finishedAt: null,
          topic: null,
        });
      }
    },
    null,
  );
  const signIn = await screen.findByRole("link", { name: "Sign in" });
  expect(new URL(signIn.getAttribute("href") ?? "", "http://localhost").searchParams.get("next")).toBe(
    `/join/i/${token}`,
  );
  expect(fetch.mock.calls.some(([input, init]) => String(input).endsWith("/join") && init?.method === "POST")).toBe(
    false,
  );
});

test("#791: personal report titles follow the classroom language", async () => {
  mount("/reports", (url, init) => {
    if (url.pathname === "/api/me/reports") {
      return Response.json(
        page([
          {
            activityId: "activity",
            classroomId: "former-room",
            classroomName: "Former class",
            topicTitle:
              new Headers(init?.headers).get("Accept-Language") === "es" ? "Informe anterior" : "Previous report",
            translationStatus: "ready",
            finishedAt: timestamp,
          },
        ]),
      );
    }
  });
  const report = await screen.findByRole("link", { name: /Previous report/ });
  expect(report.getAttribute("href")).toBe("/report/activity");
  act(() => setLocale("es"));
  expect(await screen.findByRole("link", { name: /Informe anterior/ })).toBeTruthy();
});

test("a teacher schedules a topic and starts the scheduled discussion from its calendar event", async () => {
  const topic = {
    id: "ethics",
    classroomId: "room",
    title: "Privacy debate",
    statement: "Is tracking justified?",
    prompts: [],
    axes: [],
  };
  let event: Record<string, unknown> | undefined;
  let startBody: unknown;
  const { router } = mount("/classrooms/room?tab=topics", (url, init) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, role: "teacher" }]);
    if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    if (url.pathname === "/api/topics") return Response.json([]);
    if (url.pathname.endsWith("/topics")) return Response.json([topic]);
    if (url.pathname.endsWith("/calendar-events")) {
      if (init?.method === "POST") {
        const input = JSON.parse(typeof init.body === "string" ? init.body : "{}");
        event = {
          ...input,
          id: "event",
          classroomId: "room",
          activity: null,
          endsAt: null,
          createdAt: input.startsAt,
          updatedAt: input.startsAt,
        };
        return Response.json(event, { status: 201 });
      }
      return Response.json(page(event ? [event] : []));
    }
    if (url.pathname.endsWith("/activities") && init?.method === "POST") {
      startBody = JSON.parse(typeof init.body === "string" ? init.body : "{}");
      event = { ...event, activity: { id: "activity", status: "active", finishedAt: null } };
      return Response.json(
        {
          activityId: "activity",
          classroomId: "room",
          mode: "live",
          code: "code",
          url: "/join/code",
          joinCode: null,
          joinUrl: null,
          idleTimeoutMinutes: 5,
        },
        { status: 201 },
      );
    }
  });
  fireEvent.click(await screen.findByRole("button", { name: "Schedule discussion" }));
  const title = await screen.findByLabelText<HTMLInputElement>("Event title");
  expect(title.value).toBe("Privacy debate");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  fireEvent.click(await screen.findByRole("button", { name: "Start discussion" }));
  fireEvent.click(await screen.findByRole("button", { name: "Start activity" }));
  expect((await screen.findByRole("heading", { name: "Live dashboard" })).textContent).toBe("Live dashboard");
  expect(router.state.location.pathname).toBe("/t/live/activity");
  expect(startBody).toMatchObject({
    topicId: "ethics",
    calendarEventId: "event",
    mode: "live",
    idleTimeoutMinutes: 5,
  });
});

test("a student uses the same calendar event to join and later find the report", async () => {
  const startsAt = new Date().toISOString();
  let finishedAt: string | null = null;
  mount("/classrooms/room?tab=calendar", (url) => {
    if (url.pathname.endsWith("/calendar-events"))
      return Response.json(
        page([
          {
            id: "event",
            title: "Privacy debate",
            startsAt,
            endsAt: null,
            note: "",
            topicId: "ethics",
            classroomId: "room",
            createdAt: startsAt,
            updatedAt: startsAt,
            activity: { id: "activity", status: finishedAt ? "finished" : "active", finishedAt },
          },
        ]),
      );
  });
  const join = await screen.findByRole("link", { name: "Join the discussion" });
  expect(join.getAttribute("href")).toBe("/dialogue?activityId=activity");
  finishedAt = new Date().toISOString();
  act(() =>
    sockets[0]?.dispatchEvent(
      new MessageEvent("message", {
        data: JSON.stringify({ type: "classroom.changed", resource: "activities" }),
      }),
    ),
  );
  const report = await screen.findByRole("link", { name: "View report" });
  expect(report.getAttribute("href")).toBe("/report/activity");
});

test("#459 #569: the teacher can share the class join code and project it before the first activity", async () => {
  const teacherRoom = { ...room, role: "teacher", code: "abc234", url: "/join/abc234" };
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  mount("/classrooms/room?tab=members", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([teacherRoom]);
    if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    if (url.pathname === "/api/topics") return Response.json([]);
    if (url.pathname.endsWith("/topics")) return Response.json([]);
    if (url.pathname.endsWith("/members"))
      return Response.json({ teacher: { id: student.id, name: "Socrates", avatar: null }, ...page([]) });
    if (url.pathname.endsWith("/invites")) return Response.json(page([]));
  });
  expect(await screen.findAllByText("abc234")).toHaveLength(2);
  fireEvent.click(must(screen.getAllByRole("button", { name: "Copy code" })[0], "copy code button"));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith("abc234"));
  fireEvent.click(must(screen.getAllByRole("button", { name: "Projection mode" })[0], "projection button"));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("heading", { name: "Class join code" })).toBeTruthy();
  expect(within(dialog).getByText(`${window.location.origin}/join/abc234`)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const hint = screen.getByRole("note");
  expect(hint.textContent).toMatch(/Before any live activity starts/);
  expect(screen.queryByText(/students can’t join with the code/i)).toBeNull();
  expect(screen.getByRole("button", { name: "Turn off code" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reset code" })).toBeTruthy();
});

test("#459 #569: the early enrollment note is hidden during a live activity and students never see the code", async () => {
  const activeTeacherRoom = {
    ...room,
    role: "teacher",
    code: "abc234",
    url: "/join/abc234",
    currentActivities: [
      {
        activityId: "act-1",
        topicId: "t-1",
        topicTitle: "Trolley",
        topicStatement: "Pull the lever?",
        translationStatus: "ready",
        mode: "live",
        idleTimeoutMinutes: 5,
        createdAt: timestamp,
      },
    ],
  };
  mount("/classrooms/room?tab=members", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([activeTeacherRoom]);
    if (url.pathname.endsWith("/members"))
      return Response.json({ teacher: { id: student.id, name: "Socrates", avatar: null }, ...page([]) });
    if (url.pathname.endsWith("/invites")) return Response.json(page([]));
  });
  expect(await screen.findByRole("heading", { name: "Class join code" })).toBeTruthy();
  expect(screen.queryByRole("note")).toBeNull();

  cleanup();
  mount("/classrooms/room?tab=members", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, code: null, url: null }]);
    if (url.pathname.endsWith("/members"))
      return Response.json({ teacher: { id: "t", name: "Socrates", avatar: null }, ...page([]) });
  });
  expect(await screen.findByText("Socrates")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Class join code" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Copy code" })).toBeNull();
});

test("#569: the teacher disables and re-enables the classroom invite code from the members tab", async () => {
  let enabled = true;
  const teacherRoom = () => ({
    ...room,
    role: "teacher",
    code: enabled ? "abc234" : null,
    url: enabled ? "/join/abc234" : null,
  });
  const mutations: Array<{ path: string; method: string; body: unknown }> = [];
  mount("/classrooms/room?tab=members", async (url, init) => {
    if (url.pathname === "/api/classrooms") return Response.json([teacherRoom()]);
    if (url.pathname.endsWith("/members"))
      return Response.json({ teacher: { id: student.id, name: "Socrates", avatar: null }, ...page([]) });
    if (url.pathname.endsWith("/invites")) return Response.json(page([]));
    if (url.pathname === "/api/classrooms/room/join-code" && init?.method === "PUT") {
      const body: unknown = JSON.parse(typeof init.body === "string" ? init.body : "{}");
      enabled = Boolean(typeof body === "object" && body !== null ? Reflect.get(body, "enabled") : false);
      mutations.push({ path: url.pathname, method: "PUT", body });
      return Response.json(
        enabled ? { enabled: true, code: "abc234", url: "/join/abc234" } : { enabled: false, code: null, url: null },
      );
    }
    return undefined;
  });
  expect(await screen.findAllByText("abc234")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Turn off code" }));
  expect(await screen.findByText(/The class code is turned off/)).toBeTruthy();
  expect(screen.queryAllByText("abc234")).toEqual([]);
  expect(mutations).toEqual([{ path: "/api/classrooms/room/join-code", method: "PUT", body: { enabled: false } }]);
  fireEvent.click(screen.getByRole("button", { name: "Turn on code" }));
  expect(await screen.findAllByText("abc234")).toHaveLength(2);
  expect(mutations).toEqual([
    { path: "/api/classrooms/room/join-code", method: "PUT", body: { enabled: false } },
    { path: "/api/classrooms/room/join-code", method: "PUT", body: { enabled: true } },
  ]);
});

test("#569: the teacher resets the classroom invite code after confirmation", async () => {
  let code = "abc234";
  const teacherRoom = () => ({ ...room, role: "teacher", code, url: `/join/${code}` });
  const resetBodies: unknown[] = [];
  mount("/classrooms/room?tab=members", async (url, init) => {
    if (url.pathname === "/api/classrooms") return Response.json([teacherRoom()]);
    if (url.pathname.endsWith("/members"))
      return Response.json({ teacher: { id: student.id, name: "Socrates", avatar: null }, ...page([]) });
    if (url.pathname.endsWith("/invites")) return Response.json(page([]));
    if (url.pathname === "/api/classrooms/room/join-code/reset" && init?.method === "POST") {
      const raw = typeof init.body === "string" ? init.body : "";
      resetBodies.push(raw ? JSON.parse(raw) : {});
      code = "xyz789";
      return Response.json({ enabled: true, code, url: `/join/${code}` });
    }
    return undefined;
  });
  expect(await screen.findAllByText("abc234")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Reset code" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByText("Reset the class join code?")).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Reset code" }));
  await waitFor(() => expect(resetBodies).toHaveLength(1));
  expect(resetBodies).toEqual([{}]);
  expect(await screen.findAllByText("xyz789")).toHaveLength(2);
  expect(screen.queryAllByText("abc234")).toEqual([]);
});

test("#459: classroom management cards show the classroom invite code for teachers", async () => {
  mount("/classrooms?view=teaching", (url) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([{ ...room, role: "teacher", code: "abc234", url: "/join/abc234" }]);
    }
  });
  expect(await screen.findByText("abc234")).toBeTruthy();
  expect(screen.getByText("Invite code")).toBeTruthy();
});

test("#459: header and members invite code copy buttons surface an alert when clipboard fails", async () => {
  const teacherRoom = { ...room, role: "teacher", code: "abc234", url: "/join/abc234" };
  const writeText = vi.fn(async () => {
    throw new Error("denied");
  });
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  mount("/classrooms/room?tab=members", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([teacherRoom]);
    if (url.pathname.endsWith("/members"))
      return Response.json({ teacher: { id: student.id, name: "Socrates", avatar: null }, ...page([]) });
    if (url.pathname.endsWith("/invites")) return Response.json(page([]));
  });
  const copyButtons = await screen.findAllByRole("button", { name: "Copy code" });
  fireEvent.click(must(copyButtons[0], "header copy code button"));
  expect(await screen.findByText("Couldn’t copy the code. Select it on screen to copy it manually.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
  expect(await screen.findByText("Couldn’t copy the link. Select it above to copy it manually.")).toBeTruthy();
});

test("#459: invite code form routes pasted invitation URLs and spaced codes to the right join route", async () => {
  const { router } = mount("/classrooms?view=enrolled", (url) => {
    if (url.pathname === `/api/classroom-invites/${token}`) {
      return Response.json({
        classroomId: "room",
        classroomName: room.name,
        activityId: null,
        scope: "classroom",
        expiresAt: timestamp,
        finishedAt: null,
        topic: null,
      });
    }
  });
  const input = await screen.findByRole("textbox", { name: "Enter your invite code" });
  fireEvent.change(input, { target: { value: `https://example.com/join/i/${token}` } });
  fireEvent.click(screen.getByRole("button", { name: "Join classroom" }));
  await waitFor(() => expect(router.state.location.pathname).toBe(`/join/i/${token}`));

  cleanup();
  const direct = mount("/classrooms?view=enrolled", (url) => {
    if (url.pathname === "/api/join/abc234") {
      return Response.json({
        scope: "classroom",
        code: "abc234",
        classroomName: room.name,
        activities: [
          {
            activityId: "act-1",
            topic: { id: "t", classroomId: "room", title: "T", statement: "S", prompts: [], axes: [] },
          },
        ],
      });
    }
  });
  const secondInput = await screen.findByRole("textbox", { name: "Enter your invite code" });
  fireEvent.change(secondInput, { target: { value: "https://example.com/join/ABC234" } });
  fireEvent.click(screen.getByRole("button", { name: "Join classroom" }));
  await waitFor(() => expect(direct.router.state.location.pathname).toBe("/join/abc234"));

  expect(parseJoinTarget("  AB C 234 ")).toEqual({ to: "/join/$code", params: { code: "abc234" } });
  expect(parseJoinTarget(`/join/i/${token}`)).toEqual({ to: "/join/i/$token", params: { token } });
  expect(parseJoinTarget(`example.com/join/i/${token}`)).toEqual({ to: "/join/i/$token", params: { token } });
  expect(parseJoinTarget("https://example.com/join/ABC%20234")).toEqual({
    to: "/join/$code",
    params: { code: "abc234" },
  });
  expect(parseJoinTarget(`https://example.com/join/a/${token}?x=1`)).toEqual({
    to: "/join/a/$token",
    params: { token },
  });
  expect(parseJoinTarget("   ")).toBeNull();
  expect(parseJoinTarget("join/x/abc")).toBeNull();
  expect(parseJoinTarget("https://example.com/join/i/")).toBeNull();
});

async function advanceReportTimer(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function historyEntry(id: string, reportProgress?: number) {
  return {
    id,
    mode: "live",
    idleTimeoutMinutes: 5,
    topicTitle: id,
    translationStatus: "ready",
    createdAt: timestamp,
    finishedAt: timestamp,
    reportProgress,
  };
}

function mountClassroomProgress(role: "teacher" | "student", history: (url: URL) => Response) {
  const current = {
    activityId: "Active",
    topicId: "topic",
    topicTitle: "Live debate",
    topicStatement: "What is justice?",
    mode: "live",
    idleTimeoutMinutes: 5,
    translationStatus: "ready",
    createdAt: timestamp,
  };
  const pages: string[] = [];
  const reports: string[] = [];
  mount("/classrooms/room", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, role, currentActivities: [current] }]);
    if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    if (url.pathname === "/api/topics" || url.pathname === "/api/classrooms/room/topics") return Response.json([]);
    if (url.pathname === "/api/classrooms/room/activities") {
      pages.push(url.searchParams.get("cursor") ?? "");
      return history(url);
    }
    if (url.pathname.endsWith("/report")) {
      reports.push(url.pathname);
      return Response.json({ status: "pending" });
    }
  });
  return { pages, reports };
}

test.each(["teacher", "student"] as const)(
  "#435: the %s sees simultaneous reports advance in history without fetching report contents",
  async (role) => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    let first: number | undefined = 0;
    let second: number | undefined = 64;
    const { pages, reports } = mountClassroomProgress(role, () =>
      Response.json(page([historyEntry("Justice", first), historyEntry("Duty", second), historyEntry("Past")])),
    );
    expect(await screen.findByRole("heading", { name: "Live debate" })).toBeTruthy();
    const justice = within(must((await screen.findByText("Justice")).closest("li"), "Justice row"));
    const duty = within(must(screen.getByText("Duty").closest("li"), "Duty row"));
    expect(justice.getByRole("progressbar", { name: "0% generated" }).getAttribute("aria-valuenow")).toBe("0");
    const bar = duty.getByRole("progressbar", { name: "64% generated" });
    expect(bar.getAttribute("aria-valuenow")).toBe("64");
    expect(duty.getByRole("status").textContent).toBe("Generating the report — check back in a moment…");
    expect(bar.closest('[aria-live], [role="status"]')).toBeNull();
    expect(duty.getByText("64% generated").closest('[aria-live], [role="status"]')).toBeNull();
    expect(screen.getAllByRole("progressbar")).toHaveLength(2);
    first = 100;
    second = undefined;
    await advanceReportTimer(4_000);
    expect((await justice.findByRole("progressbar", { name: "100% generated" })).getAttribute("aria-valuenow")).toBe(
      "100",
    );
    expect(duty.queryByRole("progressbar")).toBeNull();
    expect(duty.getByRole("link", { name: "View report" }).getAttribute("href")).toBe("/report/Duty");
    first = undefined;
    await advanceReportTimer(4_000);
    await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
    try {
      await act(async () => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
      });
      await advanceReportTimer(20_000);
      expect(pages).toEqual(["", "", ""]);
      expect(reports).toEqual([]);
    } finally {
      focusManager.setFocused(undefined);
    }
  },
);

test.each([
  [403, "forbidden"],
  [404, "not_found"],
] as const)("#435: a %i removes stale history progress and stops polling", async (status, code) => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  let available = true;
  const { pages, reports } = mountClassroomProgress("student", () =>
    available
      ? Response.json(page([historyEntry("Justice", 25)]))
      : Response.json({ code, message: "Activity history unavailable" }, { status }),
  );
  expect(await screen.findByRole("progressbar", { name: "25% generated" })).toBeTruthy();
  available = false;
  await advanceReportTimer(4_000);
  await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
  await advanceReportTimer(20_000);
  expect(pages).toHaveLength(2);
  expect(reports).toEqual([]);
});

test("#435: title translation polling resumes at its own interval when report progress ends", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  let progress: number | undefined = 75;
  const { pages, reports } = mountClassroomProgress("student", () =>
    Response.json(page([{ ...historyEntry("Duty", progress), translationStatus: "pending" }])),
  );
  expect(await screen.findByRole("progressbar", { name: "75% generated" })).toBeTruthy();
  progress = undefined;
  await advanceReportTimer(4_000);
  await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
  await advanceReportTimer(14_999);
  expect(pages).toHaveLength(2);
  await advanceReportTimer(1);
  expect(pages).toHaveLength(3);
  expect(reports).toEqual([]);
});

test("#435: report progress on a later page keeps that activity in sync", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  let progress: number | undefined = 39;
  const { pages, reports } = mountClassroomProgress("student", (url) =>
    Response.json(
      url.searchParams.has("cursor")
        ? page([historyEntry("Earlier", progress)])
        : { items: [historyEntry("Recent")], nextCursor: "older" },
    ),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
  expect(await screen.findByRole("progressbar", { name: "39% generated" })).toBeTruthy();
  progress = undefined;
  await advanceReportTimer(4_000);
  await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
  await advanceReportTimer(20_000);
  expect(pages).toEqual(["", "older", "", "older"]);
  expect(reports).toEqual([]);
});

test("#435: active activities and finished reports do not start report polling", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const { pages, reports } = mountClassroomProgress("student", () =>
    Response.json(page([{ ...historyEntry("Active"), finishedAt: null }, historyEntry("Ready")])),
  );
  expect(await screen.findByText("Ready")).toBeTruthy();
  await advanceReportTimer(20_000);
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(pages).toHaveLength(1);
  expect(reports).toEqual([]);
});

test("#679: after an activity ends a student can reopen their dialogue from the classroom, a teacher cannot", async () => {
  const past = {
    id: "act-past",
    mode: "live",
    idleTimeoutMinutes: 5,
    createdAt: timestamp,
    finishedAt: timestamp,
    topicTitle: "Justice",
    translationStatus: "ready",
  };
  const respond = (asRole: "student" | "teacher") => (url: URL) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, role: asRole, currentActivities: [] }]);
    if (url.pathname === "/api/classrooms/room/activities") return Response.json(page([past]));
  };

  mount("/classrooms/room", respond("student"));
  expect((await screen.findByRole("link", { name: "Review dialogue" })).getAttribute("href")).toBe(
    "/dialogue?activityId=act-past",
  );

  cleanup();
  mount("/classrooms/room", respond("teacher"));
  expect(await screen.findByText("Justice")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Review dialogue" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Review dialogue" })).toBeNull();
});

test("#928: activity history hides the active current activity instead of duplicating it", async () => {
  const currentActivity = {
    activityId: "act-now",
    topicId: "t-now",
    topicTitle: "Current live topic",
    topicStatement: "Live statement",
    translationStatus: "ready",
    mode: "live",
    idleTimeoutMinutes: 5,
    createdAt: timestamp,
  };
  const now = {
    id: "act-now",
    mode: "live",
    idleTimeoutMinutes: 5,
    createdAt: timestamp,
    finishedAt: null,
    topicTitle: "Current live topic",
    translationStatus: "ready",
  };
  const past = {
    id: "act-past",
    mode: "live",
    idleTimeoutMinutes: 5,
    createdAt: timestamp,
    finishedAt: timestamp,
    topicTitle: "Past topic",
    translationStatus: "ready",
  };
  mount("/classrooms/room", (url) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([{ ...room, role: "teacher", currentActivities: [currentActivity] }]);
    }
    if (url.pathname === "/api/classrooms/room/activities") return Response.json(page([now, past]));
  });
  const historySection = (await screen.findByRole("heading", { name: "Activity history" })).closest("section");
  if (!(historySection instanceof HTMLElement)) throw new Error("activity history section missing");
  expect(await within(historySection).findByText("Past topic")).toBeTruthy();
  expect(within(historySection).queryByText("Current live topic")).toBeNull();
  expect(screen.getAllByText("Current live topic")).toHaveLength(1);
});

test("#928: a finished current activity appears in activity history with report and review links", async () => {
  const ended = {
    id: "act-now",
    mode: "live",
    idleTimeoutMinutes: 5,
    createdAt: timestamp,
    finishedAt: timestamp,
    topicTitle: "Ended topic",
    translationStatus: "ready",
  };
  for (const role of ["student", "teacher"] as const) {
    mount("/classrooms/room", (url) => {
      if (url.pathname === "/api/classrooms") {
        return Response.json([{ ...room, role, currentActivities: [] }]);
      }
      if (url.pathname === "/api/classrooms/room/activities") return Response.json(page([ended]));
    });
    const historySection = (await screen.findByRole("heading", { name: "Activity history" })).closest("section");
    if (!(historySection instanceof HTMLElement)) throw new Error("activity history section missing");
    expect(await within(historySection).findByText("Ended topic")).toBeTruthy();
    const report = within(historySection).getByRole("link", { name: "View report" });
    expect(report.getAttribute("href")).toBe("/report/act-now");
    if (role === "student") {
      const review = within(historySection).getByRole("link", { name: "Review dialogue" });
      expect(review.getAttribute("href")).toBe("/dialogue?activityId=act-now");
    } else {
      expect(within(historySection).queryByRole("link", { name: "Review dialogue" })).toBeNull();
    }
    cleanup();
  }
});

test("#929: classroom home finishes an active activity behind a danger confirmation dialog", async () => {
  const currentActivity = {
    activityId: "act-now",
    topicId: "t-now",
    topicTitle: "Live topic",
    topicStatement: "Live statement",
    translationStatus: "ready",
    mode: "live",
    idleTimeoutMinutes: 5,
    createdAt: timestamp,
  };
  const finishCalls: string[] = [];
  let releaseFinish: (() => void) | undefined;
  const finishGate = new Promise<void>((resolve) => {
    releaseFinish = resolve;
  });
  const { router } = mount("/classrooms/room", async (url, init) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([{ ...room, role: "teacher", currentActivities: [currentActivity] }]);
    }
    if (url.pathname === "/api/classrooms/room/activities") return Response.json(page([]));
    if (url.pathname === "/api/activities/act-now/finish" && init?.method === "POST") {
      finishCalls.push(url.pathname);
      await finishGate;
      return Response.json({ status: "started" }, { status: 202 });
    }
    if (url.pathname === "/api/activities/act-now/report") return Response.json({ status: "pending" });
  });
  const finishButton = await screen.findByRole("button", { name: "Finish & view report" });
  expect(finishButton.className).toContain("bg-flag");
  fireEvent.click(finishButton);
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByText("End this activity?")).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(finishCalls).toHaveLength(0);

  fireEvent.click(finishButton);
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Finish & view report" }));
  await waitFor(() => expect(finishCalls).toHaveLength(1));
  expect(screen.getByRole("button", { name: "Finish & view report" }).hasAttribute("disabled")).toBe(true);
  releaseFinish?.();
  await waitFor(() => expect(router.state.location.pathname).toBe("/report/act-now"));
});

test("#929: a failed finish keeps the teacher on the classroom with a localized alert", async () => {
  const currentActivity = {
    activityId: "act-now",
    topicId: "t-now",
    topicTitle: "Live topic",
    topicStatement: "Live statement",
    translationStatus: "ready",
    mode: "live",
    idleTimeoutMinutes: 5,
    createdAt: timestamp,
  };
  const { router } = mount("/classrooms/room", (url, init) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([{ ...room, role: "teacher", currentActivities: [currentActivity] }]);
    }
    if (url.pathname === "/api/classrooms/room/activities") return Response.json(page([]));
    if (url.pathname === "/api/activities/act-now/finish" && init?.method === "POST") {
      return Response.json({ code: "internal_error", message: "finish failed" }, { status: 500 });
    }
  });
  fireEvent.click(await screen.findByRole("button", { name: "Finish & view report" }));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Finish & view report" }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("Something went wrong");
  expect(router.state.location.pathname).toBe("/classrooms/room");
});

test("#929: a finished activity stays in history with the non-danger view report link", async () => {
  const ended = {
    id: "act-now",
    mode: "live",
    idleTimeoutMinutes: 5,
    topicTitle: "Ended topic",
    createdAt: timestamp,
    finishedAt: timestamp,
    translationStatus: "ready",
  };
  const { router } = mount("/classrooms/room", (url) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([{ ...room, role: "teacher", currentActivities: [] }]);
    }
    if (url.pathname === "/api/classrooms/room/activities") return Response.json(page([ended]));
    if (url.pathname === "/api/activities/act-now/report") return Response.json({ status: "pending" });
  });
  const viewReport = await screen.findByRole("link", { name: "View report" });
  expect(viewReport.className).not.toContain("bg-flag");
  expect(screen.queryByRole("button", { name: "Finish & view report" })).toBeNull();
  fireEvent.click(viewReport);
  await waitFor(() => expect(router.state.location.pathname).toBe("/report/act-now"));
});

test("#929: finishing from classroom home invalidates the cached classroom summary", async () => {
  let finished = false;
  let classroomReads = 0;
  const currentActivity = {
    activityId: "act-now",
    topicId: "t-now",
    topicTitle: "Live topic",
    topicStatement: "Live statement",
    translationStatus: "ready",
    mode: "live",
    idleTimeoutMinutes: 5,
    createdAt: timestamp,
  };
  const { router, queryClient } = mount("/classrooms/room", (url, init) => {
    if (url.pathname === "/api/classrooms") {
      classroomReads += 1;
      return Response.json([{ ...room, role: "teacher", currentActivities: finished ? [] : [currentActivity] }]);
    }
    if (url.pathname === "/api/classrooms/room/activities") {
      return Response.json(
        page([
          {
            id: "act-now",
            mode: "live",
            idleTimeoutMinutes: 5,
            createdAt: timestamp,
            finishedAt: finished ? timestamp : null,
            topicTitle: "Live topic",
          },
        ]),
      );
    }
    if (url.pathname === "/api/activities/act-now/finish" && init?.method === "POST") {
      finished = true;
      return Response.json({ status: "started" }, { status: 202 });
    }
    if (url.pathname === "/api/activities/act-now/report") return Response.json({ status: "pending" });
  });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  fireEvent.click(await screen.findByRole("button", { name: "Finish & view report" }));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Finish & view report" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/report/act-now"));
  await waitFor(() => expect(classroomReads).toBeGreaterThan(1));
  await waitFor(() => {
    expect(invalidate).toHaveBeenCalledWith({ queryKey: classroomsScopeOptions.queryKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: backgroundTasksScopeOptions.queryKey });
  });
  await act(async () => {
    await router.navigate({ to: "/classrooms/$classroomId", params: { classroomId: "room" } });
  });
  expect(await screen.findByText("No topic in progress.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Finish & view report" })).toBeNull();
});

test("#933: activity and topic management live in separate classroom tabs with role gating", async () => {
  const topic = {
    id: "topic-a",
    classroomId: "room",
    title: "Topic A",
    statement: "Statement A",
    prompts: [],
    axes: [],
    sourceLang: "zh",
    translationStatus: "ready",
  };
  const currentActivity = {
    activityId: "activity-a",
    topicId: "topic-a",
    topicTitle: "Topic A",
    topicStatement: "Statement A",
    translationStatus: "ready",
    mode: "live",
    idleTimeoutMinutes: 5,
    createdAt: timestamp,
  };
  const makeMount = (role: "teacher" | "student", path: string) =>
    mount(path, (url) => {
      if (url.pathname === "/api/classrooms") {
        return Response.json([{ ...room, role, currentActivities: [currentActivity] }]);
      }
      if (url.pathname === "/api/classrooms/room/topics") return Response.json([topic]);
      if (url.pathname === "/api/topics") return Response.json([]);
      if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    });

  makeMount("teacher", "/classrooms/room");
  const nav = await screen.findByRole("navigation", { name: "Classroom sections" });
  expect(within(nav).getByRole("link", { name: "Activities" }).getAttribute("aria-current")).toBe("page");
  expect(await screen.findByRole("heading", { name: "Current topic" })).toBeTruthy();
  expect(await screen.findByRole("heading", { name: "Activity history" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Start a new topic" })).toBeTruthy();
  expect(screen.queryByLabelText("Custom topic title")).toBeNull();

  fireEvent.click(within(nav).getByRole("link", { name: "Topics" }));
  expect(await screen.findByRole("heading", { name: "Discussion topics" })).toBeTruthy();
  expect(await screen.findByLabelText("Custom topic title")).toBeTruthy();
  expect(await screen.findByRole("button", { name: 'Edit topic "Topic A"' })).toBeTruthy();
  expect(screen.getByText("Copy an existing topic")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Current topic" })).toBeNull();
  cleanup();

  makeMount("student", "/classrooms/room?tab=topics");
  expect(await screen.findByRole("heading", { name: "Discussion topics" })).toBeTruthy();
  expect(await screen.findByText("Topic A")).toBeTruthy();
  expect(screen.queryByLabelText("Custom topic title")).toBeNull();
  expect(screen.queryByRole("button", { name: 'Edit topic "Topic A"' })).toBeNull();
  expect(screen.queryByText("Copy an existing topic")).toBeNull();
  cleanup();

  makeMount("teacher", "/classrooms/room?tab=topics");
  expect(await screen.findByRole("heading", { name: "Discussion topics" })).toBeTruthy();
});

test("#931: classroom home shows every active activity and finishes only the chosen one", async () => {
  const activeActivities = [
    {
      activityId: "activity-a",
      topicId: "topic-a",
      topicTitle: "Active A",
      topicStatement: "Statement A",
      translationStatus: "ready",
      mode: "live",
      idleTimeoutMinutes: 5,
      createdAt: timestamp,
    },
    {
      activityId: "activity-b",
      topicId: "topic-b",
      topicTitle: "Active B",
      topicStatement: "Statement B",
      translationStatus: "ready",
      mode: "live",
      idleTimeoutMinutes: 5,
      createdAt: timestamp,
    },
  ];
  const finished: string[] = [];
  const historyItems = [
    {
      id: "activity-a",
      mode: "live",
      idleTimeoutMinutes: 5,
      createdAt: timestamp,
      finishedAt: null,
      topicTitle: "Active A",
    },
    {
      id: "activity-b",
      mode: "live",
      idleTimeoutMinutes: 5,
      createdAt: timestamp,
      finishedAt: null,
      topicTitle: "Active B",
    },
    {
      id: "activity-old",
      mode: "live",
      idleTimeoutMinutes: 5,
      createdAt: timestamp,
      finishedAt: timestamp,
      topicTitle: "Old topic",
    },
  ];
  const { router } = mount("/classrooms/room", (url, init) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([{ ...room, role: "teacher", currentActivities: activeActivities }]);
    }
    if (url.pathname === "/api/classrooms/room/activities") return Response.json(page(historyItems));
    if (url.pathname === "/api/activities/activity-b/finish" && init?.method === "POST") {
      finished.push("activity-b");
      return Response.json({ status: "started" }, { status: 202 });
    }
    if (url.pathname === "/api/activities/activity-b/report") return Response.json({ status: "pending" });
  });
  expect(await screen.findByRole("heading", { name: "Active A" })).toBeTruthy();
  expect(await screen.findByRole("heading", { name: "Active B" })).toBeTruthy();
  const historySection = (await screen.findByRole("heading", { name: "Activity history" })).closest("section");
  if (!(historySection instanceof HTMLElement)) throw new Error("activity history section missing");
  expect(await within(historySection).findByText("Old topic")).toBeTruthy();
  expect(within(historySection).queryByText("Active A")).toBeNull();
  expect(within(historySection).queryByText("Active B")).toBeNull();

  const finishButtons = screen.getAllByRole("button", { name: "Finish & view report" });
  expect(finishButtons).toHaveLength(2);
  const secondFinish = finishButtons[1];
  if (!secondFinish) throw new Error("second finish button missing");
  fireEvent.click(secondFinish);
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Finish & view report" }));
  await waitFor(() => expect(finished).toEqual(["activity-b"]));
  await waitFor(() => expect(router.state.location.pathname).toBe("/report/activity-b"));
});
