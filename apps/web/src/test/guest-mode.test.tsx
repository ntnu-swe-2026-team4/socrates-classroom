import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi, type Mock } from "vitest";
import { GuestSoloStartInputSchema } from "@socrates/contract";
import { setLocale } from "@/i18n";
import { routeTree } from "@/routeTree.gen";
import { fetchMockOf, fetchUrl, must } from "./helpers";

type AgentOptions = {
  agent: string;
  name: string;
  enabled?: boolean;
  onOpen?: (event: { target: unknown }) => void;
  onMessage?: (event: { data: string }) => void;
};

const socket = vi.hoisted(
  (): {
    send: Mock;
    addEventListener: Mock;
    removeEventListener: Mock;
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
  title: "Is AI art?",
  statement: "Can AI-generated imagery count as art?",
  summary: "AI and authorship",
  prompts: [],
  axes: [],
  classroomId: "cls-1",
};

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
  const fetchMock = vi.fn(fetchMockOf(async (url, init) => handler(url.pathname, init)));
  vi.stubGlobal("fetch", fetchMock);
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
  return { fetchMock, router };
}

beforeEach(() => {
  localStorage.clear();
  setLocale("en");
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

test("landing hero offers side-by-side sign-in and no-sign-up trial buttons", async () => {
  mount("/", (pathname) => {
    if (pathname === "/api/me") return Response.json(null);
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });

  const tryLinks = await screen.findAllByRole("link", { name: /Try now — no sign-up/i });
  const tryLink = tryLinks.find((link) => link.closest("[data-hero-cta]"));
  expect(tryLink?.getAttribute("href")).toBe("/try");
  const hero = tryLink?.closest("[data-hero-cta]");
  expect(hero).toBeTruthy();
  const loginLink = hero?.querySelector('a[data-landing="login"]');
  expect(loginLink?.getAttribute("href")).toBe("/login");
  expect(loginLink?.querySelector(".anim-breathe-gold")).toBeTruthy();
  expect(screen.queryByRole("link", { name: /Sign in with Google/i })).toBeNull();
});

test("landing language menu shows only the current language until opened", async () => {
  mount("/", (pathname) =>
    pathname === "/api/me"
      ? Response.json(null)
      : Response.json({ message: "Not found", code: "not_found" }, { status: 404 }),
  );
  const trigger = await screen.findByRole("button", { name: /Language: English/ });
  const option = () => screen.queryByRole("button", { name: "Español · ES" });
  expect(option()).toBeNull();

  fireEvent.click(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("button", { name: "English · EN" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(option()).toBeNull();

  fireEvent.click(trigger);
  fireEvent.pointerDown(document.body);
  expect(option()).toBeNull();

  fireEvent.pointerEnter(trigger, { pointerType: "mouse" });
  fireEvent.click(await screen.findByRole("button", { name: "Español · ES" }));
  expect(await screen.findByRole("button", { name: /Idioma: Español/ })).toBe(trigger);
  expect(option()).toBeNull();
});

test("/try starts a guest solo session with zero sign-up, shows guest trial banner, and supports starting a fresh chat", async () => {
  let count = 0;
  const { fetchMock } = mount("/try", (pathname, init) => {
    if (pathname === "/api/me") return Response.json(null);
    if (pathname === "/api/solo/guest" && init?.method === "POST") {
      count += 1;
      const body = init.body ? GuestSoloStartInputSchema.parse(JSON.parse(String(init.body))) : {};
      const threadId = body.fresh ? `solo_fresh_${count}` : "solo_initial";
      return Response.json({ guestId: "g_abc", threadId, expiresAt: "2026-12-09T00:00:00.000Z" });
    }
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });

  await waitFor(() => expect(socket.options).toMatchObject({ agent: "solo-chat", name: "guest:g_abc:solo_initial" }));
  expect(screen.getByRole("status").textContent).toContain("Guest trial");
  expect(screen.getByRole("link", { name: /Sign in to save/i }).getAttribute("href")).toBe("/login");

  const restartButton = screen.getByRole("button", { name: "New chat" });
  fireEvent.click(restartButton);

  await waitFor(() => expect(socket.options).toMatchObject({ agent: "solo-chat", name: "guest:g_abc:solo_fresh_2" }));
  const guestCalls = fetchMock.mock.calls.filter(([input]) => fetchUrl(input) === "/api/solo/guest");
  expect(guestCalls.length).toBeGreaterThanOrEqual(2);
});

test("/try redirects signed-in users straight to /chat", async () => {
  const { router } = mount("/try", (pathname) => {
    if (pathname === "/api/me") {
      return Response.json({ id: "u_1", name: "Member", isAdmin: false, emailVerified: true });
    }
    if (pathname === "/api/solo/threads") return Response.json([]);
    if (pathname === "/api/notifications") return Response.json({ items: [], unread: 0 });
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });

  await waitFor(() => expect(router.state.location.pathname).toBe("/chat"));
});

test("/dialogue shows the guest mode banner for classroom guests and hides it for formal members", async () => {
  const guestMount = mount("/dialogue?activityId=act-1", (pathname) => {
    if (pathname === "/api/me") return Response.json(null);
    if (pathname === "/api/activities/act-1") {
      return Response.json({
        id: "act-1",
        classroomId: "cls-1",
        classroomName: "Ethics",
        participantId: "p_guest",
        participantKind: "guest",
        mode: "live",
        topic,
        status: "active",
        finishedAt: null,
      });
    }
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });
  expect(guestMount).toBeDefined();

  expect(await screen.findByText("Participating as a guest — no account required.")).toBeTruthy();
  cleanup();

  mount("/dialogue?activityId=act-1", (pathname) => {
    if (pathname === "/api/me") {
      return Response.json({ id: "u_1", name: "Member", isAdmin: false, emailVerified: true });
    }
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
  });

  await waitFor(() => expect(socket.options).toMatchObject({ agent: "chat", name: "act-1:p_member" }));
  expect(screen.queryByText("Participating as a guest — no account required.")).toBeNull();
});

test("teacher live board and teacher report mark guest participants distinctly from formal members", async () => {
  const asOf = "2026-12-08T01:00:00.000Z";
  const teacher = { id: "t_1", name: "Teacher", isAdmin: false, emailVerified: true };

  mount("/t/live/act-1", (pathname) => {
    if (pathname === "/api/me") return Response.json(teacher);
    if (pathname === "/api/notifications") return Response.json({ items: [], unread: 0 });
    if (pathname === "/api/classrooms") {
      return Response.json([
        {
          id: "cls-1",
          name: "Ethics",
          role: "teacher",
          teacherName: "Teacher",
          memberCount: 2,
          code: "abcdef",
          url: "http://localhost/join/abcdef",
          currentActivities: [],
          createdAt: asOf,
        },
      ]);
    }
    if (pathname === "/api/activities/act-1") {
      return Response.json({
        id: "act-1",
        classroomId: "cls-1",
        classroomName: "Ethics",
        participantId: null,
        participantKind: null,
        mode: "live",
        topic,
        status: "active",
        finishedAt: null,
      });
    }
    if (pathname === "/api/activities/act-1/live") {
      return Response.json({
        activityId: "act-1",
        status: "active",
        finishedAt: null,
        asOf,
        systemHealth: { kind: "healthy" },
        byokQuota: { kind: "unused" },
        students: [
          {
            id: "p_g",
            name: "Guest Pat",
            kind: "guest",
            status: "active",
            rounds: 2,
            lastActiveAt: asOf,
            concludedAt: null,
            conclusionProposed: false,
            flags: [],
            tone: null,
            mode: null,
          },
          {
            id: "p_m",
            name: "Member Sam",
            kind: "member",
            status: "active",
            rounds: 2,
            lastActiveAt: asOf,
            concludedAt: null,
            conclusionProposed: false,
            flags: [],
            tone: null,
            mode: null,
          },
        ],
      });
    }
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });

  const table = await screen.findByRole("table", { name: "Live student roster" });
  const rows = within(table).getAllByRole("row");
  const guestRow = must(
    rows.find((row) => row.textContent?.includes("Guest Pat")),
    "guest row",
  );
  const memberRow = must(
    rows.find((row) => row.textContent?.includes("Member Sam")),
    "member row",
  );
  expect(guestRow.textContent).toContain("Guest");
  expect(within(memberRow).queryByText("Guest")).toBeNull();
  cleanup();

  mount("/report/act-1", (pathname) => {
    if (pathname === "/api/me") return Response.json(teacher);
    if (pathname === "/api/notifications") return Response.json({ items: [], unread: 0 });
    if (pathname === "/api/activities/act-1/report") {
      return Response.json({
        status: "ready",
        missing: [],
        report: {
          role: "teacher",
          topicTitle: topic.title,
          classReport: {
            overview: ["Summary"],
            students: [],
            unstated: [],
            axes: [
              {
                name: "Authorship",
                low: "Human only",
                high: "Tool agnostic",
                why: "Contrast",
                positions: [
                  { id: "S1", turns: [1], view: "Human intent", end: "low", at: 20 },
                  { id: "S2", turns: [1], view: "Output matters", end: "high", at: 80 },
                ],
              },
            ],
          },
          engagementVisibility: { classReport: false, student: false },
          students: [
            {
              participantId: "p_g",
              participantName: "Guest Pat",
              participantKind: "guest",
              pseudonym: "S1",
              analysis: null,
              indicators: null,
              engagement: { visibility: "hidden" },
              violations: [],
              positions: [],
            },
            {
              participantId: "p_m",
              participantName: "Member Sam",
              participantKind: "member",
              pseudonym: "S2",
              analysis: null,
              indicators: null,
              engagement: { visibility: "hidden" },
              violations: [],
              positions: [],
            },
          ],
        },
      });
    }
    return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
  });

  fireEvent.click(await screen.findByRole("tab", { name: "Individual" }));
  const guestButton = await screen.findByRole("button", { name: /Guest Pat/i });
  const memberButton = screen.getByRole("button", { name: /Member Sam/i });
  expect(guestButton.textContent).toContain("Guest");
  expect(memberButton.textContent).not.toContain("Guest");
});

test("/dialogue shows clear classroom feedback and hides the composer for muted and banned participants", async () => {
  const member = { id: "u_1", name: "Member", isAdmin: false, emailVerified: true };
  const topicFixture = {
    id: "topic-1",
    title: "Is AI art?",
    statement: "Can AI-generated imagery count as art?",
    prompts: [],
    axes: [],
    classroomId: "cls-1",
  };
  const mountRestricted = (restriction: { kind: "mute"; expiresAt: string } | { kind: "ban" }) => {
    mount("/dialogue?activityId=act-1", (pathname) => {
      if (pathname === "/api/me") return Response.json(member);
      if (pathname === "/api/notifications") return Response.json({ items: [], unread: 0 });
      if (pathname === "/api/activities/act-1") {
        return Response.json({
          id: "act-1",
          classroomId: "cls-1",
          classroomName: "Ethics",
          participantId: "p_member",
          participantKind: "member",
          mode: "live",
          topic: topicFixture,
          status: "active",
          finishedAt: null,
          restriction,
        });
      }
      return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
    });
  };
  mountRestricted({ kind: "mute", expiresAt: "2099-01-01T18:00:00.000Z" });
  expect((await screen.findAllByText(/Muted until/)).length).toBeGreaterThan(0);
  expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
  cleanup();
  mountRestricted({ kind: "ban" });
  expect((await screen.findAllByText("You are banned from participating in this classroom.")).length).toBeGreaterThan(
    0,
  );
  expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
});
