import type { ReactNode } from "react";
import type { ActivityLive } from "@socrates/contract";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { contractFetch, fetchPath } from "./helpers";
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
  translationStatus: "ready",
};

const activity = {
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
  status: "finished",
  finishedAt: "2026-01-01T01:00:00.000Z",
};

const liveBoard = {
  activityId: "activity-1",
  idleTimeoutMinutes: 5,
  asOf: "2026-01-01T01:00:00.000Z",
  joinCode: null,
  joinUrl: null,
  systemHealth: { kind: "healthy" },
  byokQuota: { kind: "unused" },
  students: [],
  status: "finished",
  finishedAt: "2026-01-01T01:00:00.000Z",
} satisfies ActivityLive;

function roomSummary(role: "teacher" | "student") {
  return {
    id: "class-1",
    name: "Class",
    role,
    teacherName: "Teacher",
    memberCount: 3,
    code: null,
    url: null,
    currentActivities: [],
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("the teacher live panel renders the generation progress card while generating (#435)", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false },
          "/api/activities/activity-1": activity,
          "/api/classrooms": [roomSummary("teacher")],
          "/api/activities/activity-1/live": liveBoard,
          "/api/activities/activity-1/report": {
            status: "generating",
            startedAt: "2026-01-01T01:00:00.000Z",
            progress: 42,
          },
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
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
  expect(await screen.findByRole("heading", { name: "Live student roster" })).toBeTruthy();
  expect(await screen.findByText("Generating the report — check back in a moment…")).toBeTruthy();
  const bar = screen.getByRole("progressbar");
  expect(bar).toBeTruthy();
  expect(bar.getAttribute("aria-valuenow")).toBe("42");
  expect(bar.getAttribute("aria-label")).toBe("42% generated");
  expect(screen.getByText("42% generated")).toBeTruthy();
});
