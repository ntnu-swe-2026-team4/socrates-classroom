import { expect, test } from "./utils/fixtures";
import { createClassroom, createTopic, finishActivity, startActivity, waitForReportReady } from "./utils/api";
import { sendAndAwaitReply } from "./utils/dialogue";
import { uiText, uiTextPattern } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto } from "./utils/navigate";
import { closeSessions, openSessionAs, openStudentJoinedSession } from "./utils/server";

test("live board shows the offline banner and recovers automatically (#777)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("offline"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "離線題",
    statement: "離線橫幅",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await expect(teacher.page.getByRole("heading", { name: uiText("live_roster_title") })).toBeVisible();

  const syncAlert = teacher.page
    .getByRole("alert")
    .filter({ hasText: new RegExp(`${uiTextPattern("live_offline").source}|${uiTextPattern("live_stale").source}`) });
  await teacher.context.setOffline(true);
  await expect(syncAlert).toBeVisible({ timeout: 45_000 });
  await expect(teacher.page.getByRole("button", { name: uiText("live_retry") })).toBeVisible();

  await teacher.context.setOffline(false);
  await expect(syncAlert).toBeHidden({ timeout: 30_000 });
  await closeSessions([teacher]);
});

test("live board surfaces a sync-failure banner with retry and recovers (#777)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("stale"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "同步失敗題",
    statement: "同步失敗橫幅",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await expect(teacher.page.getByRole("heading", { name: uiText("live_roster_title") })).toBeVisible();

  const staleAlert = teacher.page.getByRole("alert").filter({ hasText: uiTextPattern("live_stale") });
  await teacher.page.route("**/api/activities/*/live", (route) => route.abort());
  await expect(staleAlert).toBeVisible({ timeout: 30_000 });
  await expect(teacher.page.getByRole("button", { name: uiText("live_retry") })).toBeVisible();

  await teacher.page.unroute("**/api/activities/*/live");
  await teacher.page.getByRole("button", { name: uiText("live_retry") }).click();
  await expect(staleAlert).toBeHidden({ timeout: 30_000 });
  await closeSessions([teacher]);
});

const STUDENT_NAME_ROW = "王小明";

test("live board follows a student from silent to active to flagged to concluded", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("live"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "電車難題直播",
    statement: "拉桿與否的正義",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await expect(teacher.page.getByText(uiText("live_empty"))).toBeVisible();

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });

  const row = teacher.page.getByRole("row", { name: new RegExp(STUDENT_NAME_ROW) });
  await expect(row).toBeVisible({ timeout: 30_000 });
  await expect(row).toContainText(uiText("live_status_silent"));
  await expect(row).toContainText(uiText("live_last_never"));

  await sendAndAwaitReply(student.page, "我會選擇不拉桿，因為主動殺人與見死不救不同。");
  await expect(row).toContainText(uiText("live_status_active"), { timeout: 30_000 });
  await expect(row).toContainText("1");

  const composer = student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
  await composer.fill("我想用 python 寫個排序程式順便算人數。");
  await composer.press("Enter");
  await expect(row).toContainText(uiText("live_flag_coding"), { timeout: 30_000 });
  await expect(teacher.page.getByRole("status").filter({ hasText: uiText("live_new_flags", { n: 1 }) })).toBeVisible({
    timeout: 15_000,
  });

  await composer.fill("我說完了");
  await composer.press("Enter");
  await expect(row).toContainText(uiText("live_status_proposed"), { timeout: 30_000 });
  const concludeButton = student.page.getByRole("button", { name: uiText("dlg_conclude") });
  await expect(concludeButton).toBeVisible({ timeout: 30_000 });
  await concludeButton.click();
  await expect(row).toContainText(uiText("live_status_concluded"), { timeout: 30_000 });
  await expect(student.page.getByText(uiText("dlg_concluded"))).toBeVisible();

  await closeSessions([teacher, student]);
});

test("teacher can finish a live activity and read the async class report (#674, #638)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("report"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "蘇格拉底也會同意的報告題",
    statement: "完成後產生報告",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "正義是每個人做好自己分內的事。");
  await closeSessions([student]);

  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await teacher.page.getByRole("button", { name: uiText("live_finish") }).click();
  const confirmDialog = teacher.page.getByRole("alertdialog");
  await expect(confirmDialog).toContainText(uiText("live_finish_title"));
  await confirmDialog.getByRole("button", { name: uiText("live_finish") }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${started.activityId}`));

  await waitForReportReady(teacherApi, started.activityId, 120_000);
  await teacher.page.reload();
  await expect(teacher.page.getByRole("heading", { name: uiText("report_title") })).toBeVisible();
  await expect(teacher.page.getByText(uiText("report_overview"))).toBeVisible();

  await teacher.page.getByRole("tab", { name: uiText("report_individual") }).click();
  await expect(teacher.page.getByRole("button", { name: /王小明/ })).toBeVisible();
  await expect(teacher.page.getByText(uiText("report_engagement")).first()).toBeVisible();
  await closeSessions([teacher]);
});

test("report page shows a generation progress bar while generating (#435)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("progress"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "進度條報告題",
    statement: "生成中顯示進度",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "正義就是各安其位。");
  await closeSessions([student]);

  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await teacher.page.route("**/api/activities/*/report", (route) =>
    route.fulfill({
      json: { status: "generating", startedAt: new Date().toISOString(), progress: 42 },
    }),
  );
  await teacher.page.getByRole("button", { name: uiText("live_finish") }).click();
  const confirmDialog = teacher.page.getByRole("alertdialog");
  await expect(confirmDialog).toContainText(uiText("live_finish_title"));
  await confirmDialog.getByRole("button", { name: uiText("live_finish") }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${started.activityId}`));

  const bar = teacher.page.getByRole("progressbar");
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute("aria-valuenow", "42");
  await expect(teacher.page.getByText(uiText("report_progress", { n: 42 }))).toBeVisible();

  await teacher.page.unroute("**/api/activities/*/report");
  await waitForReportReady(teacherApi, started.activityId);
  await teacher.page.reload();
  await expect(teacher.page.getByRole("heading", { name: uiText("report_title") })).toBeVisible();
  await closeSessions([teacher]);
});

test("classroom cards show report progress for teacher and student until completion (#435)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("card-progress"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "教室報告進度",
    statement: "一個公平的決定需要哪些條件？",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "每個人都要有表達意見的機會。");
  await finishActivity(teacherApi, started.activityId);
  await waitForReportReady(teacherApi, started.activityId);

  const teacher = await openSessionAs(browser, request, "teacher", "/home");
  const reportPath = `/api/activities/${started.activityId}/report`;
  for (const { page } of [teacher, student]) {
    await page.route(reportPath, (route) =>
      route.fulfill({ json: { status: "generating", startedAt: new Date().toISOString(), progress: 64 } }),
    );
    await goto(page, `/classrooms/${classroom.classroomId}`);
    const viewReport = page.getByRole("button", { name: uiText("classroom_view_report"), exact: true });
    await expect(viewReport).toBeEnabled();
    const bar = page.getByRole("progressbar");
    await expect(bar).toHaveAccessibleName(uiText("report_progress", { n: 64 }));
    await expect(bar).toHaveAttribute("aria-valuenow", "64");
    await expect(page.getByText(uiText("report_generating"))).toBeVisible();
    await page.unroute(reportPath);
    const complete = await page.waitForResponse(reportPath);
    expect(complete.ok()).toBe(true);
    await expect(bar).toHaveCount(0);
    await expect(viewReport).toBeEnabled();
  }
  await closeSessions([teacher, student]);
});

test("student report view renders after the teacher finishes (#638)", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("student-report"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "學生視角報告題",
    statement: "學生也能看到報告",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "我認為城邦的正義是各司其職。");
  await closeSessions([student]);

  await finishActivity(teacherApi, started.activityId);
  await waitForReportReady(teacherApi, started.activityId);

  const studentReport = await openSessionAs(browser, request, "student", `/report/${started.activityId}`);
  await expect(studentReport.page.getByRole("heading", { name: uiText("report_title") })).toBeVisible();
  await expect(studentReport.page.getByText(uiText("report_positions"))).toBeVisible();
  await closeSessions([studentReport]);
});

test("FORCE-CLASS-REPORT-FAILURE yields a partial report with per-student analyses (#790)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("fail"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "FORCE-CLASS-REPORT-FAILURE",
    statement: "班級報告刻意失敗",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "這題我只說一句：正義是守法。");
  await closeSessions([student]);

  await finishActivity(teacherApi, started.activityId);
  await waitForReportReady(teacherApi, started.activityId);

  const teacher = await openSessionAs(browser, request, "teacher", `/report/${started.activityId}`);
  await expect(teacher.page.getByText(uiText("report_partial"))).toBeVisible({ timeout: 30_000 });
  await teacher.page.getByRole("tab", { name: uiText("report_individual") }).click();
  await expect(teacher.page.getByRole("button", { name: /王小明/ })).toBeVisible();
  await expect(teacher.page.getByText(uiText("report_engagement")).first()).toBeVisible();
  await closeSessions([teacher]);
});
