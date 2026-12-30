import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { BackgroundTask } from "@socrates/contract";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BackgroundTasksPage } from "@/components/BackgroundTasks";
import { backgroundTasksScopeOptions } from "@/api/queries";
import { backgroundTaskBadge, markBackgroundTasksSeen } from "@/lib/backgroundTasksSeen";
import { setLocale } from "@/i18n";

const mocks = vi.hoisted(() => ({ list: vi.fn(), retry: vi.fn() }));

vi.mock("@/api/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/api/client")>();
  return { ...real, client: { ...real.client, backgroundTasks: mocks } };
});

function reportTask(overrides: Partial<Extract<BackgroundTask, { kind: "report_generation" }>> = {}): BackgroundTask {
  const at = new Date().toISOString();
  return {
    id: "activity-1",
    kind: "report_generation",
    status: "running",
    progress: 42,
    title: "Trolley problem",
    classroomId: "class-1",
    activityId: "activity-1",
    createdAt: at,
    updatedAt: at,
    error: null,
    ...overrides,
  };
}

function topicTask(overrides: Partial<Extract<BackgroundTask, { kind: "topic_generation" }>> = {}): BackgroundTask {
  const at = new Date().toISOString();
  return {
    id: "bg-1",
    kind: "topic_generation",
    status: "ready",
    progress: 100,
    title: "Justice",
    classroomId: "class-1",
    direction: "Justice",
    drafts: [{ id: "gen_1", title: "Draft", statement: "S", prompts: [], axes: [] }],
    createdAt: at,
    updatedAt: at,
    error: null,
    ...overrides,
  };
}

function seenKeys(): string[] {
  const parsed: unknown = JSON.parse(localStorage.getItem("socrates:bg-tasks-seen:user-1") ?? "[]");
  return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
}

function mount(
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  path = "/background-tasks",
) {
  const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({
    component: () => <Outlet />,
  });
  const tasksRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "background-tasks",
    component: () => <BackgroundTasksPage userId="user-1" />,
  });
  const reportRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "report/$id",
    component: () => <p>report page</p>,
  });
  const classroomRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "classrooms/$classroomId",
    component: () => <p>classroom page</p>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([tasksRoute, reportRoute, classroomRoute]),
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient: client },
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  setLocale("en");
  localStorage.clear();
  mocks.list.mockReset();
  mocks.retry.mockReset();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

test("shows running report progress and links to the report", async () => {
  mocks.list.mockResolvedValue([reportTask()]);
  mount();
  expect(await screen.findByRole("heading", { name: "Running in background" })).toBeTruthy();
  expect(await screen.findByText("Report generation")).toBeTruthy();
  expect(screen.getByText("Trolley problem")).toBeTruthy();
  expect(screen.getByText(/Generating/)).toBeTruthy();
  const bar = screen.getByRole("progressbar", { name: "42% generated" });
  expect(bar.getAttribute("aria-valuemin")).toBe("0");
  expect(bar.getAttribute("aria-valuemax")).toBe("100");
  expect(bar.getAttribute("aria-valuenow")).toBe("42");
  expect(bar.getAttribute("aria-label")).toBe("42% generated");
  expect(screen.getAllByText("42% generated")).toHaveLength(1);
  expect(screen.getByRole("link", { name: "View report" }).getAttribute("href")).toBe("/report/activity-1");
});

test("shows a queued indeterminate progress bar for pending report tasks", async () => {
  mocks.list.mockResolvedValue([reportTask({ status: "pending", progress: 0 })]);
  mount();
  const bar = await screen.findByRole("progressbar", { name: "Preparing report generation…" });
  expect(bar.getAttribute("aria-valuenow")).toBeNull();
  expect(screen.getAllByText("Preparing report generation…")).toHaveLength(1);
});

test("updates report progress in place and clears it for ready and failed terminal states", async () => {
  mocks.list.mockResolvedValue([reportTask({ progress: 42 })]);
  const client = mount();
  expect(await screen.findByRole("progressbar", { name: "42% generated" })).toBeTruthy();
  act(() => {
    client.setQueryData<BackgroundTask[]>(backgroundTasksScopeOptions.queryKey, [reportTask({ progress: 71 })]);
  });
  await waitFor(() => expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("71"));
  expect(screen.getByRole("progressbar", { name: "71% generated" })).toBeTruthy();

  act(() => {
    client.setQueryData<BackgroundTask[]>(backgroundTasksScopeOptions.queryKey, [
      reportTask({ status: "ready", progress: 100 }),
    ]);
  });
  await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
  expect(screen.getByText("Done")).toBeTruthy();

  act(() => {
    client.setQueryData<BackgroundTask[]>(backgroundTasksScopeOptions.queryKey, [
      reportTask({ status: "failed", progress: 0, error: { code: "generation_failed" } }),
    ]);
  });
  expect(await screen.findByText("Generation failed — please retry.")).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.getByText("Failed")).toBeTruthy();
});

test("shows completed topic drafts and keeps completed items on the page", async () => {
  mocks.list.mockResolvedValue([
    topicTask(),
    reportTask({ id: "old", activityId: "old", status: "ready", updatedAt: "2000-01-01T00:00:00.000Z" }),
  ]);
  mount();
  const link = await screen.findByRole("link", { name: "View generated drafts" });
  expect(link.getAttribute("href")).toBe("/classrooms/class-1?tab=topics");
  expect(screen.getByText("Trolley problem")).toBeTruthy();
});

test("shows the failure reason and retries the task in place", async () => {
  mocks.list
    .mockResolvedValueOnce([
      topicTask({ status: "failed", progress: 0, drafts: null, error: { code: "llm_unavailable" } }),
    ])
    .mockResolvedValueOnce([topicTask({ status: "pending", progress: 0, drafts: null })]);
  mocks.retry.mockResolvedValue(topicTask({ status: "pending", progress: 0, drafts: null }));
  const client = mount();
  expect(await screen.findByText("The AI service is temporarily unavailable — please retry.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(mocks.retry).toHaveBeenCalledWith({ kind: "topic_generation", id: "bg-1" }));
  await waitFor(() => {
    const cached = client.getQueryData<BackgroundTask[]>(backgroundTasksScopeOptions.queryKey);
    expect(cached).toHaveLength(1);
    expect(cached?.[0]).toMatchObject({ id: "bg-1", status: "pending", drafts: null });
  });
});

test("renders an empty state when there are no tasks", async () => {
  mocks.list.mockResolvedValue([]);
  mount();
  expect(await screen.findByText("No background tasks yet.")).toBeTruthy();
});

test("marks terminal tasks as seen when the background page opens", async () => {
  const task = topicTask();
  mocks.list.mockResolvedValue([task]);
  mount();
  await screen.findByText("Justice");
  await waitFor(() => expect(seenKeys()).toHaveLength(1));
  expect(backgroundTaskBadge([task], new Set(seenKeys()))).toBeNull();
});

test("badge prefers unseen completed tasks over running tasks", () => {
  const ready = topicTask();
  const running = reportTask();
  expect(backgroundTaskBadge([running], new Set())).toBe("running");
  expect(backgroundTaskBadge([running, ready], new Set())).toBe("unseen");
  markBackgroundTasksSeen("user-1", [ready]);
  const seen = new Set(seenKeys());
  expect(backgroundTaskBadge([ready], seen)).toBeNull();
  expect(backgroundTaskBadge([running, ready], seen)).toBe("running");
});
