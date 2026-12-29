import { expect, test } from "@playwright/test";
import { uiText } from "./utils/i18n";
import { closeSession, openSessionAs, openSessionAsEmail } from "./utils/server";

test("home redirects to classrooms, role toggle switches to default panel, and reports live on their own page", async ({
  browser,
  request,
}) => {
  const student = await openSessionAs(browser, request, "student", "/home");
  const page = student.page;
  await expect(page).toHaveURL(/\/classrooms\?view=enrolled/);
  await expect(page.getByRole("heading", { name: uiText("classrooms_enrolled") })).toBeVisible();

  const roleGroup = page.getByRole("group", { name: uiText("rail_role_label") });
  await roleGroup.getByRole("button", { name: uiText("rail_role_teacher") }).click();
  await expect(page).toHaveURL(/\/classrooms\?view=teaching/);
  await expect(page.getByRole("heading", { name: uiText("classrooms_manage") })).toBeVisible();
  await expect(page.getByRole("link", { name: uiText("nav_classrooms_manage"), exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: uiText("room_my_reports"), exact: true })).toBeHidden();

  await roleGroup.getByRole("button", { name: uiText("rail_role_student") }).click();
  await expect(page).toHaveURL(/\/classrooms\?view=enrolled/);
  await page.getByRole("link", { name: uiText("room_my_reports"), exact: true }).click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(page.getByRole("heading", { name: uiText("room_my_reports") })).toBeVisible();

  await page.getByRole("button", { name: student.account.name }).click();
  const popup = page.getByRole("dialog", { name: uiText("account_title") });
  await expect(popup.getByRole("link", { name: new RegExp(uiText("settings_title")) })).toBeVisible();
  await expect(popup.getByRole("button", { name: uiText("notify_bell") })).toBeVisible();
  await expect(popup.getByRole("button", { name: uiText("sound_on") })).toBeVisible();
  await expect(popup.getByRole("button", { name: uiText("theme_toggle") })).toBeVisible();
  await expect(popup.getByRole("button", { name: uiText("account_logout") })).toBeVisible();

  await closeSession(student);
});

test("first-run tour appears once and skipping persists across reloads (#489)", async ({ browser, request }) => {
  const student = await openSessionAsEmail(browser, request, "student-c@socrates.tw", "/classrooms", {
    localStorage: { theme: "light" },
    preferences: { theme: "light" },
  });
  await expect
    .poll(() => student.page.evaluate(() => localStorage.getItem("preferences-owner")))
    .toBe(student.account.id);
  const reset = await student.context.request.patch("/api/me/preferences", { data: { tourSeen: false } });
  expect([200, 201]).toContain(reset.status());
  await student.page.evaluate(() => localStorage.clear());
  await student.page.reload();
  await expect(student.page.getByText(uiText("tour_classrooms_body"))).toBeVisible({ timeout: 45_000 });
  await student.page.getByRole("button", { name: uiText("tour_skip") }).click();
  await expect(student.page.getByText(uiText("tour_classrooms_body"))).toBeHidden();
  await student.page.reload();
  await expect(student.page.getByText(uiText("tour_classrooms_body"))).toBeHidden();
  await expect(student.page.getByRole("heading", { name: uiText("classrooms_enrolled") })).toBeVisible();
  await closeSession(student);
});
