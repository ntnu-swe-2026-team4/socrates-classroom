import type { ReactNode } from "react";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { reportOptions } from "@/api/queries";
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

test("the report page shows pending and generating progress then clears it on failure", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false },
          "/api/activities/activity-1": activity,
          "/api/classrooms": [roomSummary("teacher")],
          "/api/activities/activity-1/report": { status: "pending" },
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
    history: createMemoryHistory({ initialEntries: ["/report/activity-1"] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  const queued = await screen.findByRole("progressbar", { name: "Preparing report generation…" });
  expect(queued.getAttribute("aria-valuenow")).toBeNull();
  expect(screen.getByText("Generating the report — check back in a moment…")).toBeTruthy();

  act(() => {
    client.setQueryData(reportOptions("activity-1", "en").queryKey, {
      status: "generating",
      startedAt: "2026-01-01T01:00:00.000Z",
      progress: 37,
    });
  });
  await waitFor(() => expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("37"));
  expect(screen.getByRole("progressbar", { name: "37% generated" })).toBeTruthy();
  expect(screen.getAllByText("37% generated")).toHaveLength(1);

  act(() => {
    client.setQueryData(reportOptions("activity-1", "en").queryKey, {
      status: "generating",
      startedAt: "2026-01-01T01:00:00.000Z",
      progress: 74,
    });
  });
  await waitFor(() => expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("74"));
  expect(screen.getByRole("progressbar", { name: "74% generated" })).toBeTruthy();

  act(() => {
    client.setQueryData(reportOptions("activity-1", "en").queryKey, {
      status: "failed",
      error: { code: "generation_failed" },
    });
  });
  expect(
    await screen.findByText(
      "Report generation failed — the model's response could not be parsed, or something else went wrong.",
    ),
  ).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});
