import { goto as navigate } from "./utils/navigate";
import { expect, test, type Page } from "@playwright/test";
import { chooseGuidance, fauxReplyOf, sendAndAwaitReply, watchDialogueFrames } from "./utils/dialogue";
import { locales, uiText, uiTextIn } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { closeSession, openSessionAs } from "./utils/server";

async function goto(page: Page, path: string) {
  await navigate(page, path);
  if (path !== "/try") return;
  await expect(page.getByRole("radio").first()).toBeVisible();
  const language = await page.locator("html").getAttribute("lang");
  const locale = locales.find((item) => item === language);
  if (!locale) throw new Error(`Unexpected guest trial locale ${language}`);
  await chooseGuidance(page, locale);
}

const GUEST_MESSAGE = "我認為應該拉桿，五條生命明顯多於一條。";

test("guest trial streams a Socratic reply over WebSocket with at least 4 frames (#762)", async ({ page }) => {
  const frames = watchDialogueFrames(page);
  await goto(page, "/try");
  const banner = page.getByRole("status").filter({ hasText: uiText("guest_trial_banner") });
  await expect(banner).toBeVisible();
  await expect(banner.getByRole("link", { name: uiText("guest_trial_login") })).toBeVisible();
  for (const key of ["chat_suggest_1", "chat_suggest_2", "chat_suggest_3"] as const) {
    await expect(page.getByRole("button", { name: uiText(key) })).toBeVisible();
  }

  const counter = await frames;
  const before = counter.received();
  await sendAndAwaitReply(page, GUEST_MESSAGE);
  expect(counter.received() - before).toBeGreaterThanOrEqual(4);
});

test("guest trial language anchors the faux reply per request locale (#578)", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();
  await goto(page, "/try");
  await expect(page.getByRole("status").filter({ hasText: uiTextIn("en", "guest_trial_banner") })).toBeVisible();
  const composer = page.getByRole("textbox", { name: uiTextIn("en", "dlg_input_placeholder") });
  await expect(composer).toBeEnabled();
  const message = "I would pull the lever to save the five.";
  await composer.fill(message);
  await composer.press("Enter");
  await expect(page.getByText(fauxReplyOf(message, "en"))).toBeVisible({ timeout: 30_000 });
  await context.close();
});

test("guest trial renders an svg diagram attached to the faux reply (#434)", async ({ page }) => {
  await goto(page, "/try");
  const composer = page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
  await expect(composer).toBeEnabled();
  await composer.fill("請畫一張示意圖");
  await composer.press("Enter");
  await expect(page.getByText("下面的示意圖對比兩種立場。")).toBeVisible({ timeout: 30_000 });
  const svg = page.getByRole("img", { name: "兩種立場的對比" });
  await expect(svg).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("```svg")).toHaveCount(0);
  const gradientId = await svg.locator("linearGradient").getAttribute("id");
  const markerId = await svg.locator("marker").getAttribute("id");
  const symbolId = await svg.locator("symbol").getAttribute("id");
  expect(gradientId).toBeTruthy();
  expect(markerId).toBeTruthy();
  expect(symbolId).toBeTruthy();
  expect(gradientId).not.toBe("faux-gradient");
  expect(markerId).not.toBe("faux-arrow");
  expect(symbolId).not.toBe("faux-node");
  await expect(svg.locator("rect[fill]").first()).toHaveAttribute("fill", `url(#${gradientId})`);
  await expect(svg.locator("line[marker-end]")).toHaveAttribute("marker-end", `url(#${markerId})`);
  await expect(svg.locator("use")).toHaveAttribute("href", `#${symbolId}`);
});

test("guest can start with a keyboard-selected discussion prompt (#805)", async ({ page }) => {
  await goto(page, "/try");
  const prompts = page.getByRole("group", { name: uiText("admin_topic_prompts") });
  await expect(prompts.getByRole("button")).toHaveCount(3);
  const question = uiText("chat_suggest_2");
  const choice = prompts.getByRole("button", { name: question });
  await expect(choice).toBeEnabled();
  await choice.press("Enter");
  await expect(page.getByText(fauxReplyOf(question))).toBeVisible({ timeout: 30_000 });
  await expect(prompts).toHaveCount(0);
  await expect(page.getByText(question, { exact: true })).toHaveCount(1);
});

test("guest restart mints a fresh trial thread", async ({ page }) => {
  await goto(page, "/try");
  await sendAndAwaitReply(page, GUEST_MESSAGE);
  await page.reload();
  await expect(page.getByText(fauxReplyOf(GUEST_MESSAGE))).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
  await page.getByRole("button", { name: uiText("guest_trial_new") }).click();
  await expect(page.getByRole("button", { name: uiText("guidance_start") })).toBeDisabled();
  await page.getByRole("radio", { name: uiText("guidance_evaluativist_label") }).check();
  await page.getByRole("button", { name: uiText("guidance_start") }).click();
  await expect(page.getByText(uiText("guest_trial_statement"))).toBeVisible();
  await expect(page.getByText(fauxReplyOf(GUEST_MESSAGE))).toHaveCount(0);
});

test("student solo chat creates a titled thread and keeps the transcript across reloads (#707, #778)", async ({
  browser,
  request,
}) => {
  const student = await openSessionAs(browser, request, "student", "/chat");
  const question = `越努力越幸運嗎？${uniqueName("solo")}`;
  await student.page.getByLabel(uiText("chat_start_placeholder")).fill(question);
  await student.page.getByRole("button", { name: uiText("common_send") }).click();
  await expect(student.page.getByText(fauxReplyOf(question))).toBeVisible({ timeout: 30_000 });
  await student.page.reload();
  await expect(student.page.getByRole("heading", { name: question })).toBeVisible();
  await expect(student.page.getByText(fauxReplyOf(question))).toBeVisible({ timeout: 15_000 });
  await closeSession(student);
});

test("multi-turn solo dialogue appends the next Socratic exchange", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/chat");
  const first = `自由等於不受限制嗎？${uniqueName("turn")}`;
  await student.page.getByLabel(uiText("chat_start_placeholder")).fill(first);
  await student.page.getByRole("button", { name: uiText("common_send") }).click();
  await expect(student.page.getByText(fauxReplyOf(first))).toBeVisible({ timeout: 30_000 });
  const second = "我覺得自由需要法律保障。";
  await sendAndAwaitReply(student.page, second);
  await expect(student.page.getByText(fauxReplyOf(first))).toBeVisible();
  await expect(student.page.getByText(fauxReplyOf(second))).toBeVisible();
  await closeSession(student);
});

test("sidebar groups the solo thread and rename persists", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/chat");
  const question = `朋友犯錯該不該檢舉？${uniqueName("side")}`;
  await student.page.getByLabel(uiText("chat_start_placeholder")).fill(question);
  await student.page.getByRole("button", { name: uiText("common_send") }).click();
  await expect(student.page.getByText(fauxReplyOf(question))).toBeVisible({ timeout: 30_000 });
  await student.page
    .getByRole("button", { name: uiText("chat_rename") })
    .first()
    .click();
  const renamed = `${question}（重命名）`;
  await student.page.getByRole("textbox", { name: uiText("chat_rename") }).fill(renamed);
  await student.page.getByRole("button", { name: uiText("common_save") }).click();
  await expect(student.page.getByRole("heading", { name: renamed })).toBeVisible();
  await student.page.reload();
  await expect(student.page.getByRole("heading", { name: renamed })).toBeVisible();
  await closeSession(student);
});

test("guest cannot open protected apps: platform-only BYOK guardrail bounces to login (#762)", async ({ page }) => {
  await goto(page, "/settings");
  await expect(page).toHaveURL(/\/login/);
  await goto(page, "/chat");
  await expect(page).toHaveURL(/\/login/);
});
