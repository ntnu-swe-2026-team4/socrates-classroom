import { expect, test } from "./utils/fixtures";
import { createClassroom, createTopic, finishActivity, listClassrooms, startActivity } from "./utils/api";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { reload } from "./utils/navigate";
import { closeSessions, openSessionAs } from "./utils/server";

for (const viewport of [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 800 },
]) {
  test(`teacher invites students from the live board on a ${viewport.name} (#1003)`, async ({
    browser,
    request,
    teacherApi,
  }) => {
    const classroom = await createClassroom(teacherApi, uniqueName("invite"));
    const topic = await createTopic(teacherApi, classroom.classroomId, {
      title: "邀請題",
      statement: "邀請彈窗",
      prompts: [],
    });
    const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
    const room = (await listClassrooms(teacherApi)).find((entry) => entry.id === classroom.classroomId);
    const code = room?.code ?? "";
    expect(code).not.toBe("");

    const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
    await teacher.page.setViewportSize({ width: viewport.width, height: viewport.height });
    const open = teacher.page.getByRole("button", { name: uiText("live_invite") });
    const dialog = teacher.page.getByRole("dialog", { name: uiText("live_invite") });
    await expect(open).toBeVisible();
    await expect(dialog).toBeHidden();

    await open.click();
    await expect(dialog.getByText(code, { exact: true })).toBeVisible();
    await expect(dialog.getByText(`/join/${code}`)).toBeVisible();
    await expect(dialog.getByRole("img", { name: uiText("qr_alt") })).toBeInViewport();
    await expect(dialog.getByRole("button", { name: uiText("setup_copy") })).toBeVisible();

    await teacher.page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();

    await finishActivity(teacherApi, started.activityId);
    await reload(teacher.page);
    await expect(teacher.page.getByRole("link", { name: uiText("live_view_report") })).toBeVisible();
    await expect(open).toBeHidden();
    await closeSessions([teacher]);
  });
}
