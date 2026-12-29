import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { fetchMockOf } from "./helpers";
import { setLocale } from "@/i18n";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

const topic = {
  id: "topic-1",
  title: "Justice",
  statement: "Discuss justice",
  summary: "A dilemma",
  prompts: [],
  axes: [],
  classroomId: "class-1",
};

const activity = {
  id: "activity-1",
  classroomId: "class-1",
  classroomName: "Class",
  participantId: null,
  participantKind: null,
  mode: "live",
  topic,
  status: "active",
  finishedAt: null,
  idleThresholdMinutes: 5,
};

const board = {
  activityId: "activity-1",
  asOf: "2026-01-01T01:00:00.000Z",
  idleThresholdMinutes: 5,
  status: "active",
  finishedAt: null,
  systemHealth: { kind: "healthy" },
  byokQuota: { kind: "unused" },
  students: [],
};

const room = {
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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("the live board shows the activity idle threshold and saves an adjustment", async () => {
  const puts: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const path = url.pathname;
        if (path === "/api/me")
          return Response.json({ id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true });
        if (path === "/api/activities/activity-1") return Response.json(activity);
        if (path === "/api/classrooms") return Response.json([room]);
        if (path === "/api/activities/activity-1/live") return Response.json(board);
        if (path === "/api/activities/activity-1/idle-threshold" && init.method === "PUT") {
          const body: unknown = JSON.parse(typeof init.body === "string" ? init.body : "{}");
          puts.push(body);
          return Response.json({ idleThresholdMinutes: 8 });
        }
        throw new Error(`Unexpected request: ${init.method} ${path}`);
      }),
    ),
  );
  setLocale("en");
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
  const input = await screen.findByRole("spinbutton", { name: "Idle threshold (minutes)" });
  expect(input).toHaveProperty("value", "5");
  expect(screen.getByText("Sent a message in the last 5 minutes.")).toBeTruthy();
  fireEvent.change(input, { target: { value: "8" } });
  fireEvent.click(screen.getByRole("button", { name: "Save threshold" }));
  await waitFor(() => expect(puts).toEqual([{ idleThresholdMinutes: 8 }]));
  expect(await screen.findByText("Sent a message in the last 8 minutes.")).toBeTruthy();
  expect(screen.getByText("Idle threshold updated.")).toBeTruthy();
});

test("the live threshold control rejects out-of-range values before saving", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url) => {
        const path = url.pathname;
        if (path === "/api/me")
          return Response.json({ id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true });
        if (path === "/api/activities/activity-1") return Response.json(activity);
        if (path === "/api/classrooms") return Response.json([room]);
        if (path === "/api/activities/activity-1/live") return Response.json(board);
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  setLocale("en");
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
  const input = await screen.findByRole("spinbutton", { name: "Idle threshold (minutes)" });
  fireEvent.change(input, { target: { value: "0" } });
  expect(screen.getByRole("button", { name: "Save threshold" })).toHaveProperty("disabled", true);
  expect((await screen.findByRole("alert")).textContent).toContain("Enter a whole number from 1 to 120.");
});
