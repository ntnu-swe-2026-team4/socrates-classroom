import { goto } from "./utils/navigate";
import { expect, test } from "@playwright/test";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { closeSession, openSessionAs, openSessionAsEmail } from "./utils/server";

test("home greets the user with stat cards and recent chats", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/home");
  const question = `首頁題 ${uniqueName("home")}`;
  await student.page.getByRole("link", { name: uiText("home_start") }).click();
  await expect(student.page).toHaveURL(/\/chat$/);
  await student.page.getByLabel(uiText("chat_start_placeholder")).fill(question);
  await student.page.getByRole("button", { name: uiText("common_send") }).click();
  await expect(student.page.getByText(question).first()).toBeVisible({ timeout: 30_000 });
  await goto(student.page, "/home");
  await expect(student.page.getByText(uiText("home_stat_classrooms"))).toBeVisible();
  await expect(student.page.getByText(uiText("home_stat_chats"))).toBeVisible();
  await expect(student.page.getByText(uiText("home_recent_chats"))).toBeVisible();
  await expect(student.page.getByText(question).first()).toBeVisible();
  await closeSession(student);
});

test("first-run tour appears once and skipping persists across reloads (#489)", async ({ browser, request }) => {
  const student = await openSessionAsEmail(browser, request, "student-c@socrates.tw", "/home", {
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
  await expect(student.page.getByText(uiText("tour_home_body"))).toBeVisible({ timeout: 45_000 });
  await student.page.getByRole("button", { name: uiText("tour_skip") }).click();
  await expect(student.page.getByText(uiText("tour_home_body"))).toBeHidden();
  await student.page.reload();
  await expect(student.page.getByText(uiText("tour_home_body"))).toBeHidden();
  await expect(student.page.getByText(uiText("home_stat_classrooms"))).toBeVisible();
  await closeSession(student);
});
