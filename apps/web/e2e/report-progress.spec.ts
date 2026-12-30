import type { BackgroundTask } from "@socrates/contract";
import { createClassroom, createTopic, startActivity } from "./utils/api";
import { expect, test } from "./utils/fixtures";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto, reload } from "./utils/navigate";
import { closeSession, openSessionAs } from "./utils/server";

type ReportTask = Extract<BackgroundTask, { kind: "report_generation" }>;

test("background tasks show report progress advancing and clearing on terminal states (#1032)", async ({
  browser,
  request,
}) => {
  const at = new Date().toISOString();
  const base: ReportTask = {
    id: "activity-1",
    kind: "report_generation",
    status: "pending",
    progress: 0,
    title: "背景進度條題",
    classroomId: "class-1",
    activityId: "activity-1",
    createdAt: at,
    updatedAt: at,
    error: null,
  };
  let task: ReportTask = base;
  const teacher = await openSessionAs(browser, request, "teacher", "/home");
  const { page } = teacher;
  try {
    await page.route("**/api/background-tasks", (route) => route.fulfill({ json: [task] }));
    await goto(page, "/background-tasks");
    const row = page
      .getByRole("region", { name: uiText("bg_tasks_title") })
      .getByRole("listitem")
      .filter({ hasText: base.title });
    const bar = row.getByRole("progressbar");
    await expect(bar).toBeVisible();
    await expect(bar).not.toHaveAttribute("aria-valuenow");
    await expect(bar).toHaveAccessibleName(uiText("report_progress_pending"));
    await expect(row.getByText(uiText("report_progress_pending"))).toBeVisible();

    task = { ...base, status: "running", progress: 37 };
    await expect(bar).toHaveAttribute("aria-valuenow", "37", { timeout: 15_000 });
    await expect(bar).toHaveAccessibleName(uiText("report_progress", { n: 37 }));
    await expect(row.getByText(uiText("report_progress", { n: 37 }))).toBeVisible();

    task = { ...base, status: "running", progress: 82 };
    await expect(bar).toHaveAttribute("aria-valuenow", "82", { timeout: 15_000 });
    await expect(bar).toHaveAccessibleName(uiText("report_progress", { n: 82 }));

    task = { ...base, status: "ready", progress: 100 };
    await expect(row.getByRole("progressbar")).toHaveCount(0, { timeout: 15_000 });
    await expect(row.getByText(uiText("bg_task_status_ready"), { exact: true })).toBeVisible();

    task = { ...base, status: "failed", progress: 0, error: { code: "generation_failed" } };
    await reload(page);
    await expect(row.getByText(uiText("bg_task_status_failed"), { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(row.getByText(uiText("bg_task_error_generation_failed"))).toBeVisible();
    await expect(row.getByRole("progressbar")).toHaveCount(0);
  } finally {
    await closeSession(teacher);
  }
});

test("report page shows pending and generating progress and clears it on failure (#1032)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("report-progress"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "報告進度條題",
    statement: "進度更新與終態",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  let state:
    | { status: "pending" }
    | { status: "generating"; startedAt: string; progress: number }
    | { status: "failed"; error: { code: "generation_failed" } } = { status: "pending" };
  const teacher = await openSessionAs(browser, request, "teacher", "/home");
  const { page } = teacher;
  try {
    await page.route(`**/api/activities/${started.activityId}/report`, (route) => route.fulfill({ json: state }));
    await goto(page, `/report/${started.activityId}`);
    const bar = page.getByRole("progressbar");
    await expect(bar).toBeVisible();
    await expect(bar).not.toHaveAttribute("aria-valuenow");
    await expect(bar).toHaveAccessibleName(uiText("report_progress_pending"));
    await expect(page.getByText(uiText("report_progress_pending"))).toBeVisible();

    state = { status: "generating", startedAt: new Date().toISOString(), progress: 24 };
    await expect(bar).toHaveAttribute("aria-valuenow", "24", { timeout: 15_000 });
    await expect(bar).toHaveAccessibleName(uiText("report_progress", { n: 24 }));
    await expect(page.getByText(uiText("report_progress", { n: 24 }))).toBeVisible();

    state = { status: "generating", startedAt: new Date().toISOString(), progress: 67 };
    await expect(bar).toHaveAttribute("aria-valuenow", "67", { timeout: 15_000 });
    await expect(bar).toHaveAccessibleName(uiText("report_progress", { n: 67 }));
    await expect(page.getByText(uiText("report_progress", { n: 67 }))).toBeVisible();

    state = { status: "failed", error: { code: "generation_failed" } };
    await expect(page.getByText(uiText("report_failed_other"))).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(page.getByRole("button", { name: uiText("report_regenerate") })).toBeVisible();
  } finally {
    await closeSession(teacher);
  }
});
