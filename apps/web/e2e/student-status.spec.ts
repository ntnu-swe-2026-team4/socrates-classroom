import { createClassroom, createTopic, finishActivity, startActivity } from "./utils/api";
import { sendAndAwaitReply } from "./utils/dialogue";
import { expect, test, type Page } from "./utils/fixtures";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { closeSessions, openStudentJoinedSession } from "./utils/server";

function statusBadge(page: Page, label: string) {
  return page
    .getByRole("status")
    .filter({ hasText: uiText("dlg_status_label") })
    .filter({ hasText: label });
}

test("student sees their own status move from not started to active to proposed to concluded (#1030)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("student-status"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "學生狀態題",
    statement: "學生能在對話畫面看到自己的參與狀態嗎？",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  try {
    await expect(statusBadge(student.page, uiText("live_status_silent"))).toBeVisible({ timeout: 30_000 });
    await sendAndAwaitReply(student.page, "我會選擇不拉桿，因為主動殺人與見死不救不同。");
    await expect(statusBadge(student.page, uiText("live_status_active"))).toBeVisible({ timeout: 30_000 });
    const composer = student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
    await composer.fill("我說完了");
    await composer.press("Enter");
    await expect(statusBadge(student.page, uiText("live_status_proposed"))).toBeVisible({ timeout: 30_000 });
    const concludeButton = student.page.getByRole("button", { name: uiText("dlg_conclude") });
    await expect(concludeButton).toBeVisible({ timeout: 30_000 });
    await concludeButton.click();
    await expect(statusBadge(student.page, uiText("live_status_concluded"))).toBeVisible({ timeout: 30_000 });
  } finally {
    await closeSessions([student]);
  }
});

test("student sees their own status become ended when the activity finishes (#1030)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("student-status-finish"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "活動結束狀態題",
    statement: "老師結束活動後，學生會看到自己的狀態變成已結束。",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  try {
    await expect(statusBadge(student.page, uiText("live_status_silent"))).toBeVisible({ timeout: 30_000 });
    await finishActivity(teacherApi, started.activityId);
    await expect(statusBadge(student.page, uiText("live_status_concluded"))).toBeVisible({ timeout: 30_000 });
  } finally {
    await closeSessions([student]);
  }
});
