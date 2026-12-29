import { createClassroom, createTopic, startActivity } from "./utils/api";
import { sendAndAwaitReply } from "./utils/dialogue";
import { expect, test } from "./utils/fixtures";
import { uiText, uiTextPattern } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { reload } from "./utils/navigate";
import { closeSessions, openSessionAs, openStudentJoinedSession } from "./utils/server";

const STUDENT_NAME = "王小明";

test("teacher mutes and lifts a student who receives clear feedback and can send again (#572)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("disposition"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "處置題",
    statement: "違規處置的影響",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  try {
    const composer = student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
    await expect(composer).toBeEnabled({ timeout: 30_000 });
    const row = teacher.page.getByRole("row", { name: new RegExp(STUDENT_NAME) });
    await expect(row).toBeVisible({ timeout: 30_000 });

    await row.getByRole("button", { name: uiText("disposition_mute_named", { name: STUDENT_NAME }) }).click();
    const dialog = teacher.page.getByRole("dialog");
    await dialog.getByLabel(uiText("disposition_until")).fill("2099-01-01T18:00");
    await dialog.getByLabel(uiText("disposition_reason")).fill("重複打斷課堂");
    await dialog.getByRole("button", { name: uiText("disposition_mute_confirm") }).click();
    await expect(
      row.getByRole("button", { name: new RegExp(uiText("disposition_manage_named", { name: STUDENT_NAME })) }),
    ).toBeVisible({ timeout: 30_000 });

    await composer.fill("被禁言時送出");
    await composer.press("Enter");
    await expect(student.page.getByText(uiTextPattern("mute_notice")).first()).toBeVisible({ timeout: 30_000 });
    await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toHaveCount(0);

    await row
      .getByRole("button", { name: new RegExp(uiText("disposition_manage_named", { name: STUDENT_NAME })) })
      .click();
    const lift = teacher.page.getByRole("alertdialog", {
      name: uiText("disposition_lift_named", { name: STUDENT_NAME }),
    });
    await lift.getByRole("button", { name: uiText("disposition_lift_confirm") }).click();
    await expect(
      row.getByRole("button", { name: uiText("disposition_mute_named", { name: STUDENT_NAME }) }),
    ).toBeVisible({
      timeout: 30_000,
    });

    await reload(student.page);
    await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
      timeout: 30_000,
    });
    await sendAndAwaitReply(student.page, "禁言解除後我回來了");
  } finally {
    await closeSessions([teacher, student]);
  }
});
