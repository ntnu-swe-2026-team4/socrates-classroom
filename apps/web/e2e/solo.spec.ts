import { expect, test, type Page, type WebSocket } from "@playwright/test";
import { fauxReplyOf, sendAndAwaitReply } from "./utils/dialogue";
import { uiText, uiTextIn } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { closeSession, openSessionAs } from "./utils/server";

const GUEST_MESSAGE = "我認為應該拉桿，五條生命明顯多於一條。";

function watchDialogueFrames(page: Page): Promise<{ received(): number }> {
  return page
    .waitForEvent("websocket", (socket: WebSocket) => socket.url().includes("/agents/solo-chat/"))
    .then((socket) => {
      let received = 0;
      socket.on("framereceived", () => {
        received += 1;
      });
      return { received: () => received };
    });
}

test("guest trial streams a Socratic reply over WebSocket with at least 4 frames (#762)", async ({ page }) => {
  const frames = watchDialogueFrames(page);
  await page.goto("/try");
  const banner = page.getByRole("status").filter({ hasText: uiText("guest_trial_banner") });
  await expect(banner).toBeVisible();
  await expect(banner.getByRole("link", { name: uiText("guest_trial_login") })).toBeVisible();

  const counter = await frames;
  const before = counter.received();
  await sendAndAwaitReply(page, GUEST_MESSAGE);
  expect(counter.received() - before).toBeGreaterThanOrEqual(4);
});

test("guest trial language anchors the faux reply per request locale (#578)", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();
  await page.goto("/try");
  await expect(page.getByRole("status").filter({ hasText: uiTextIn("en", "guest_trial_banner") })).toBeVisible();
  const composer = page.getByRole("textbox", { name: uiTextIn("en", "dlg_input_placeholder") });
  await expect(composer).toBeEnabled();
  const message = "I would pull the lever to save the five.";
  await composer.fill(message);
  await composer.press("Enter");
  await expect(page.getByText(fauxReplyOf(message, "en"))).toBeVisible({ timeout: 30_000 });
  await context.close();
});

test("guest restart mints a fresh trial thread", async ({ page }) => {
  await page.goto("/try");
  await sendAndAwaitReply(page, GUEST_MESSAGE);
  await page.getByRole("button", { name: uiText("guest_trial_new") }).click();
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
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/chat");
  await expect(page).toHaveURL(/\/login/);
});
