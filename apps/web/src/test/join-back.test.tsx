import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { meQueryOptions } from "@/api/me";
import { setLocale } from "@/i18n";
import { routeTree } from "@/routeTree.gen";
import { contractFetch } from "./helpers";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

const topic = {
  id: "topic-1",
  title: "Is justice a virtue?",
  statement: "Can injustice ever pay better?",
  summary: "Thrasymachus",
  prompts: [],
  axes: [],
  classroomId: null,
};

const member = { id: "u_1", name: "Member", isAdmin: false, emailVerified: true, isAnonymous: false };

const json = (body: unknown, status = 200) => Response.json(body, { status });

function mount(
  initialEntries: string[],
  responses: Record<string, Response>,
  client?: QueryClient,
  hang?: (pathname: string) => boolean,
) {
  const fetchMock = vi.fn(
    contractFetch(async (input: RequestInfo | URL) => {
      const { pathname } = input instanceof Request ? new URL(input.url) : new URL(String(input), "http://localhost");
      if (hang?.(pathname)) return new Promise<Response>(() => {});
      return responses[pathname] ?? json({ message: "Not found", code: "not_found" }, 404);
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  const queryClient = client ?? new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries }),
    context: { queryClient },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, fetchMock };
}

function signedInClient() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(meQueryOptions.queryKey, member);
  return queryClient;
}

beforeEach(() => {
  localStorage.clear();
  setLocale("en");
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function clickBackAfterSessionSettles() {
  const back = await screen.findByRole("button", { name: "Back" });
  await waitFor(() => expect(back.hasAttribute("disabled")).toBe(false));
  fireEvent.click(back);
}

test("an invalid join code shows the error title instead of the teaser, and Back falls back to the landing page", async () => {
  const { router } = mount(["/join/badcode"], {
    "/api/me": json(null),
    "/api/join/badcode": json({ message: "Not found", code: "not_found" }, 404),
  });

  expect(screen.queryByRole("heading", { level: 1, name: "You're about to begin" })).toBeNull();
  expect(await screen.findByRole("heading", { level: 1, name: "Unable to join" })).toBeTruthy();
  expect(screen.getByText("Invalid or expired join code")).toBeTruthy();

  await clickBackAfterSessionSettles();
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
});

test("an anonymous visitor who navigated within the app goes Back to where they came from", async () => {
  const { router } = mount(["/join/othercode", "/join/badcode"], {
    "/api/me": json(null),
    "/api/join/badcode": json({ message: "Not found", code: "not_found" }, 404),
    "/api/join/othercode": json({ message: "Not found", code: "not_found" }, 404),
  });

  await screen.findByRole("heading", { level: 1, name: "Unable to join" });
  await clickBackAfterSessionSettles();
  await waitFor(() => expect(router.state.location.pathname).toBe("/join/othercode"));
});

test("Back is disabled while the session lookup is pending so a signed-in user is not sent to the wrong destination", async () => {
  const { router } = mount(
    ["/join/badcode"],
    { "/api/join/badcode": json({ message: "Not found", code: "not_found" }, 404) },
    undefined,
    (pathname) => pathname === "/api/me",
  );

  const back = await screen.findByRole("button", { name: "Back" });
  expect(back.hasAttribute("disabled")).toBe(true);
  fireEvent.click(back);
  expect(router.state.location.pathname).toBe("/join/badcode");
});

test("a signed-in user with an invalid join code goes Back to /classrooms where the code input lives", async () => {
  const { router } = mount(["/join/badcode"], { "/api/classrooms": json([]) }, signedInClient());

  await screen.findByRole("heading", { level: 1, name: "Unable to join" });
  await clickBackAfterSessionSettles();
  await waitFor(() => expect(router.state.location.pathname).toBe("/classrooms"));
});

test("a valid join code keeps the classroom name as the page title", async () => {
  mount(["/join/abcdef"], {
    "/api/me": json(null),
    "/api/join/abcdef": json({
      scope: "classroom",
      code: "abcdef",
      classroomName: "Ethics 101",
      activities: [{ activityId: "act-1", topic }],
    }),
  });

  expect(await screen.findByRole("heading", { level: 1, name: "Ethics 101" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Unable to join" })).toBeNull();
});

test("an invalid activity invite link shows the error title and Back falls back to the landing page", async () => {
  const { router } = mount(["/join/a/deadtoken"], {
    "/api/me": json(null),
    "/api/invites/deadtoken": json({ message: "This invite is invalid", code: "invite_invalid" }, 404),
  });

  expect(await screen.findByRole("heading", { level: 1, name: "Unable to join" })).toBeTruthy();
  expect(screen.getByText("This activity invite link is invalid or no longer active.")).toBeTruthy();
  await clickBackAfterSessionSettles();
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
});

test("an ended activity invite keeps the classroom name as the title and still offers Back", async () => {
  const { router } = mount(["/join/a/endtoken"], {
    "/api/me": json(null),
    "/api/invites/endtoken": json({
      status: "finished",
      token: "endtoken",
      activityId: "act-1",
      classroomName: "Ethics 101",
      topic,
      finishedAt: "2026-01-01T00:00:00.000Z",
    }),
  });

  expect(await screen.findByRole("heading", { level: 1, name: "Ethics 101" })).toBeTruthy();
  expect(screen.getByText("This activity has ended")).toBeTruthy();
  await clickBackAfterSessionSettles();
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
});

test("a malformed classroom invitation token shows the error title and Back without hitting the API", async () => {
  const { router, fetchMock } = mount(["/join/i/nothex"], { "/api/me": json(null) });

  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("This activity invite link is invalid or no longer active.");
  expect(screen.getByRole("heading", { level: 1, name: "Unable to join" })).toBeTruthy();
  expect(
    fetchMock.mock.calls.every(
      ([input]) => !(input instanceof Request && input.url.includes("/api/classroom-invites/")),
    ),
  ).toBe(true);

  await clickBackAfterSessionSettles();
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
});

test("an unknown classroom invitation token shows the error title and Back falls back to the landing page", async () => {
  const token = "a".repeat(32);
  const { router } = mount([`/join/i/${token}`], {
    "/api/me": json(null),
    [`/api/classroom-invites/${token}`]: json({ message: "This invite is invalid", code: "invite_invalid" }, 404),
  });

  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("This activity invite link is invalid or no longer active.");
  expect(screen.getByRole("heading", { level: 1, name: "Unable to join" })).toBeTruthy();
  await clickBackAfterSessionSettles();
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
});

test("an ended classroom invitation now offers Back like the other join pages", async () => {
  const token = "b".repeat(32);
  const { router } = mount([`/join/i/${token}`], {
    "/api/me": json(null),
    [`/api/classroom-invites/${token}`]: json({
      classroomId: "room-1",
      classroomName: "Ethics 101",
      activityId: "act-1",
      scope: "activity_guest",
      expiresAt: null,
      finishedAt: "2026-01-01T00:00:00.000Z",
      topic,
    }),
  });

  expect(await screen.findByText("This activity has ended")).toBeTruthy();
  await clickBackAfterSessionSettles();
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
});
