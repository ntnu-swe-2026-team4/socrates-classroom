import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  const status = overrides.status ?? "running";
  const stage =
    overrides.stage ??
    (status === "pending"
      ? "queued"
      : status === "running"
        ? "analyzing"
        : status === "ready"
          ? "completed"
          : "failed");
  return {
    id: "activity-1",
    kind: "report_generation",
    status,
    stage,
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
  const status = overrides.status ?? "ready";
  const stage =
    overrides.stage ??
    (status === "pending"
      ? "queued"
      : status === "running"
        ? "generating"
        : status === "ready"
          ? "completed"
          : "failed");
  return {
    id: "bg-1",
    kind: "topic_generation",
    status,
    stage,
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
  expect(screen.getByText("Generating")).toBeTruthy();
  expect(screen.getByText("Analyzing each student's contributions")).toBeTruthy();
  expect(screen.getByText(/Last updated/)).toBeTruthy();
  const bar = screen.getByRole("progressbar");
  expect(bar.getAttribute("aria-valuenow")).toBe("42");
  expect(bar.getAttribute("aria-label")).toBe("42% complete");
  expect(screen.getAllByText(/42% complete/)).toHaveLength(1);
  expect(screen.getByRole("link", { name: "View report" }).getAttribute("href")).toBe("/report/activity-1");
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
  expect(await screen.findByText("The AI service is temporarily unavailable.")).toBeTruthy();
  expect(screen.getByText(/Wait a moment, then retry/)).toBeTruthy();
  expect(screen.getByText("Stopped on an error")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(mocks.retry).toHaveBeenCalledWith({ kind: "topic_generation", id: "bg-1" }));
  await waitFor(() => {
    const cached = client.getQueryData<BackgroundTask[]>(backgroundTasksScopeOptions.queryKey);
    expect(cached).toHaveLength(1);
    expect(cached?.[0]).toMatchObject({ id: "bg-1", status: "pending", drafts: null });
  });
});

test("shows queued and synthesizing stages for active report and topic tasks", async () => {
  mocks.list.mockResolvedValue([
    reportTask({
      id: "report-synth",
      activityId: "report-synth",
      stage: "synthesizing",
      progress: 80,
      title: "Final report",
    }),
    topicTask({
      id: "bg-queued",
      status: "pending",
      stage: "queued",
      progress: 0,
      drafts: null,
      title: "Queued topic",
    }),
  ]);
  mount();
  expect(await screen.findByText("Writing the class report")).toBeTruthy();
  expect(screen.getByText("Queued")).toBeTruthy();
  expect(screen.getByText("Waiting to start")).toBeTruthy();
});

test("maps every failure code to a localized reason and next action", async () => {
  setLocale("zh-TW");
  mocks.list.mockResolvedValue([
    topicTask({ id: "f1", status: "failed", error: { code: "generation_failed" } }),
    topicTask({ id: "f2", status: "failed", error: { code: "generation_timeout" } }),
    topicTask({ id: "f3", status: "failed", error: { code: "corrupted_report" } }),
    topicTask({ id: "f4", status: "failed", error: { code: "llm_unavailable" } }),
  ]);
  mount();
  expect(await screen.findByText("生成中斷，因為模型回傳了無法使用的內容或發生未預期的錯誤。")).toBeTruthy();
  expect(screen.getByText("請重試此任務；若持續失敗，請聯絡管理員。")).toBeTruthy();
  expect(screen.getByText("生成在完成前逾時。")).toBeTruthy();
  expect(screen.getByText("報告資料已毀損，無法讀取。")).toBeTruthy();
  expect(screen.getByText("AI 服務暫時無法使用。")).toBeTruthy();
  expect(screen.getByText("請稍候再重試；若持續發生，請檢查供應商設定。")).toBeTruthy();
  expect(screen.getByText("請重試以從已儲存的活動重建報告。")).toBeTruthy();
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
