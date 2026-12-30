import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vitest";
import { backgroundTasksScopeOptions, classroomsScopeOptions } from "@/api/queries";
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
  joinCode: null,
  joinUrl: null,
  idleTimeoutMinutes: 5,
  topic,
  status: "active",
  finishedAt: null,
};

const activeBoard = {
  activityId: "activity-1",
  idleTimeoutMinutes: 5,
  asOf: "2026-01-01T01:00:00.000Z",
  joinCode: null,
  joinUrl: null,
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
  code: null,
  url: null,
  currentActivities: [],
  createdAt: "2026-01-01T00:00:00.000Z",
};

async function mountLive(
  activity: unknown,
  board: unknown,
  respond: (url: URL, init: RequestInit) => Promise<Response | undefined> | Response | undefined,
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        if (url.pathname === "/api/me")
          return Response.json({
            id: "teacher-1",
            name: "Teacher",
            isAdmin: false,
            emailVerified: true,
            isAnonymous: false,
          });
        if (url.pathname === "/api/activities/activity-1") return Response.json(activity);
        if (url.pathname === "/api/classrooms") return Response.json([roomSummary]);
        if (url.pathname === "/api/activities/activity-1/live") return Response.json(board);
        if (url.pathname === "/api/activities/activity-1/report") return Response.json({ status: "pending" });
        const response = await respond(url, init);
        if (response) return response;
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

test("#929: the live panel finish action is danger styled and confirms before ending", async () => {
  let finishCalls = 0;
  let releaseFinish: (() => void) | undefined;
  const finishGate = new Promise<void>((resolve) => {
    releaseFinish = resolve;
  });
  const { router, queryClient } = await mountLive(activeActivity, activeBoard, async (url, init) => {
    if (url.pathname === "/api/activities/activity-1/finish" && init.method === "POST") {
      finishCalls += 1;
      await finishGate;
      return Response.json({ status: "started" }, { status: 202 });
    }
    return undefined;
  });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const finishButton = await screen.findByRole("button", { name: "Finish & view report" });
  expect(finishButton.className).toContain("bg-flag");

  fireEvent.click(finishButton);
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByText("End this activity?")).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(finishCalls).toBe(0);
  expect(router.state.location.pathname).toBe("/t/live/activity-1");

  fireEvent.click(finishButton);
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Finish & view report" }));
  await waitFor(() => expect(finishCalls).toBe(1));
  expect(screen.getByRole("button", { name: "Finish & view report" }).hasAttribute("disabled")).toBe(true);
  releaseFinish?.();
  await waitFor(() => expect(router.state.location.pathname).toBe("/report/activity-1"));
  await waitFor(() => {
    expect(invalidate).toHaveBeenCalledWith({ queryKey: classroomsScopeOptions.queryKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: backgroundTasksScopeOptions.queryKey });
  });
});

test("#929: a failed live panel finish surfaces a localized alert", async () => {
  const { router } = await mountLive(activeActivity, activeBoard, (url, init) => {
    if (url.pathname === "/api/activities/activity-1/finish" && init.method === "POST") {
      return Response.json({ code: "internal_error", message: "finish failed" }, { status: 500 });
    }
    return undefined;
  });
  fireEvent.click(await screen.findByRole("button", { name: "Finish & view report" }));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Finish & view report" }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("Something went wrong");
  expect(router.state.location.pathname).toBe("/t/live/activity-1");
});

test("#929: a finished live panel keeps the normal view report link", async () => {
  await mountLive(finishedActivity, finishedBoard, () => undefined);
  const link = await screen.findByRole("link", { name: "View report" });
  expect(link.getAttribute("href")).toBe("/report/activity-1");
  expect(screen.queryByRole("button", { name: "Finish & view report" })).toBeNull();
});
