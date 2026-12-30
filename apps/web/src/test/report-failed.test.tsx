import type { ReactNode } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { contractFetch, fetchInit, fetchPath } from "./helpers";
import { setLocale } from "@/i18n";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

const topic = {
  id: "topic-1",
  title: "Justice",
  statement: "Discuss justice",
  summary: "A dilemma",
  prompts: [],
  axes: [],
  classroomId: null,
};

const activity = {
  id: "activity-1",
  classroomId: "class-1",
  classroomName: "Class",
  participantId: "p_1",
  participantKind: "member",
  joinCode: null,
  joinUrl: null,
  mode: "live",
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

function failedReport(code: string) {
  return { status: "failed", error: { code } };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function mountReport(url: string, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [url] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return client;
}

test("the teacher failed screen names the timeout reason and offers regeneration", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false },
          "/api/activities/activity-1": activity,
          "/api/classrooms": [roomSummary("teacher")],
          "/api/activities/activity-1/report": failedReport("generation_timeout"),
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  setLocale("en");
  await mountReport("/report/activity-1");
  expect(await screen.findByText("Report generation timed out — the model did not respond in time.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Regenerate report" })).toBeTruthy();
  expect(
    screen.queryByText(
      "Report generation failed — the model's response could not be parsed, or something else went wrong.",
    ),
  ).toBeNull();
});

test("non-timeout failures show the generic reason", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false },
          "/api/activities/activity-1": activity,
          "/api/classrooms": [roomSummary("teacher")],
          "/api/activities/activity-1/report": failedReport("generation_failed"),
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  setLocale("en");
  await mountReport("/report/activity-1");
  expect(
    await screen.findByText(
      "Report generation failed — the model's response could not be parsed, or something else went wrong.",
    ),
  ).toBeTruthy();
  expect(screen.queryByText("Report generation timed out — the model did not respond in time.")).toBeNull();
});

test("corrupted reports show a specific corrupted reason and the next action", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false },
          "/api/activities/activity-1": activity,
          "/api/classrooms": [roomSummary("teacher")],
          "/api/activities/activity-1/report": failedReport("corrupted_report"),
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  setLocale("en");
  await mountReport("/report/activity-1");
  expect(await screen.findByText("The saved report data could not be read because it is corrupted.")).toBeTruthy();
  expect(screen.getByText("Retry to rebuild the report from the saved activity.")).toBeTruthy();
  expect(
    screen.queryByText(
      "Report generation failed — the model's response could not be parsed, or something else went wrong.",
    ),
  ).toBeNull();
});

test("regenerating reports one-click, switches straight to generating and never flashes back to failed", async () => {
  const user = userEvent.setup();
  let reportBody: unknown = failedReport("generation_failed");
  const retryPosts: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        if (path === "/api/activities/activity-1/report/retry") {
          retryPosts.push((await fetchInit(input, init)).method);
          reportBody = { status: "pending" };
          return new Response(JSON.stringify({ status: "started" }), {
            status: 202,
            headers: { "Content-Type": "application/json" },
          });
        }
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false },
          "/api/activities/activity-1": activity,
          "/api/classrooms": [roomSummary("teacher")],
        };
        if (path === "/api/activities/activity-1/report")
          return new Response(JSON.stringify(reportBody), {
            headers: { "Content-Type": "application/json" },
          });
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  setLocale("en");
  await mountReport("/report/activity-1");
  const button = await screen.findByRole("button", { name: "Regenerate report" });
  await user.click(button);
  await waitFor(() => expect(retryPosts).toEqual(["POST"]));
  await waitFor(() => expect(screen.queryByText(/Report generation failed/)).toBeNull());
  expect(await screen.findByText("Generating the report — check back in a moment…")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Regenerate report" })).toBeNull();
});

test("a rejected retry keeps the failed screen and surfaces the server message", async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        if (path === "/api/activities/activity-1/report/retry") {
          return new Response(
            JSON.stringify({ message: "Too many requests. Please slow down.", code: "rate_limited" }),
            {
              status: 429,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false },
          "/api/activities/activity-1": activity,
          "/api/classrooms": [roomSummary("teacher")],
          "/api/activities/activity-1/report": failedReport("generation_failed"),
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  setLocale("en");
  await mountReport("/report/activity-1");
  await user.click(await screen.findByRole("button", { name: "Regenerate report" }));
  expect(await screen.findByText("Too many requests. Please slow down.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Regenerate report" })).toBeTruthy();
});

test("students keep the notify-the-teacher copy with no retry control", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "student-1", name: "Student", isAdmin: false, emailVerified: true, isAnonymous: false },
          "/api/activities/activity-1": activity,
          "/api/classrooms": [roomSummary("student")],
          "/api/activities/activity-1/report": failedReport("generation_failed"),
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  setLocale("en");
  await mountReport("/report/activity-1");
  expect(await screen.findByText("Report generation failed — ask your teacher to run it again.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Regenerate report" })).toBeNull();
});

test("students reopening a failed report see the teacher's new result and keep it cached", async () => {
  let report: unknown = failedReport("generation_failed");
  let reads = 0;
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL) => {
      const path = fetchPath(input);
      if (path === "/api/me")
        return Response.json({
          id: "student-1",
          name: "Student",
          isAdmin: false,
          emailVerified: true,
          isAnonymous: false,
        });
      if (path === "/api/activities/activity-1") return Response.json(activity);
      if (path === "/api/classrooms") return Response.json([roomSummary("student")]);
      if (path === "/api/activities/activity-1/report") {
        reads++;
        return Response.json(report);
      }
      throw new Error(`Unexpected request: ${path}`);
    }),
  );
  setLocale("en");
  const url = "/report/activity-1";
  const client = await mountReport(url);
  expect(await screen.findByText(/ask your teacher/)).toBeTruthy();
  expect(reads).toBe(1);
  cleanup();

  report = {
    status: "ready",
    report: {
      role: "student",
      topicTitle: topic.title,
      participantName: "Student",
      pseudonym: "Student",
      analysis: null,
      indicators: null,
      engagement: { visibility: "hidden" },
      violations: [],
      positions: [],
    },
  };
  await mountReport(url, client);
  expect(await screen.findByText(topic.title)).toBeTruthy();
  expect(reads).toBe(2);
  cleanup();

  await mountReport(url, client);
  expect(await screen.findByText(topic.title)).toBeTruthy();
  expect(reads).toBe(2);
  client.clear();
});
