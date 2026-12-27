import type { ReactNode } from "react";
import type { ActivityInfo, ActivityRestriction } from "@socrates/contract";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { focusManager, QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { activityMuteOptions } from "@/api/queries";
import { setLocale, translate } from "@/i18n";
import { routeTree } from "@/routeTree.gen";
import { clientFrames, entryFixture, fetchMockOf, helloFrame, must, viewFrame } from "./helpers";

type Channel = {
  enabled?: boolean;
  onOpen: (event: { target: unknown }) => void;
  onMessage: (event: { data: string }) => void;
};

const sockets = vi.hoisted(() => {
  const socket = (options: Channel | null = null, sent: string[] = []) => ({
    options,
    sent,
    OPEN: 1,
    readyState: 1,
    addEventListener() {},
    removeEventListener() {},
    send(frame: string) {
      this.sent.push(frame);
    },
  });
  return { root: socket(), side: socket() };
});

vi.mock("agents/react", () => ({
  useAgent(options: Channel) {
    const socket = options.enabled === undefined ? sockets.root : sockets.side;
    socket.options = options;
    return socket;
  },
}));
vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/SocratesCompanion", () => ({ SocratesWindow: () => null }));

const query = activityMuteOptions("activity-1", "user-1");
let client: QueryClient;
let status: ActivityRestriction;
let noParticipant = false;

beforeEach(() => {
  localStorage.clear();
  setLocale("en");
  for (const socket of Object.values(sockets)) {
    socket.sent.length = 0;
    socket.options = null;
  }
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  status = { expiresAt: null };
  noParticipant = false;
  vi.stubGlobal("scrollTo", vi.fn());
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "fetch",
    fetchMockOf(async ({ pathname }) => {
      if (pathname === "/api/me") {
        return Response.json({ id: "user-1", name: "Student", isAdmin: false, emailVerified: true });
      }
      if (pathname === "/api/activities/activity-1/self-mute") return Response.json(status);
      if (pathname === "/api/activities/activity-1") {
        if (noParticipant)
          return Response.json({ code: "classroom_banned", message: "Classroom ban" }, { status: 403 });
        return Response.json({
          id: "activity-1",
          classroomId: "room-1",
          classroomName: "Class",
          participantId: "student-1",
          participantKind: "member",
          mode: "live",
          status: "active",
          topic: {
            id: "topic-1",
            classroomId: "room-1",
            title: "Ethics",
            statement: "Discuss justice",
            prompts: [],
            axes: [],
            translationStatus: "ready",
          },
          finishedAt: null,
        } satisfies ActivityInfo);
      }
      throw new Error(`Unexpected request ${pathname}`);
    }),
  );
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function mount(conclusion: "open" | "proposed" = "open") {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/dialogue?activityId=activity-1"] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(client.getQueryData(query.queryKey)).toEqual(status));
  if (noParticipant) return;
  await waitFor(() => expect(sockets.root.options).toBeTruthy());
  const root = must(sockets.root.options, "student chat");
  act(() => {
    root.onOpen({ target: sockets.root });
    root.onMessage({ data: JSON.stringify({ ...helloFrame(), conclusion }) });
    const history = viewFrame([entryFixture({ id: 1, kind: "pi.user", text: "An earlier answer" })]);
    root.onMessage({ data: JSON.stringify(history) });
  });
  await screen.findByText("An earlier answer");
}

const input = () => screen.queryByRole("textbox", { name: "or type…" });

test("#572 shows saved history but hides new inputs during a ban and restores them when lifted", async () => {
  status = { banned: true, expiresAt: null };
  await mount();
  expect(input()).toBeNull();
  expect(screen.getAllByRole("status").map((item) => item.textContent)).toContain(translate("en", "classroom_banned"));
  status = { expiresAt: null };
  await act(() => client.invalidateQueries({ queryKey: query.queryKey }));
  await waitFor(() => expect(input()).toBeTruthy());
  expect(screen.getByText("An earlier answer")).toBeTruthy();
});

test("#572 explains a blocked activity without attempting to enter a new conversation", async () => {
  noParticipant = true;
  status = { banned: true, expiresAt: null };
  await mount();
  expect(await screen.findByText(translate("en", "classroom_banned"))).toBeTruthy();
  expect(input()).toBeNull();
  expect(sockets.root.options).toBeNull();
});

test.each(["submit", "btw", "conclude"] as const)(
  "#572 refreshes the current account after a %s rejection",
  async (method) => {
    await mount(method === "conclude" ? "proposed" : "open");
    const socket = method === "btw" ? sockets.side : sockets.root;
    const box = must(input(), "student input");
    if (method === "submit") {
      fireEvent.change(box, { target: { value: "One more thought" } });
      fireEvent.keyDown(box, { key: "Enter" });
    } else if (method === "conclude") {
      fireEvent.click(screen.getByRole("button", { name: "End discussion" }));
    } else {
      fireEvent.click(screen.getByRole("button", { name: "By the way" }));
      const side = must(socket.options, "side chat");
      act(() => side.onOpen({ target: socket }));
    }
    const { id } = must(
      clientFrames(socket.sent).find((request) => request.method === method),
      "student request",
    );
    status = { banned: true, expiresAt: null };
    const frame = { type: "response", id, ok: false, error: { code: "ClassroomBanned", message: "classroom_banned" } };
    await act(async () => socket.options?.onMessage({ data: JSON.stringify(frame) }));
    await waitFor(() => expect(input()).toBeNull());
    expect(client.getQueryData(query.queryKey)).toEqual(status);
    expect(screen.getAllByRole("status").map((item) => item.textContent)).toContain(
      translate("en", "classroom_banned"),
    );
    expect(screen.queryByText(translate("en", "dlg_error"))).toBeNull();
    expect(screen.getByText("An earlier answer")).toBeTruthy();
  },
);

test("#572 preserves the expiry notice for a temporary mute", async () => {
  status = { expiresAt: new Date(Date.now() + 60_000).toISOString() };
  await mount();
  expect(input()).toBeNull();
  expect(screen.getAllByRole("status").some((item) => item.textContent?.startsWith("Muted until "))).toBe(true);
});

test("#572 skips idle ban polling and checks for a lift on returning to the page", async () => {
  vi.useFakeTimers();
  client.mount();
  client.setQueryData(query.queryKey, { banned: true, expiresAt: null });
  const observer = new QueryObserver(client, { ...query, refetchOnMount: false });
  const dispose = observer.subscribe(() => {});
  try {
    await vi.advanceTimersByTimeAsync(60_000);
    expect(observer.getCurrentResult().data).toEqual({ banned: true, expiresAt: null });
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(observer.getCurrentResult().data).toEqual({ expiresAt: null });
    status = { banned: true, expiresAt: null };
    await vi.advanceTimersByTimeAsync(10_000);
    expect(observer.getCurrentResult().data).toEqual({ expiresAt: null });
  } finally {
    dispose();
    client.unmount();
    focusManager.setFocused(undefined);
  }
});

test("#572 keeps checking short mutes at their expiry", async () => {
  vi.useFakeTimers();
  const expiresAt = new Date(Date.now() + 2_000).toISOString();
  client.setQueryData(query.queryKey, { expiresAt });
  const observer = new QueryObserver(client, { ...query, refetchOnMount: false });
  const dispose = observer.subscribe(() => {});
  try {
    await vi.advanceTimersByTimeAsync(1_999);
    expect(observer.getCurrentResult().data).toEqual({ expiresAt });
    await vi.advanceTimersByTimeAsync(1);
    expect(observer.getCurrentResult().data).toEqual({ expiresAt: null });
  } finally {
    dispose();
  }
});
