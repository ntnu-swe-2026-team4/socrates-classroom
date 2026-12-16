import { ActivityLiveSchema, type SocraticMode } from "@socrates/contract";
import { expect, test } from "./utils/fixtures";
import {
  createClassroom,
  createTopic,
  finishActivity,
  reportStatus,
  startActivity,
  waitForReportReady,
} from "./utils/api";
import { sendAndAwaitReply } from "./utils/dialogue";
import { uiText, uiTextPattern } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { reload } from "./utils/navigate";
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

test("live board follows a student from silent to active to flagged to concluded on the roster and the class hive", async ({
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
  await expect(teacher.page.getByRole("region", { name: uiText("live_hive_title") })).toBeVisible();
  await expect(teacher.page.getByText(uiText("live_empty"))).toBeVisible();

  const hiveCell = (label: string, n: number) =>
    teacher.page.getByRole("listitem", { name: `${label} ${n}`, exact: true });
  const wallItem = (label: string, n: number) =>
    teacher.page.getByRole("listitem", { name: `${label} ${n}`, exact: true });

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
  await expect(hiveCell(uiText("live_status_silent"), 1)).toBeVisible();
  await expect(teacher.page.getByRole("heading", { name: uiText("live_wall_title") })).toBeVisible();
  await expect(wallItem(uiText("live_wall_undeclared"), 1)).toBeVisible();

  await sendAndAwaitReply(student.page, "我會選擇不拉桿，因為主動殺人與見死不救不同。");
  await expect(row).toContainText(uiText("live_status_active"), { timeout: 30_000 });
  await expect(row).toContainText("1");
  await expect(hiveCell(uiText("live_status_active"), 1)).toBeVisible();
  await expect(hiveCell(uiText("live_status_silent"), 0)).toBeVisible();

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
  await expect(hiveCell(uiText("live_status_proposed"), 1)).toBeVisible();
  const concludeButton = student.page.getByRole("button", { name: uiText("dlg_conclude") });
  await expect(concludeButton).toBeVisible({ timeout: 30_000 });
  await concludeButton.click();
  await expect(row).toContainText(uiText("live_status_concluded"), { timeout: 30_000 });
  await expect(hiveCell(uiText("live_status_concluded"), 1)).toBeVisible();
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
  const overview = teacher.page.getByRole("heading", { name: uiText("report_overview") });
  await expect(overview).toBeVisible({ timeout: 30_000 });
  await reload(teacher.page);
  await expect(teacher.page.getByRole("heading", { name: uiText("report_title") })).toBeVisible();
  await expect(overview).toBeVisible();

  await teacher.page.getByRole("tab", { name: uiText("report_individual") }).click();
  await expect(teacher.page.getByRole("button", { name: /王小明/ })).toBeVisible();
  await expect(teacher.page.getByText(uiText("report_engagement")).first()).toBeVisible();
  await closeSessions([teacher]);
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

test("report page names the failure reason and regenerates in place with one click (#672)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("retry"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "一鍵重試題",
    statement: "FORCE-REPORT-GENERATE-FAILURE",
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
  await expect
    .poll(() => reportStatus(teacherApi, started.activityId).then((status) => status.status), {
      timeout: 60_000,
      intervals: [1_000, 2_000, 5_000],
    })
    .toBe("failed");

  const teacher = await openSessionAs(browser, request, "teacher", `/report/${started.activityId}`);
  await expect(teacher.page.getByText(uiText("report_failed_other"))).toBeVisible({ timeout: 30_000 });
  await expect(teacher.page.getByText(uiText("report_failed_timeout"))).toBeHidden();

  const studentReport = await openSessionAs(browser, request, "student", `/report/${started.activityId}`);
  await expect(studentReport.page.getByText(uiText("report_failed_student"))).toBeVisible({ timeout: 30_000 });
  await expect(studentReport.page.getByRole("button", { name: uiText("report_regenerate") })).toBeHidden();
  await closeSessions([studentReport]);

  await teacher.page.getByRole("button", { name: uiText("report_regenerate") }).click();
  await expect(teacher.page.getByText(uiText("report_generating"))).toBeVisible({ timeout: 30_000 });
  await expect(teacher.page.getByText(uiText("report_failed_other"))).toBeVisible({ timeout: 60_000 });
  await closeSessions([teacher]);
});

test("the mode wall follows successive declarations in live snapshots (#914)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const room = await createClassroom(teacherApi, uniqueName("modes"));
  const topic = await createTopic(teacherApi, room.classroomId, {
    title: "同理與判斷",
    statement: "可以善意說謊嗎？",
    prompts: [],
  });
  const started = await startActivity(teacherApi, room.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  const page = teacher.page;
  const wall = page.getByRole("region", { name: uiText("live_wall_title") });
  const item = (label: string, n: number) => wall.getByRole("listitem", { name: `${label} ${n}`, exact: true });
  const liveUrl = `**/api/activities/${started.activityId}/live`;
  try {
    await expect(item(uiText("live_wall_undeclared"), 1)).toBeVisible({ timeout: 30_000 });
    let mode: SocraticMode = "probing";
    await page.route(liveUrl, async (route) => {
      const response = await route.fetch();
      const snapshot = ActivityLiveSchema.parse(await response.json());
      const students = snapshot.students.map((s) => ({ ...s, mode }));
      await route.fulfill({ response, json: { ...snapshot, students } });
    });
    await expect(item(uiText("live_mode_probing"), 1)).toBeVisible({ timeout: 30_000 });
    await expect(item(uiText("live_wall_undeclared"), 0)).toBeVisible();
    mode = "lookup";
    await expect(item(uiText("live_mode_lookup"), 1)).toBeVisible({ timeout: 30_000 });
    await expect(item(uiText("live_mode_probing"), 0)).toBeVisible();
    await expect(item(uiText("live_stat_total"), 1)).toBeVisible();
  } finally {
    await page.unroute(liveUrl);
    await closeSessions([teacher, student]);
  }
});
