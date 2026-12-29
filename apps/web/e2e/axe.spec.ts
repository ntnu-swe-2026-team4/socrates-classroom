import { createClassroom } from "./utils/api";
import { uniqueName } from "./utils/isolation";
import { goto } from "./utils/navigate";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "./utils/fixtures";
import { failingViolations, violationReport } from "./utils/axe";
import { locales, uiTextIn } from "./utils/i18n";
import { closeSession, fixtureAccount, loginAsFixture, openSessionAs } from "./utils/server";

async function reportFor(page: Page): Promise<string[]> {
  const route = page.locator("[data-route-content]");
  if (await route.count()) await expect(route).toHaveCSS("opacity", "1");
  return new AxeBuilder({ page }).analyze().then((results) => violationReport(failingViolations(results)));
}

test("landing page has no serious or critical axe violations in every locale", async ({ browser }) => {
  for (const locale of locales) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await goto(page, "/");
    await expect(page.getByRole("link", { name: uiTextIn(locale, "guest_try_cta") }).first()).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    const violations = await reportFor(page);
    expect(violations, `locale ${locale}`).toEqual([]);
    await context.close();
  }
});

test("legal pages have no serious or critical axe violations in every locale", async ({ browser }) => {
  for (const locale of locales) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    for (const path of ["/terms", "/privacy"]) {
      await goto(page, path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const violations = await reportFor(page);
      expect(violations, `locale ${locale} ${path}`).toEqual([]);
    }
    await context.close();
  }
});

test("guest trial dialogue has no serious or critical axe violations in every locale", async ({ browser }) => {
  for (const locale of locales) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await goto(page, "/try");
    await expect(page.getByRole("textbox")).toBeEnabled();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    const violations = await reportFor(page);
    expect(violations, `locale ${locale}`).toEqual([]);
    await context.close();
  }
});

test("login page has no serious or critical axe violations in every locale", async ({ browser }) => {
  for (const locale of locales) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await goto(page, "/login");
    await expect(page.getByRole("textbox").first()).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    const violations = await reportFor(page);
    expect(violations, `locale ${locale}`).toEqual([]);
    await context.close();
  }
});

test("authenticated classrooms and personal reports have no serious or critical axe violations", async ({
  browser,
  request,
}) => {
  const student = await fixtureAccount(request, "student");
  const context = await browser.newContext({ locale: "zh-TW", timezoneId: "Asia/Taipei" });
  await loginAsFixture(context.request, student.email);
  const page = await context.newPage();
  await goto(page, "/classrooms");
  await expect(page.getByRole("heading", { name: uiTextIn("zh-TW", "classrooms_enrolled") }).first()).toBeVisible();
  expect(await reportFor(page), "classrooms").toEqual([]);
  await goto(page, "/reports");
  await expect(page.getByRole("heading", { name: uiTextIn("zh-TW", "room_my_reports"), level: 1 })).toBeVisible();
  expect(await reportFor(page), "reports").toEqual([]);
  await context.close();
});

test("empty classroom first topic setup has no serious or critical axe violations (#781)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("axe-onboard"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  const { page } = teacher;
  try {
    await expect(page.getByRole("heading", { name: uiTextIn("zh-TW", "first_topic_title") })).toBeVisible();
    expect(await reportFor(page), "first topic choices").toEqual([]);
    await page.getByRole("button", { name: uiTextIn("zh-TW", "classroom_add_topic") }).press("Enter");
    await expect(page.getByLabel(uiTextIn("zh-TW", "setup_topic_title"))).toBeVisible();
    expect(await reportFor(page), "first topic editor").toEqual([]);
  } finally {
    await closeSession(teacher);
  }
});

test("classroom detail and live board have no serious or critical axe violations", async ({ browser, request }) => {
  const teacher = await fixtureAccount(request, "teacher");
  const context = await browser.newContext({ locale: "zh-TW", timezoneId: "Asia/Taipei" });
  await loginAsFixture(context.request, teacher.email);
  const page = await context.newPage();
  await goto(page, "/classrooms");
  await expect(page.getByRole("heading", { name: uiTextIn("zh-TW", "nav_classrooms") }).first()).toBeVisible();
  await expect(await reportFor(page), "classrooms").toEqual([]);
  await goto(page, "/classrooms/c_fx_philosophy");
  await expect(page.getByRole("heading", { name: "高二哲學選修 A" })).toBeVisible();
  await expect(await reportFor(page), "classroom detail").toEqual([]);
  await context.close();
});

test("settings has no serious or critical axe violations", async ({ browser, request }) => {
  const teacher = await fixtureAccount(request, "teacher");
  const context = await browser.newContext({ locale: "zh-TW", timezoneId: "Asia/Taipei" });
  await loginAsFixture(context.request, teacher.email);
  const page = await context.newPage();
  await goto(page, "/settings");
  await expect(page.getByRole("heading", { name: uiTextIn("zh-TW", "settings_title") })).toBeVisible();
  await expect(await reportFor(page), "settings").toEqual([]);
  await context.close();
});
