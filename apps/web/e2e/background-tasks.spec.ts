import { BackgroundTaskSchema } from "@socrates/contract";
import { createClassroom, createTopic, startActivity } from "./utils/api";
import { expect, test } from "./utils/fixtures";
import { escapeRegExp, uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto, reload } from "./utils/navigate";
import { closeSession, openSessionAs } from "./utils/server";

test("AI topic drafts survive leaving the page and reloading (#927)", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("bg-topic"));
  const direction = `友誼與誠實的兩難 ${uniqueName("d")}`;
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=topics`);
  await teacher.page.getByRole("tab", { name: uiText("setup_topic_ai") }).click();
  await teacher.page.getByPlaceholder(uiText("setup_topic_direction")).fill(direction);
  await teacher.page.getByRole("button", { name: uiText("setup_topic_generate") }).click();

  const navLink = teacher.page.getByRole("link", { name: new RegExp(escapeRegExp(uiText("bg_tasks_title"))) });
  await expect(navLink).toBeVisible({ timeout: 30_000 });
  await navLink.click();
  await expect(teacher.page).toHaveURL(/\/background-tasks$/);
  const region = teacher.page.getByRole("region", { name: uiText("bg_tasks_title") });
  await expect(region).toContainText(uiText("bg_task_topic"));
  await expect(teacher.page.getByRole("main")).toHaveClass(/(^|\s)ht-theme(\s|$)/);
  const row = () => region.getByRole("listitem").filter({ hasText: direction });
  await expect(row()).toContainText(uiText("bg_task_topic"));
  const draftLink = row().getByRole("link", { name: uiText("bg_task_view_drafts") });
  await expect(draftLink).toBeVisible({ timeout: 30_000 });

  await reload(teacher.page);
  await expect(draftLink).toBeVisible({ timeout: 30_000 });
  await draftLink.click();
  await expect(teacher.page).toHaveURL(new RegExp(`/classrooms/${classroom.classroomId}`));
  await teacher.page.getByRole("tab", { name: uiText("setup_topic_ai") }).click();
  const candidate = teacher.page.getByRole("button", { name: new RegExp(escapeRegExp(`${direction}（提案 1）`)) });
  await expect(candidate).toBeVisible({ timeout: 30_000 });
  await candidate.click();
  await teacher.page.getByRole("button", { name: uiText("setup_topic_add") }).click();
  await expect(teacher.page.getByText(new RegExp(escapeRegExp(`${direction}（提案 1）`))).first()).toBeVisible({
    timeout: 15_000,
  });
  await closeSession(teacher);
});

test("a finished activity's report keeps a background task entry across pages and reload (#927)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("bg-report"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: `背景報告題 ${uniqueName("r")}`,
    statement: "報告在背景產生",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await teacher.page.getByRole("button", { name: uiText("live_finish") }).click();
  const confirmDialog = teacher.page.getByRole("alertdialog");
  await expect(confirmDialog).toContainText(uiText("live_finish_title"));
  await confirmDialog.getByRole("button", { name: uiText("live_finish") }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${started.activityId}`));

  await teacher.page.getByRole("link", { name: new RegExp(escapeRegExp(uiText("bg_tasks_title"))) }).click();
  await expect(teacher.page).toHaveURL(/\/background-tasks$/);
  const taskRow = () =>
    teacher.page
      .getByRole("region", { name: uiText("bg_tasks_title") })
      .getByRole("listitem")
      .filter({ hasText: topic.title });
  await expect(taskRow()).toBeVisible({ timeout: 30_000 });
  await expect(taskRow()).toContainText(uiText("bg_task_report"));
  await expect(taskRow().getByRole("link", { name: uiText("classroom_view_report") })).toHaveAttribute(
    "href",
    `/report/${started.activityId}`,
  );

  await reload(teacher.page);
  await expect(taskRow()).toBeVisible({ timeout: 30_000 });
  await expect(taskRow().getByRole("link", { name: uiText("classroom_view_report") })).toBeVisible();
  await closeSession(teacher);
});

test("mobile menu shows unseen completed background work until the page is viewed (#927)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("bg-badge"));
  const direction = `背景徽章 ${uniqueName("b")}`;
  const generated = await teacherApi.post("/api/topics/generate", {
    data: { direction, classroomId: classroom.classroomId },
  });
  expect(generated.status()).toBe(202);
  await expect
    .poll(
      async () => {
        const response = await teacherApi.get("/api/background-tasks");
        const tasks = BackgroundTaskSchema.array().parse(await response.json());
        return tasks.find((task) => task.kind === "topic_generation" && task.direction === direction)?.status;
      },
      { timeout: 30_000 },
    )
    .toBe("ready");

  const teacher = await openSessionAs(browser, request, "teacher", "/home");
  await teacher.page.setViewportSize({ width: 390, height: 844 });
  const unseenMenu = teacher.page.getByRole("button", {
    name: new RegExp(`${escapeRegExp(uiText("nav_more"))}.*${escapeRegExp(uiText("bg_tasks_unseen"))}`),
  });
  await expect(unseenMenu).toBeVisible({ timeout: 30_000 });
  await unseenMenu.click();
  await teacher.page.getByRole("link", { name: new RegExp(escapeRegExp(uiText("bg_tasks_title"))) }).click();
  await expect(teacher.page).toHaveURL(/\/background-tasks$/);
  await expect(teacher.page.getByRole("region", { name: uiText("bg_tasks_title") })).toContainText(direction);
  await expect(teacher.page.getByRole("button", { name: uiText("nav_more"), exact: true })).toBeVisible();
  await closeSession(teacher);
});

test("background tasks show generation stage details and localized failure reasons (#1031)", async ({
  browser,
  request,
}) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/home");
  try {
    const now = new Date().toISOString();
    await teacher.page.route("**/api/background-tasks", (route) =>
      route.fulfill({
        json: [
          {
            id: "report-stage",
            kind: "report_generation",
            status: "running",
            stage: "analyzing",
            progress: 40,
            title: "階段報告",
            classroomId: "class-1",
            activityId: "activity-1",
            createdAt: now,
            updatedAt: now,
            error: null,
          },
          {
            id: "bg-failed",
            kind: "topic_generation",
            status: "failed",
            stage: "failed",
            progress: 0,
            title: "失敗主題",
            classroomId: null,
            direction: "失敗主題",
            drafts: null,
            createdAt: now,
            updatedAt: now,
            error: { code: "llm_unavailable" },
          },
        ],
      }),
    );
    await goto(teacher.page, "/background-tasks");
    const region = teacher.page.getByRole("region", { name: uiText("bg_tasks_title") });
    const runningRow = region.getByRole("listitem").filter({ hasText: "階段報告" });
    await expect(runningRow).toContainText(uiText("bg_task_status_running"));
    await expect(runningRow).toContainText(uiText("bg_task_stage_analyzing"));
    await expect(runningRow.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "40");
    const failedRow = region.getByRole("listitem").filter({ hasText: "失敗主題" });
    await expect(failedRow).toContainText(uiText("bg_task_status_failed"));
    await expect(failedRow).toContainText(uiText("bg_task_error_llm_unavailable"));
    await expect(failedRow).toContainText(uiText("bg_task_error_action_llm_unavailable"));
    await expect(failedRow.getByRole("button", { name: uiText("bg_task_retry") })).toBeVisible();
  } finally {
    await closeSession(teacher);
  }
});
