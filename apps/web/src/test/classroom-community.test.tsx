import { ClassroomBanSchema, type ClassroomBan, type ClassroomMute } from "@socrates/contract";
import { QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { fetchMockOf, must } from "./helpers";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setLocale } from "@/i18n";
import { activityOptions, classroomActivitiesOptions } from "@/api/queries";
import { parseJoinTarget } from "@/lib/joinCode";
import { routeTree } from "@/routeTree.gen";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/SocratesCompanion", () => ({ SocratesWindow: () => null }));

const token = "1234567890abcdef1234567890abcdef";
const timestamp = "2026-11-22T03:00:00.000Z";
const student = { id: "student", name: "Student", isAdmin: false, emailVerified: true };
const room = {
  id: "room",
  role: "student",
  name: "Ethics seminar",
  teacherName: "Socrates",
  memberCount: 1,
  current: null,
};
const post = (body: string) => ({
  id: "post",
  authorId: student.id,
  authorName: student.name,
  createdAt: timestamp,
  body,
});
const page = (items: unknown[]) => ({ items, nextCursor: null });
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
  respond: (url: URL, init?: RequestInit) => Response | undefined,
  user: typeof student | null = student,
) {
  const fetch = vi.fn(
    fetchMockOf(async (url, init) => {
      if (url.pathname === "/api/me") return Response.json(user);
      if (url.pathname === "/api/classrooms") return respond(url, init) ?? Response.json([room]);
      if (url.pathname === "/api/classrooms/room/activities") return respond(url, init) ?? Response.json(page([]));
      return respond(url, init) ?? Response.json({ code: "not_found" }, { status: 404 });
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
  return { fetch, router };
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
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const lang = new Headers(input instanceof Request ? input.headers : init?.headers).get("Accept-Language");
    return Response.json(page([{ id: "past", topicTitle: lang === "es" ? "Justicia" : "Justice" }]));
  });
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const english = await client.fetchInfiniteQuery(classroomActivitiesOptions("room", "en"));
  const spanish = await client.fetchInfiniteQuery(classroomActivitiesOptions("room", "es"));
  expect(english.pages[0]?.items[0]?.topicTitle).toBe("Justice");
  expect(spanish.pages[0]?.items[0]?.topicTitle).toBe("Justicia");
});

test("#791: switching back to a pending language immediately checks for a completed title and statement", async () => {
  let ready = false;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const es = new Headers(input instanceof Request ? input.headers : init?.headers).get("Accept-Language") === "es";
    const topic = es
      ? { title: "Justicia", statement: "¿Es justo?", translationStatus: "ready" }
      : ready
        ? { title: "Justice", statement: "Is it fair?", translationStatus: "ready" }
        : { title: "正義", statement: "公平嗎？", translationStatus: "pending" };
    return Response.json({ topic });
  });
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
  vi.stubGlobal("fetch", async () =>
    Response.json({
      topic: { title: ready ? "Justice" : "正義", translationStatus: ready ? "ready" : "pending" },
    }),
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
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ topic: { title: "正義", translationStatus: "failed" } }))
    .mockResolvedValueOnce(Response.json({ topic: { title: "Justice", translationStatus: "ready" } }));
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
      const current = {
        activityId: "active",
        topicId: "phones",
        status: "active",
        finishedAt: null,
        topicTitle: ready ? "School phones" : "校園手機",
        topicStatement: ready ? "Ban phones?" : "應該禁用手機嗎？",
        translationStatus,
      };
      return Response.json([{ ...room, current }]);
    }
    if (url.pathname.endsWith("/activities")) {
      return Response.json(
        page([
          {
            id: "past",
            mode: "live",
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

test("#791: teachers can preview translations and identify fallback without changing the classroom language", async () => {
  mount("/classrooms/room", (url, init) => {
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
  await waitFor(() => expect(screen.getAllByText(/Translation failed/)).toHaveLength(2));
  fireEvent.change(preview, { target: { value: "es" } });
  expect(await screen.findByText("¿Prohibir los móviles?")).toBeTruthy();
  expect(screen.getByText("Móviles")).toBeTruthy();
  expect(screen.getByText("校園手機")).toBeTruthy();
  expect(document.documentElement.lang).toBe("en");
  fireEvent.change(preview, { target: { value: "zh" } });
  await waitFor(() => expect(screen.getAllByText("校園手機")).toHaveLength(2));
  expect(screen.queryByText("Móviles")).toBeNull();
  act(() => setLocale("es"));
  await waitFor(() => expect(screen.getAllByText("Móviles")).toHaveLength(2));
  expect(screen.getAllByText("¿Prohibir los móviles?")).toHaveLength(2);
  expect(screen.queryByText("校園手機")).toBeNull();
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

test("#572: leaving ends conversation access, keeps personal reports and does not lift a ban", async () => {
  mount("/classrooms/room?tab=members", (url) => {
    if (url.pathname.endsWith("/members")) {
      return Response.json({ ...page([]), teacher: { id: "teacher", name: "Socrates" } });
    }
  });
  fireEvent.click(await screen.findByRole("button", { name: "Leave classroom" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).toContain("lose access to this classroom and its conversations");
  expect(dialog.textContent).toContain("Your personal reports remain available");
  expect(dialog.textContent).toContain("cannot rejoin while banned");
});

test("#572: a student blocked from posting sees the classroom ban message and keeps the draft", async () => {
  mount("/classrooms/room?tab=board", (url, init) => {
    if (!url.pathname.endsWith("/posts")) return undefined;
    if (init?.method === "POST") {
      return Response.json({ code: "classroom_banned", message: "Server text" }, { status: 403 });
    }
    return Response.json(page([post("Existing discussion")]));
  });
  expect(await screen.findByText("Existing discussion")).toBeTruthy();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Keep this draft" } });
  fireEvent.click(screen.getByRole("button", { name: "Post" }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "You cannot participate in or rejoin this classroom while banned. Your personal reports remain available. You can read past conversations while you are a member.",
  );
  expect(screen.getByDisplayValue("Keep this draft")).toBeTruthy();
});

test("retries the same draft with the original idempotency key and reloads after a classroom event", async () => {
  const keys: Array<string | null> = [];
  let items = [post("Initial topic")];
  mount("/classrooms/room?tab=board", (url, init) => {
    if (!url.pathname.endsWith("/posts")) return undefined;
    if (init?.method === "POST") {
      const body: unknown = JSON.parse(typeof init.body === "string" ? init.body : "{}");
      keys.push(typeof body === "object" && body !== null && "requestKey" in body ? String(body.requestKey) : null);
      if (keys.length === 1) return Response.json({ code: "internal_error" }, { status: 503 });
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
  mount("/classrooms", (url, init) => {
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
  fireEvent.click(await screen.findByRole("button", { name: "My reports" }));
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
  mount("/classrooms/room", (url, init) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, role: "teacher" }]);
    if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    if (url.pathname === "/api/topics") return Response.json([]);
    if (url.pathname.endsWith("/topics")) return Response.json([topic]);
    if (url.pathname.endsWith("/calendar-events")) {
      if (init?.method === "POST") {
        const input = JSON.parse(typeof init.body === "string" ? init.body : "{}");
        event = { ...input, id: "event", classroomId: "room", activity: null, endsAt: null };
        return Response.json(event, { status: 201 });
      }
      return Response.json(page(event ? [event] : []));
    }
    if (url.pathname.endsWith("/activities") && init?.method === "POST") {
      startBody = JSON.parse(typeof init.body === "string" ? init.body : "{}");
      event = { ...event, activity: { id: "activity", finishedAt: null } };
      return Response.json(
        { activityId: "activity", classroomId: "room", mode: "live", code: "code", url: "/join/code" },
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
  const dashboard = await screen.findByRole("link", { name: "Live dashboard" });
  expect(dashboard.getAttribute("href")).toBe("/t/live/activity");
  expect(startBody).toMatchObject({
    topicId: "ethics",
    calendarEventId: "event",
    mode: "live",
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

test("#459: teacher sees the 6-character invite code in the classroom header and members tab with empty-activity warning", async () => {
  const teacherRoom = { ...room, role: "teacher", code: "abc234", url: "/join/abc234" };
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  const { router } = mount("/classrooms/room", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([teacherRoom]);
    if (url.pathname === "/api/config") return Response.json({ reportAxes: "ai" });
    if (url.pathname === "/api/topics") return Response.json([]);
    if (url.pathname.endsWith("/topics")) return Response.json([]);
    if (url.pathname.endsWith("/members"))
      return Response.json({ teacher: { id: student.id, name: "Socrates" }, ...page([]) });
    if (url.pathname.endsWith("/invites")) return Response.json(page([]));
  });
  expect(await screen.findByText("abc234")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith("abc234"));
  fireEvent.click(screen.getByRole("link", { name: "QR & links" }));
  await waitFor(() => expect(router.state.location.searchStr).toBe("?tab=members"));
  expect(await screen.findByRole("heading", { name: "Classroom invite code" })).toBeTruthy();
  expect(screen.getByText(`${window.location.origin}/join/abc234`)).toBeTruthy();
  expect(screen.getByText("No topic has started yet, so students can’t join with the code.")).toBeTruthy();
});

test("#459: active live classroom hides the empty-activity warning and students never see the invite code", async () => {
  const activeTeacherRoom = {
    ...room,
    role: "teacher",
    code: "abc234",
    url: "/join/abc234",
    current: {
      activityId: "act-1",
      topicId: "t-1",
      topicTitle: "Trolley",
      topicStatement: "Pull the lever?",
      finished: false,
    },
  };
  mount("/classrooms/room?tab=members", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([activeTeacherRoom]);
    if (url.pathname.endsWith("/members"))
      return Response.json({ teacher: { id: student.id, name: "Socrates" }, ...page([]) });
    if (url.pathname.endsWith("/invites")) return Response.json(page([]));
  });
  expect(await screen.findByRole("heading", { name: "Classroom invite code" })).toBeTruthy();
  expect(screen.queryByText("No topic has started yet, so students can’t join with the code.")).toBeNull();

  cleanup();
  mount("/classrooms/room?tab=members", (url) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, code: null, url: null }]);
    if (url.pathname.endsWith("/members"))
      return Response.json({ teacher: { id: "t", name: "Socrates" }, ...page([]) });
  });
  expect(await screen.findByText("Socrates")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Classroom invite code" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Copy code" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Mute and ban history" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Ban .* from this classroom/ })).toBeNull();
});

const mute = (id: string, changes: Partial<ClassroomMute> = {}): ClassroomMute => ({
  id,
  classroomId: "room",
  userId: "u1",
  createdBy: "teacher-1",
  createdAt: "2026-11-22T02:45:00.000Z",
  expiresAt: "2026-11-22T03:20:00.000Z",
  status: "expired",
  reason: id,
  revokedBy: null,
  revokedAt: null,
  ...changes,
});

const ban = (id: string, changes: Partial<ClassroomBan> = {}): ClassroomBan =>
  ClassroomBanSchema.parse({
    id,
    classroomId: "room",
    userId: "u1",
    createdBy: "moderator",
    createdAt: "2026-11-22T02:45:00.000Z",
    status: "active",
    reason: id,
    revokedBy: null,
    revokedAt: null,
    ...changes,
  });

test("#572: an admin can moderate a class without opening teacher tools or changing the global account", async () => {
  const requests: string[] = [];
  const writes: unknown[] = [];
  let current: ClassroomBan | undefined;
  mount(
    "/admin?tab=users",
    ({ pathname }, init) => {
      requests.push(pathname);
      if (pathname === "/api/admin/users") return Response.json([]);
      if (pathname === "/api/classrooms/room/mute-targets") {
        return Response.json({
          items: [
            {
              id: "u1",
              name: "Jo",
              reason: null,
              muteId: null,
              expiresAt: null,
              ban: current && { id: current.id, reason: current.reason },
            },
          ],
        });
      }
      if (pathname === "/api/classrooms/room/bans" && init?.method === "POST") {
        writes.push(JSON.parse(String(init.body)));
        current = ban("b1", { reason: "Repeated disruption" });
        return Response.json(current, { status: 201 });
      }
      if (pathname === "/api/classrooms/room/mutes") return Response.json(page([]));
      if (pathname === "/api/classrooms/room/bans") return Response.json(page(current ? [current] : []));
    },
    { ...student, id: "moderator", isAdmin: true },
  );
  const classroom = await screen.findByRole("textbox", { name: "Classroom ID or link" });
  const load = screen.getByRole("button", { name: "Load classroom" });
  fireEvent.change(classroom, { target: { value: "https://other.example/classrooms/room" } });
  expect(load).toHaveProperty("disabled", true);
  expect(requests).toEqual(["/api/admin/users"]);
  fireEvent.change(classroom, { target: { value: `${window.location.origin}/classrooms/room?tab=members` } });
  fireEvent.click(load);
  expect(await screen.findByRole("button", { name: "Temporarily mute Jo" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Ban Jo from this classroom" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText(/rejoin room\./)).toBeTruthy();
  fireEvent.change(within(dialog).getByLabelText("Reason"), { target: { value: "Repeated disruption" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirm ban" }));
  expect(await screen.findByRole("button", { name: "Lift ban for Jo in this classroom" })).toBeTruthy();
  expect(writes).toEqual([{ userId: "u1", reason: "Repeated disruption" }]);
  fireEvent.click(screen.getByRole("button", { name: "Mute and ban history" }));
  expect(await screen.findByText("Repeated disruption")).toBeTruthy();
  fireEvent.change(classroom, { target: { value: "other" } });
  expect(screen.queryByRole("button", { name: "Lift ban for Jo in this classroom" })).toBeNull();
  expect(screen.queryByText("Repeated disruption")).toBeNull();
  expect(new Set(requests)).toEqual(
    new Set([
      "/api/admin/users",
      "/api/classrooms/room/mute-targets",
      "/api/classrooms/room/bans",
      "/api/classrooms/room/mutes",
    ]),
  );
});

test("#572: only accounts missing from the complete roster appear outside the member list", async () => {
  const teacher = { id: student.id, name: "Socrates" };
  const member = { id: "u2", name: "Jo", joinedAt: timestamp };
  const unmuted = { muteId: null, reason: null, expiresAt: null };
  mount("/classrooms/room?tab=members", (url) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([{ ...room, role: "teacher", memberCount: 2, code: "abc234", url: "/join/abc234" }]);
    }
    if (url.pathname.endsWith("/members")) {
      if (url.searchParams.get("cursor") === "second") return Response.json({ teacher, ...page([member]) });
      return Response.json({ teacher, items: [{ id: "u1", name: "Sam", joinedAt: timestamp }], nextCursor: "second" });
    }
    if (url.pathname.endsWith("/invites")) return Response.json(page([]));
    if (url.pathname.endsWith("/mute-targets")) {
      return Response.json({
        items: [
          { id: "u1", name: "Sam", ...unmuted },
          { id: "u2", name: "Jo", ...unmuted, ban: { id: "b2", reason: "Member ban" } },
          { id: "u3", name: "Past guest", ...unmuted, ban: { id: "b3", reason: "Guest ban" } },
        ],
      });
    }
  });
  expect(await screen.findByRole("button", { name: "Ban Sam from this classroom" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Banned accounts outside this list" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Lift ban for Jo in this classroom" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Load more" }));
  expect(await screen.findByRole("heading", { name: "Banned accounts outside this list" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Lift ban for Past guest in this classroom" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Remove Jo" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Lift ban for Jo in this classroom" })).toBeTruthy();
});

test("#572: a confirmed ban survives a failed refresh and lifting it preserves the original mute", async () => {
  const writes: unknown[] = [];
  let record: ClassroomBan | undefined;
  mount("/classrooms/room?tab=members", (url, init) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([{ ...room, role: "teacher", code: "abc234", url: "/join/abc234" }]);
    }
    if (url.pathname.endsWith("/members")) {
      return Response.json({
        teacher: { id: student.id, name: "Socrates" },
        ...page([{ id: "u1", name: "Jo", joinedAt: timestamp }]),
      });
    }
    if (url.pathname.endsWith("/invites") || url.pathname.endsWith("/mutes")) return Response.json(page([]));
    if (url.pathname.endsWith("/mute-targets")) {
      if (record) return Response.json({ code: "internal_error", message: "Internal error" }, { status: 503 });
      return Response.json({
        items: [
          {
            id: "u1",
            name: "Jo",
            reason: "Existing mute",
            muteId: "m1",
            expiresAt: "2099-01-01T00:00:00.000Z",
          },
          {
            id: "u2",
            name: "Past guest",
            muteId: null,
            reason: null,
            expiresAt: null,
            ban: { id: "b2", reason: "Earlier ban" },
          },
        ],
      });
    }
    if (url.pathname.endsWith("/bans") && init?.method === "POST") {
      writes.push(JSON.parse(String(init.body)));
      record = ban("b1", { reason: "Repeated disruption" });
      return Response.json(record, { status: 201 });
    }
    if (url.pathname.endsWith("/bans/b1/revoke") && init?.method === "POST") {
      writes.push("lift b1");
      record = ban("b1", {
        reason: "Repeated disruption",
        status: "revoked",
        revokedAt: timestamp,
        revokedBy: "owner",
      });
      return Response.json(record);
    }
    if (url.pathname.endsWith("/bans")) return Response.json(page(record ? [record] : []));
  });
  const open = await screen.findByRole("button", { name: "Ban Jo from this classroom" });
  expect(screen.getByRole("button", { name: "Lift ban for Past guest in this classroom" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Mute and ban history" }));
  expect(await screen.findByText("No matching ban records.")).toBeTruthy();
  fireEvent.click(open);
  const dialog = screen.getByRole("dialog", { name: "Ban Jo from this classroom" });
  expect(within(dialog).getByText(/Ethics seminar/)).toBeTruthy();
  expect(within(dialog).getByText(/past conversations and reports/)).toBeTruthy();
  const reason = within(dialog).getByLabelText("Reason");
  const confirm = within(dialog).getByRole("button", { name: "Confirm ban" });
  fireEvent.change(reason, { target: { value: "    " } });
  expect(confirm.hasAttribute("disabled")).toBe(true);
  fireEvent.change(reason, { target: { value: "  Repeated disruption  " } });
  expect(writes).toEqual([]);
  fireEvent.click(confirm);
  const lift = await screen.findByRole("button", { name: "Lift ban for Jo in this classroom" });
  expect(writes).toEqual([{ userId: "u1", reason: "Repeated disruption" }]);
  expect(await screen.findByText("Repeated disruption")).toBeTruthy();
  fireEvent.click(lift);
  const confirmation = screen.getByRole("alertdialog", { name: "Lift ban for Jo in this classroom" });
  expect(within(confirmation).getByText("Repeated disruption")).toBeTruthy();
  fireEvent.click(within(confirmation).getByRole("button", { name: "Cancel" }));
  expect(writes).toHaveLength(1);
  fireEvent.click(lift);
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Lift ban" }));
  expect(await screen.findByRole("button", { name: "Ban Jo from this classroom" })).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Muted until .+ · Manage mute for Jo$/ })).toBeTruthy();
  expect(writes).toEqual([{ userId: "u1", reason: "Repeated disruption" }, "lift b1"]);
  expect(await screen.findByText(/Ban lifted by owner/)).toBeTruthy();
});

test("#572: a teacher can page through a classroom's mute history, including lifted mutes", async () => {
  const cursors: (string | null)[] = [];
  mount("/classrooms/room?tab=members", (url) => {
    if (url.pathname === "/api/classrooms") {
      return Response.json([{ ...room, role: "teacher", code: "abc234", url: "/join/abc234" }]);
    }
    if (url.pathname.endsWith("/members")) {
      return Response.json({ teacher: { id: student.id, name: "Socrates" }, ...page([]) });
    }
    if (url.pathname.endsWith("/invites")) return Response.json(page([]));
    if (url.pathname.endsWith("/mute-targets")) {
      return Response.json({ items: [{ id: "u1", name: "Jo", reason: null, muteId: null, expiresAt: null }] });
    }
    if (url.pathname.endsWith("/bans")) return Response.json(page([]));
    if (url.pathname.endsWith("/mutes")) {
      const before = url.searchParams.get("before");
      cursors.push(before);
      if (before === "first") return Response.json(page([mute("Older record", { userId: "former-member" })]));
      return Response.json({
        items: [mute("first", { reason: "Disruption", status: "revoked", revokedBy: "admin-2", revokedAt: timestamp })],
        nextCursor: "first",
      });
    }
  });
  const toggle = await screen.findByRole("button", { name: "Mute and ban history" });
  expect(cursors).toEqual([]);
  fireEvent.click(toggle);
  expect(await screen.findByText("Disruption")).toBeTruthy();
  expect(screen.getByText(/teacher-1/)).toBeTruthy();
  expect(screen.getByText(/admin-2/)).toBeTruthy();
  expect(screen.getByText(/Jo.*u1/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Load more" }));
  expect(await screen.findByText("Older record")).toBeTruthy();
  expect(screen.getByText(/former-member/)).toBeTruthy();
  expect(cursors).toEqual([null, "first"]);
  fireEvent.click(toggle);
  expect(screen.queryByText("Disruption")).toBeNull();
});

function mountMuteReport(role: "teacher" | "student", respond?: (url: URL) => Response | undefined) {
  const requests: string[] = [];
  const person = {
    participantName: "Jo",
    pseudonym: "S1",
    analysis: null,
    indicators: null,
    engagement: { visibility: "hidden" },
    violations: [],
    positions: [],
  };
  const topicTitle = "Justice";
  const finishedAt = "2026-11-22T04:00:00.000Z";
  const liveStudent = {
    kind: "guest",
    name: "Jo",
    status: "idle",
    rounds: 1,
    lastActiveAt: timestamp,
    concludedAt: null,
    conclusionProposed: false,
    flags: [],
    tone: null,
  };
  const history = { id: "a", mode: "live", createdAt: timestamp, finishedAt, topicTitle };
  mount("/report/a", (url) => {
    if (url.pathname === "/api/activities/a/report") {
      if (role === "student") return Response.json({ status: "ready", report: { ...person, topicTitle, role } });
      return Response.json({
        status: "partial",
        missing: ["class_report"],
        report: {
          role,
          topicTitle,
          classReport: null,
          engagementVisibility: { classReport: false, student: false },
          students: [
            { ...person, participantId: "p1", participantKind: "guest" },
            { ...person, participantId: "p2", participantKind: "guest", pseudonym: "S2" },
          ],
        },
      });
    }
    requests.push(url.pathname);
    const response = respond?.(url);
    if (response) return response;
    if (url.pathname === "/api/activities/a") {
      return Response.json({
        id: "a",
        classroomId: "room",
        classroomName: room.name,
        participantId: null,
        participantKind: null,
        mode: "live",
        topic: { id: "t", title: topicTitle, statement: "Discuss", prompts: [], axes: [], classroomId: "room" },
        status: "finished",
        finishedAt,
      });
    }
    if (url.pathname === "/api/activities/a/live") {
      return Response.json({
        activityId: "a",
        status: "finished",
        finishedAt,
        asOf: finishedAt,
        students: [
          { ...liveStudent, id: "p2" },
          { ...liveStudent, id: "p1", muteUserId: "u1" },
        ],
      });
    }
    if (url.pathname === "/api/classrooms/room/activities") {
      return url.searchParams.get("cursor") === "older"
        ? Response.json(page([history]))
        : Response.json({ items: [{ ...history, id: "other" }], nextCursor: "older" });
    }
    if (url.pathname === "/api/classrooms/room/bans") {
      if (url.searchParams.get("before") === "earlier") return Response.json(page([ban("Earlier active ban")]));
      return Response.json({
        items: [
          ban("Same account, during activity", {
            status: "revoked",
            revokedBy: "owner",
            revokedAt: "2026-11-22T03:30:00.000Z",
          }),
          ban("Different account", { userId: "u2" }),
          ban("Different room", { classroomId: "other" }),
          ban("Too late", { createdAt: finishedAt }),
          ban("Too early", { status: "revoked", revokedBy: "admin", revokedAt: timestamp }),
        ],
        nextCursor: "earlier",
      });
    }
    if (url.pathname === "/api/classrooms/room/mutes") {
      if (url.searchParams.get("before") === "older-mute") return Response.json(page([mute("Correct record")]));
      return Response.json({
        items: [
          mute("Outside activity", { createdAt: finishedAt, expiresAt: "2026-11-22T05:00:00.000Z" }),
          mute("Other student", { userId: "u2" }),
          mute("Other class", { classroomId: "other" }),
          mute("Ended at start", { expiresAt: timestamp }),
          mute("Lifted before start", {
            status: "revoked",
            revokedBy: "admin-2",
            revokedAt: "2026-11-22T02:55:00.000Z",
          }),
        ],
        nextCursor: "older-mute",
      });
    }
  });
  return requests;
}

test("#572: a teacher sees only the selected participant's mutes and bans overlapping the reported activity", async () => {
  const requests = mountMuteReport("teacher");
  fireEvent.click(await screen.findByRole("tab", { name: "Individual" }));
  expect(requests).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Mute and ban history for this activity" }));
  const bans = await screen.findByRole("region", { name: "Classroom bans" });
  expect(await within(bans).findByText("Same account, during activity")).toBeTruthy();
  expect(within(bans).queryByText(/Different account|Different room|Too late|Too early/)).toBeNull();
  fireEvent.click(within(bans).getByRole("button", { name: "Load more" }));
  expect(await within(bans).findByText("Earlier active ban")).toBeTruthy();
  const mutes = screen.getByRole("region", { name: "Temporary mutes" });
  fireEvent.click(await within(mutes).findByRole("button", { name: "Load more" }));
  expect(await screen.findByText("Correct record")).toBeTruthy();
  expect(
    screen.queryByText(/Outside activity|Other student|Other class|Ended at start|Lifted before start/),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Jo.*S2/ }));
  expect(screen.queryByText("Correct record")).toBeNull();
  expect(screen.queryByText("Earlier active ban")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Mute and ban history for this activity" }));
  expect(await screen.findByText("No account linked to this participant.")).toBeTruthy();
  expect(requests.filter((path) => path.endsWith("/mutes"))).toHaveLength(2);
  expect(requests.filter((path) => path.endsWith("/bans"))).toHaveLength(2);
  expect(requests.filter((path) => path.endsWith("/live"))).toHaveLength(1);
});

test.each([
  { mode: "test", status: "finished", finishedAt: "2026-11-22T04:00:00.000Z" },
  { mode: "live", status: "active", finishedAt: null },
])("#572: moderation history is unavailable in reports for $status $mode activities", async (activity) => {
  const requests = mountMuteReport("teacher", (url) => {
    if (url.pathname === "/api/activities/a") {
      return Response.json({
        id: "a",
        classroomId: "room",
        classroomName: room.name,
        participantId: null,
        participantKind: null,
        topic: { id: "t", title: "Justice", statement: "Discuss", prompts: [], axes: [], classroomId: "room" },
        ...activity,
      });
    }
  });
  fireEvent.click(await screen.findByRole("tab", { name: "Individual" }));
  fireEvent.click(screen.getByRole("button", { name: "Mute and ban history for this activity" }));
  expect(await screen.findByText("Mute and ban history is unavailable for this activity.")).toBeTruthy();
  expect(requests).toEqual(["/api/activities/a"]);
});

test("#572: an unmatched participant cannot be treated as an anonymous guest or resolved by name", async () => {
  const requests = mountMuteReport("teacher", (url) => {
    if (url.pathname.endsWith("/live")) {
      return Response.json({
        activityId: "a",
        status: "finished",
        finishedAt: "2026-11-22T04:00:00.000Z",
        asOf: "2026-11-22T04:00:00.000Z",
        students: [],
      });
    }
  });
  fireEvent.click(await screen.findByRole("tab", { name: "Individual" }));
  fireEvent.click(screen.getByRole("button", { name: "Mute and ban history for this activity" }));
  expect(await screen.findByText("Mute and ban history is unavailable for this activity.")).toBeTruthy();
  expect(requests.some((path) => path.endsWith("/mutes") || path.endsWith("/bans"))).toBe(false);
});

test("#572: a failed history lookup can be retried and is distinct from an empty history", async () => {
  let retry = false;
  mountMuteReport("teacher", (url) => {
    if (url.pathname.endsWith("/mutes")) {
      return retry
        ? Response.json(page([]))
        : Response.json({ code: "not_found", message: "Not found" }, { status: 404 });
    }
  });
  fireEvent.click(await screen.findByRole("tab", { name: "Individual" }));
  fireEvent.click(screen.getByRole("button", { name: "Mute and ban history for this activity" }));
  const again = await screen.findByRole("button", { name: "Try again" });
  expect(screen.queryByText("No matching mute records.")).toBeNull();
  retry = true;
  fireEvent.click(again);
  expect(await screen.findByText("No matching mute records.")).toBeTruthy();
});

test("#572: a student's personal report neither loads nor offers the classroom's moderation history", async () => {
  const requests = mountMuteReport("student");
  expect(await screen.findByRole("button", { name: "Download student report PDF" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Mute and ban history/ })).toBeNull();
  expect(requests).toEqual([]);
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
      return Response.json({ teacher: { id: student.id, name: "Socrates" }, ...page([]) });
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
        code: "abc234",
        classroomName: room.name,
        topic: { id: "t", classroomId: "room", title: "T", statement: "S", prompts: [], axes: [] },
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

test("#679: after an activity ends a student can reopen their dialogue from the classroom, a teacher cannot", async () => {
  const ended = {
    activityId: "act-now",
    topicId: "t-1",
    topicTitle: "Trolley",
    topicStatement: "Pull the lever?",
    status: "finished",
    finished: true,
  };
  const past = { id: "act-past", mode: "live", createdAt: timestamp, finishedAt: timestamp, topicTitle: "Justice" };
  const respond = (asRole: "student" | "teacher") => (url: URL) => {
    if (url.pathname === "/api/classrooms") return Response.json([{ ...room, role: asRole, current: ended }]);
    if (url.pathname === "/api/classrooms/room/activities") return Response.json(page([past]));
  };

  mount("/classrooms/room", respond("student"));
  expect((await screen.findByRole("link", { name: "Review dialogue" })).getAttribute("href")).toBe(
    "/dialogue?activityId=act-past",
  );
  expect(screen.getByRole("button", { name: "Review dialogue" })).toBeTruthy();

  cleanup();
  mount("/classrooms/room", respond("teacher"));
  expect(await screen.findByText("Justice")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Review dialogue" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Review dialogue" })).toBeNull();
});
