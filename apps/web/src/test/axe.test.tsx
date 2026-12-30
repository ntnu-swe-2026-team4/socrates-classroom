import type { ReactNode } from "react";
import { axe } from "jest-axe";
import { cleanup, render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vitest";
import { failingRules } from "../../e2e/utils/axe";
import { contractFetch, fetchPath } from "./helpers";
import { routeTree } from "@/routeTree.gen";
import { setLocale } from "@/i18n";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

vi.mock("agents/react", () => ({
  useAgent: () => ({
    send: () => {},
    readyState: 0,
    OPEN: 1,
    addEventListener: () => {},
    removeEventListener: () => {},
  }),
}));

const topic = {
  id: "topic-1",
  title: "Invitation topic",
  statement: "Discuss justice",
  summary: "A dilemma",
  prompts: [],
  axes: [],
  classroomId: "class-1",
};

const responses: Record<string, unknown> = {
  "/api/me": { id: "student-1", name: "Student", isAdmin: false, emailVerified: true, isAnonymous: false },
  "/api/me/classrooms": [
    {
      id: "class-1",
      name: "Class",
      role: "teacher",
      teacherName: "Teacher",
      memberCount: 3,
      code: "abcdef",
      url: "http://localhost/join/abcdef",
      currentActivities: [],
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ],
  "/api/me/preferences": { dialogueGuidance: "multiplist" },
  "/api/join/abcdef": {
    scope: "classroom",
    code: "abcdef",
    classroomName: "Class",
    activities: [{ activityId: "activity-1", topic }],
  },
  "/api/topics": [topic],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function failingRulesFor(url: string): Promise<string[]> {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        if (path.endsWith("socrates.glb")) return new Response(new Uint8Array());
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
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
  const results = await axe(document.body);
  cleanup();
  client.clear();
  return failingRules(results);
}

test("login page has no serious or critical axe violations", async () => {
  setLocale("en");
  expect(await failingRulesFor("/login")).toEqual([]);
});

test("register page has no serious or critical axe violations", async () => {
  setLocale("en");
  expect(await failingRulesFor("/login?mode=register")).toEqual([]);
});

test("join page has no serious or critical axe violations", async () => {
  setLocale("en");
  expect(await failingRulesFor("/join/abcdef")).toEqual([]);
});
