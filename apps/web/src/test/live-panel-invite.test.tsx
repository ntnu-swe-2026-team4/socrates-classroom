import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { fetchMockOf } from "./helpers";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

const topic = {
  id: "topic-1",
  title: "Justice",
  statement: "Discuss justice",
  summary: "A dilemma",
  prompts: [],
  axes: [],
  classroomId: "class-1",
  translationStatus: "ready",
};

const activeActivity = {
  id: "activity-1",
  classroomId: "class-1",
  classroomName: "Class",
  participantId: null,
  participantKind: null,
  mode: "live",
  topic,
  status: "active",
  finishedAt: null,
};

const activeBoard = {
  activityId: "activity-1",
  asOf: "2026-01-01T01:00:00.000Z",
  systemHealth: { kind: "healthy" },
  byokQuota: { kind: "unused" },
  students: [],
  status: "active",
  finishedAt: null,
};

const finishedActivity = {
  ...activeActivity,
  status: "finished",
  finishedAt: "2026-01-01T01:00:00.000Z",
};

const finishedBoard = {
  ...activeBoard,
  status: "finished",
  finishedAt: "2026-01-01T01:00:00.000Z",
};

const roomSummary = {
  id: "class-1",
  name: "Class",
  role: "teacher",
  teacherName: "Teacher",
  memberCount: 3,
  code: "abc234",
  url: "/join/abc234",
  currentActivities: [],
  createdAt: "2026-01-01T00:00:00.000Z",
};

async function mountLive(activity: unknown, board: unknown, room: unknown = roomSummary) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        if (url.pathname === "/api/me")
          return Response.json({ id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true });
        if (url.pathname === "/api/activities/activity-1") return Response.json(activity);
        if (url.pathname === "/api/classrooms") return Response.json([room]);
        if (url.pathname === "/api/activities/activity-1/live") return Response.json(board);
        if (url.pathname === "/api/activities/activity-1/report") return Response.json({ status: "pending" });
        throw new Error(`Unexpected request: ${init.method} ${url.pathname}`);
      }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/t/live/activity-1"] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient: client };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("#1003: the live panel opens an invite dialog with the classroom code and join link", async () => {
  const writeText = vi.fn(async () => {});
  const share = vi.fn(async () => {});
  vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { writeText }, share }));
  await mountLive(activeActivity, activeBoard);
  const open = await screen.findByRole("button", { name: "Invite students" });
  expect(screen.queryByRole("dialog")).toBeNull();

  fireEvent.click(open);
  const dialog = await screen.findByRole("dialog", { name: "Invite students" });
  expect(within(dialog).getByText("abc234")).toBeTruthy();
  expect(within(dialog).getByText("Justice")).toBeTruthy();
  const link = `${window.location.origin}/join/abc234`;

  fireEvent.click(within(dialog).getByRole("button", { name: "Share join link" }));
  await waitFor(() => expect(share).toHaveBeenCalledWith({ title: "Justice", url: link }));

  fireEvent.click(within(dialog).getByRole("button", { name: "Copy link" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(link));
  await waitFor(() => expect(within(dialog).getByRole("status").textContent).toBe("Copied"));

  fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("#1003: without system sharing the dialog offers copying only", async () => {
  await mountLive(activeActivity, activeBoard);
  fireEvent.click(await screen.findByRole("button", { name: "Invite students" }));
  const dialog = await screen.findByRole("dialog", { name: "Invite students" });
  expect(within(dialog).queryByRole("button", { name: "Share join link" })).toBeNull();
  expect(within(dialog).getByRole("button", { name: "Copy link" })).toBeTruthy();
});

test.each([
  ["a finished activity", finishedActivity, finishedBoard, roomSummary],
  ["a room without a join code", activeActivity, activeBoard, { ...roomSummary, code: null, url: null }],
])("#1003: %s has no invite button", async (_label, activity, board, room) => {
  await mountLive(activity, board, room);
  await screen.findByRole("link", { name: "Back to classroom" });
  expect(screen.queryByRole("button", { name: "Invite students" })).toBeNull();
});

test("#1003: opening the dialog fetches the join code again", async () => {
  const room = { ...roomSummary };
  await mountLive(activeActivity, activeBoard, room);
  const open = await screen.findByRole("button", { name: "Invite students" });
  Object.assign(room, { code: "new234", url: "/join/new234" });

  fireEvent.click(open);
  const dialog = await screen.findByRole("dialog", { name: "Invite students" });
  await waitFor(() => expect(within(dialog).getByText("new234")).toBeTruthy());
});
