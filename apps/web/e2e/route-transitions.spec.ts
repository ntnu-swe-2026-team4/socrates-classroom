import { goto } from "./utils/navigate";
import { createClassroom, createTopic, startActivity } from "./utils/api";
import { expect, test } from "./utils/fixtures";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { openSessionAs, openStudentJoinedSession } from "./utils/server";

test("the dialogue route shows the unified full-page waiting region while the activity loads (#801)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("route-transition"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "統一等待區測試",
    statement: "你比較重視過程還是結果？",
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const student = await openStudentJoinedSession(browser, request, classroom, "/home");
  const page = student.page;
  let releaseActivity = () => {};
  const activityGate = new Promise<void>((resolve) => {
    releaseActivity = resolve;
  });
  await page.route("**/api/activities/*", async (route) => {
    await activityGate;
    await route.continue();
  });
  await goto(page, `/dialogue?activityId=${started.activityId}`);
  const waiting = page.getByRole("status").filter({ hasText: uiText("common_loading") });
  await expect(waiting).toBeVisible();
  await expect(waiting).toHaveAttribute("aria-busy", "true");
  releaseActivity();
  await expect(page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await expect(waiting).toBeHidden();
  await student.context.close();
});

test("cross-section navigation remounts the route content while same-section navigation keeps it (#801)", async ({
  browser,
  request,
}) => {
  const { context, page } = await openSessionAs(browser, request, "student", "/classrooms");
  const probe = () =>
    page.evaluate(() => document.querySelector("[data-route-content]")?.getAttribute("data-transition-probe") ?? null);
  const mark = (value: string) =>
    page.evaluate(
      (tag) => document.querySelector("[data-route-content]")?.setAttribute("data-transition-probe", tag),
      value,
    );
  const shell = page.locator("[data-route-content]");
  await expect(shell).toBeVisible();
  await expect(page).toHaveURL(/view=enrolled/);
  await mark("first");
  expect(await probe()).toBe("first");
  const roleGroup = page.getByRole("group", { name: uiText("rail_role_label") });
  await roleGroup.getByRole("button", { name: uiText("rail_role_teacher") }).click();
  await page.getByRole("link", { name: uiText("nav_classrooms_manage") }).click();
  await expect(page).toHaveURL(/view=teaching/);
  expect(await probe()).toBe("first");
  await roleGroup.getByRole("button", { name: uiText("rail_role_student") }).click();
  await page.getByRole("link", { name: uiText("nav_chat") }).click();
  await expect(page).toHaveURL(/\/chat/);
  expect(await probe()).toBeNull();
  await expect(shell).toBeVisible();
  await context.close();
});
