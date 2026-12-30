import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setLocale } from "@/i18n";
import { routeTree } from "@/routeTree.gen";
import { contractFetch } from "./helpers";

const topic = {
  id: "topic-1",
  title: "Is AI art?",
  statement: "Can AI-generated imagery count as art?",
  summary: "AI and authorship",
  prompts: [],
  axes: [],
  classroomId: "cls-own",
};

const me = { id: "u_teacher", name: "林老師", isAdmin: false, emailVerified: true, isAnonymous: false };

function stubBrowserApis() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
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

function mount(path: string, handler: (pathname: string, init?: RequestInit) => Response) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = input instanceof Request ? input.url : String(input);
        const { pathname } = new URL(url, "http://localhost");
        const method = input instanceof Request ? input.method : (init?.method ?? "GET");
        const body = input instanceof Request ? await input.clone().text() : init?.body;
        return handler(pathname, { method, body });
      }),
    ),
  );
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
  return { router };
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setLocale("en");
  stubBrowserApis();
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

test("the join code page tells the teacher they own the classroom and routes them there without joining", async () => {
  const { router } = mount("/join/abcdef", (pathname, init) => {
    if (pathname === "/api/me") return Response.json(me);
    if (pathname === "/api/join/abcdef") {
      return Response.json({
        scope: "classroom",
        code: "abcdef",
        classroomName: "Ethics",
        activities: [{ activityId: "act-1", topic }],
      });
    }
    if (pathname === "/api/join" && init?.method === "POST") {
      return Response.json({ kind: "teacher", user: me, activityId: "act-1", classroomId: "cls-own" });
    }
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });

  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Start the dialogue" }));

  expect(await screen.findByRole("heading", { name: "This is your own classroom" })).toBeTruthy();
  expect(screen.getByText(/not counted as a student/)).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Go to your classroom" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/classrooms/cls-own"));
});

test("#1023: an activity join code asks how to join this activity, not this classroom", async () => {
  mount("/join/act234", (pathname) => {
    if (pathname === "/api/me") return Response.json(null);
    if (pathname === "/api/join/act234") {
      return Response.json({
        scope: "activity",
        code: "act234",
        classroomName: "Ethics",
        activity: { activityId: "act-1", topic },
      });
    }
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });

  expect(await screen.findByText("How do you want to join this activity?")).toBeTruthy();
  expect(screen.queryByText("How do you want to join this classroom?")).toBeNull();
});

test("the activity invite page sends the teacher to the classroom instead of the dialogue", async () => {
  const { router } = mount("/join/a/invtoken123", (pathname, init) => {
    if (pathname === "/api/me") return Response.json(me);
    if (pathname === "/api/invites/invtoken123") {
      return Response.json({
        token: "invtoken123",
        activityId: "act-1",
        classroomName: "Ethics",
        topic,
        status: "active",
        finishedAt: null,
      });
    }
    if (pathname === "/api/invites/invtoken123/join" && init?.method === "POST") {
      return Response.json({ kind: "teacher", activityId: "act-1", classroomId: "cls-own" });
    }
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });

  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Start the dialogue" }));

  expect(await screen.findByRole("heading", { name: "This is your own classroom" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Go to your classroom" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/classrooms/cls-own"));
  expect(window.localStorage.getItem("socrates_activity")).toBeNull();
  expect(router.state.location.pathname).not.toBe("/dialogue");
});

test("the classroom invite page shows the teacher notice for a combined invitation", async () => {
  const { router } = mount("/join/i/0123456789abcdef0123456789abcdef", (pathname, init) => {
    if (pathname === "/api/me") return Response.json(me);
    if (pathname === "/api/classroom-invites/0123456789abcdef0123456789abcdef") {
      return Response.json({
        classroomId: "cls-own",
        classroomName: "Ethics",
        activityId: "act-1",
        scope: "classroom_activity",
        expiresAt: "2026-12-31T00:00:00.000Z",
        finishedAt: null,
        topic,
      });
    }
    if (pathname === "/api/classroom-invites/0123456789abcdef0123456789abcdef/join" && init?.method === "POST") {
      return Response.json({
        classroomId: "cls-own",
        activityId: "act-1",
        participantId: null,
        displayName: null,
        kind: "teacher",
      });
    }
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });

  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Join classroom and activity" }));

  expect(await screen.findByRole("heading", { name: "This is your own classroom" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Go to your classroom" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/classrooms/cls-own"));
});

test("#569: a signed-in student with several live activities joins the classroom without picking one", async () => {
  const topicB = { ...topic, id: "topic-2", title: "Second topic", statement: "Another statement" };
  const user = { ...me, id: "u_student", name: "Student" };
  let joinBody: unknown;
  const { router } = mount("/join/abcdef", (pathname, init) => {
    if (pathname === "/api/me") return Response.json(user);
    if (pathname === "/api/join/abcdef") {
      return Response.json({
        scope: "classroom",
        code: "abcdef",
        classroomName: "Ethics",
        activities: [
          { activityId: "act-1", topic },
          { activityId: "act-2", topic: topicB },
        ],
      });
    }
    if (pathname === "/api/join" && init?.method === "POST") {
      joinBody = JSON.parse(typeof init.body === "string" ? init.body : "{}");
      return Response.json({ kind: "classroom_only", user, classroomId: "cls-own", activityId: null });
    }
    if (pathname === "/api/classrooms") return Response.json([]);
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });
  expect(await screen.findByText(/several live activities/i)).toBeTruthy();
  expect(screen.queryByLabelText("Choose an activity to join")).toBeNull();
  const join = await screen.findByRole("button", { name: "Join classroom" });
  fireEvent.click(await screen.findByRole("checkbox"));
  expect(join.hasAttribute("disabled")).toBe(false);
  fireEvent.click(join);
  await waitFor(() => expect(router.state.location.pathname).toBe("/classrooms/cls-own"));
  expect(joinBody).toEqual({ code: "abcdef", tosAccepted: true });
});
