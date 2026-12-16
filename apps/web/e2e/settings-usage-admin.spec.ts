import { goto } from "./utils/navigate";
import { expect, test } from "./utils/fixtures";
import { adminActions, createClassroom, createTopic, startActivity, usageTotals } from "./utils/api";
import { sendAndAwaitReply } from "./utils/dialogue";
import { uiText, uiTextIn } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import {
  closeSession,
  closeSessions,
  fixturePassword,
  openSessionAs,
  openSessionAsEmail,
  openStudentJoinedSession,
} from "./utils/server";

test("profile display-name change persists across reload (#712)", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/settings?section=account");
  const newName = `王同學 ${uniqueName("name")}`;
  const profileForm = student.page.locator("form").filter({ has: student.page.getByLabel(uiText("profile_name")) });
  await profileForm.getByLabel(uiText("profile_name")).fill(newName);
  await profileForm.getByRole("button", { name: uiText("common_save"), exact: true }).click();
  await expect(student.page.getByText(uiText("profile_saved"))).toBeVisible({ timeout: 15_000 });
  await student.page.reload();
  await expect(
    student.page
      .locator("form")
      .filter({ has: student.page.getByLabel(uiText("profile_name")) })
      .getByLabel(uiText("profile_name")),
  ).toHaveValue(newName);
  await closeSession(student);
});

test("password change rejects a wrong current password (#519)", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/settings?section=account");
  await student.page.getByLabel(uiText("password_current")).fill("not-the-password");
  await student.page.getByLabel(uiText("password_new")).fill("brand-new-pass-9");
  await student.page
    .getByRole("button", { name: uiText("common_save") })
    .last()
    .click();
  await expect(student.page.getByRole("alert").first()).toBeVisible();
  await closeSession(student);
});

test("locale choice is stored on the account and adopted on a fresh sign-in (#713, #716)", async ({
  browser,
  request,
}) => {
  const student = await openSessionAsEmail(browser, request, "student-e@socrates.tw", "/settings?section=general");
  await student.page.getByRole("button", { name: "English" }).click();
  await expect(student.page.locator("html")).toHaveAttribute("lang", "en");
  await closeSession(student);

  const fresh = await browser.newContext({ locale: "zh-TW", timezoneId: "Asia/Taipei" });
  const page = await fresh.newPage();
  await goto(page, "/");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
  await goto(page, "/login");
  await page.getByLabel(uiText("login_email")).fill("student-e@socrates.tw");
  await page.getByLabel(uiText("login_password")).fill(await fixturePassword(request));
  await page.getByRole("button", { name: uiText("login_title"), exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: uiTextIn("en", "nav_home") })).toBeVisible();
  await fresh.close();
});

test("a Japanese fixture saves ja on the account and restores it after a fresh sign-in (#786)", async ({
  browser,
  request,
  page,
}) => {
  const email = "student-d@socrates.tw";
  const student = await openSessionAsEmail(browser, request, email, "/home", { locale: "ja" });
  try {
    const profile = await student.context.request.get("/api/me/profile");
    expect(profile.status()).toBe(200);
    expect(await profile.json()).toMatchObject({ lang: "ja" });
    await expect(student.page.locator("html")).toHaveAttribute("lang", "ja");
  } finally {
    await closeSession(student);
  }

  await goto(page, "/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
  await page.getByLabel(uiText("login_email")).fill(email);
  await page.getByLabel(uiText("login_password")).fill(await fixturePassword(request));
  await page.getByRole("button", { name: uiText("login_title"), exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { name: uiTextIn("ja", "nav_home") })).toBeVisible();
});

test("classrooms viewpoint preference is applied on the next visit (#649)", async ({ browser, request }) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/settings?section=general");
  const tabs = teacher.page.getByRole("tablist", { name: uiText("settings_viewpoint") });
  await tabs.getByRole("tab", { name: uiText("nav_classrooms_enrolled") }).click();
  await goto(teacher.page, "/classrooms");
  await expect(teacher.page).toHaveURL(/view=enrolled/);
  await goto(teacher.page, "/settings?section=general");
  await teacher.page
    .getByRole("tablist", { name: uiText("settings_viewpoint") })
    .getByRole("tab", { name: uiText("nav_classrooms_manage") })
    .click();
  await goto(teacher.page, "/classrooms");
  await expect(teacher.page).toHaveURL(/view=teaching/);
  await expect(teacher.page.getByRole("button", { name: uiText("nav_setup") })).toBeVisible();
  await closeSession(teacher);
});

test("BYOK key form never hints at a sk- prefixed key (#660)", async ({ browser, request }) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/settings?section=keys");
  await teacher.page.getByRole("button", { name: uiText("settings_keys_add_title") }).click();
  const sheet = teacher.page.getByRole("dialog", { name: uiText("settings_keys_add_title") });
  await expect(sheet).toBeVisible();
  await sheet.getByLabel(uiText("settings_keys_find")).fill("openai");
  await sheet
    .getByRole("button", { name: /openai/i })
    .first()
    .click();
  const keyField = sheet.getByLabel(uiText("settings_keys_key"));
  await expect(keyField).toBeVisible({ timeout: 15_000 });
  const placeholder = await keyField.getAttribute("placeholder");
  expect(placeholder).toBeTruthy();
  expect(placeholder).not.toMatch(/sk-/);
  const sheetText = await sheet.textContent();
  expect(sheetText).not.toMatch(/sk-[A-Za-z0-9]{8,}/);
  await closeSession(teacher);
});

test("settings tour can be replayed from the general section (#489)", async ({ browser, request }) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/settings?section=general");
  await teacher.page.getByRole("button", { name: uiText("settings_tour_replay") }).click();
  await expect(teacher.page.getByText(uiText("tour_home_body"))).toBeVisible({ timeout: 15_000 });
  await teacher.page.getByRole("button", { name: uiText("tour_skip") }).click();
  await expect(teacher.page.getByText(uiText("tour_home_body"))).toBeHidden();
  await closeSession(teacher);
});

test("usage observation dashboard renders for admins (#686, #626)", async ({ browser, request, adminApi }) => {
  const totals = await usageTotals(adminApi, "admin");
  expect(totals.requests).toBeGreaterThanOrEqual(0);
  const admin = await openSessionAs(browser, request, "admin", "/admin?tab=usage");
  await expect(admin.page.getByText(uiText("usage_panel_title"))).toBeVisible({ timeout: 15_000 });
  await expect(admin.page.getByText(uiText("usage_empty")).first()).toBeVisible();
  await closeSession(admin);
});

test("admin console renders overview, users, audit, topics, and providers; students are redirected (#800, #359)", async ({
  browser,
  request,
  adminApi,
}) => {
  const admin = await openSessionAs(browser, request, "admin", "/admin");
  await expect(admin.page.getByRole("heading", { name: uiText("admin_title") })).toBeVisible();
  await expect(admin.page.getByText(uiText("admin_stat_users"))).toBeVisible();
  await expect(admin.page.getByRole("main").getByText(uiText("admin_stat_classrooms"), { exact: true })).toBeVisible();

  const newUserName = `批量建立 ${uniqueName("admin")}`;
  await goto(admin.page, "/admin?tab=users");
  await admin.page.getByLabel(uiText("admin_create_name")).fill(newUserName);
  await admin.page.getByLabel(uiText("admin_create_email")).fill(`${uniqueName("bulk")}@socrates.tw`);
  await admin.page.getByLabel(uiText("admin_create_password")).fill("created-by-admin-8");
  await admin.page.getByRole("button", { name: uiText("admin_create_submit") }).click();
  await expect(admin.page.getByText(uiText("admin_create_done", { name: newUserName }))).toBeVisible({
    timeout: 15_000,
  });
  await expect(admin.page.getByText(newUserName).last()).toBeVisible();

  await goto(admin.page, "/admin?tab=audit");
  await expect(admin.page.getByLabel(uiText("admin_audit_target"))).toBeVisible();
  const actions = await adminActions(adminApi);
  await expect(actions.items.length).toBeGreaterThan(0);

  await goto(admin.page, "/admin?tab=topics");
  await expect(admin.page.getByRole("button", { name: uiText("admin_topic_create") })).toBeVisible();

  await goto(admin.page, "/admin?tab=providers");
  await expect(admin.page.getByText(uiText("admin_providers_pool_title"))).toBeVisible();
  await expect(admin.page.getByText(uiText("admin_providers_chain_title"))).toBeVisible();
  await closeSessions([admin]);

  const student = await openSessionAs(browser, request, "student", "/admin");
  await expect(student.page).toHaveURL(/\/classrooms/);
  await closeSession(student);
});

test("teacher keys section shows the usage observation panel (#711)", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("usage-live"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "用量題",
    statement: "用量觀測的直播",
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
  await sendAndAwaitReply(student.page, "平台鏈的用量也應該被觀測。");
  await closeSessions([student]);

  const teacher = await openSessionAs(browser, request, "teacher", "/settings?section=keys");
  await expect(teacher.page.getByText(uiText("usage_panel_title"))).toBeVisible({ timeout: 15_000 });
  await closeSession(teacher);
});
