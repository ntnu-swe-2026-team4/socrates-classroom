import { goto } from "./utils/navigate";
import { expect, test } from "@playwright/test";
import { fauxReplyOf, sendAndAwaitReply, watchDialogueFrames } from "./utils/dialogue";
import { uiText, uiTextIn } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { closeSession, openSessionAs } from "./utils/server";

const GUEST_MESSAGE = "我認為應該拉桿，五條生命明顯多於一條。";

test("guest trial streams a Socratic reply over WebSocket with at least 4 frames (#762)", async ({
  page,
  browserName,
}) => {
  const counter = watchDialogueFrames(page, GUEST_MESSAGE, browserName);
  await goto(page, "/try");
  const banner = page.getByRole("status").filter({ hasText: uiText("guest_trial_banner") });
  await expect(banner).toBeVisible();
  await expect(banner.getByRole("link", { name: uiText("guest_trial_login") })).toBeVisible();
  await expect(page.getByText(uiText("chat_suggest_1"))).toBeVisible();
  await expect(page.getByRole("button", { name: uiText("chat_suggest_1") })).toHaveCount(0);
  await expect(page.getByRole("button", { name: uiText("dlg_another_question") })).toBeVisible();

  await sendAndAwaitReply(page, GUEST_MESSAGE);
  expect(counter.received()).toBeGreaterThanOrEqual(4);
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

for (const { tag, locale, question, reply } of [
  {
    tag: "ja-JP",
    locale: "ja",
    question: "正義とは何ですか？",
    reply: "直感ではどう判断しますか？その理由は何ですか？",
  },
  { tag: "es-AR", locale: "es", question: "¿Qué es la justicia?", reply: "¿Cuál es tu primera impresión y por qué?" },
] as const) {
  test(`guest dialogue answers in ${locale} after connecting (#786)`, async ({ browser }) => {
    const context = await browser.newContext({ locale: tag });
    try {
      const page = await context.newPage();
      const connected = page.waitForEvent("websocket", (socket) =>
        new URL(socket.url()).pathname.includes("/agents/solo-chat/"),
      );
      await goto(page, "/try");
      const socket = await connected;
      expect(new URL(socket.url()).searchParams.get("lang")).toBe(locale);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      const composer = page.getByRole("textbox", { name: uiTextIn(locale, "dlg_input_placeholder") });
      await expect(composer).toBeEnabled();
      await composer.fill(question);
      await composer.press("Enter");
      await expect(page.getByText(reply)).toBeVisible({ timeout: 30_000 });
    } finally {
      await context.close();
    }
  });
}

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

test("guest trial renders a transparent svg diagram on a light surface in dark mode (#1026)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(() => {
    window.localStorage.setItem("theme", "dark");
  });
  await goto(page, "/try");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const composer = page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
  await expect(composer).toBeEnabled();
  await composer.fill("請畫一張示意圖");
  await composer.press("Enter");
  const svg = page.getByRole("img", { name: "兩種立場的對比" });
  await expect(svg).toBeVisible({ timeout: 30_000 });
  const surface = await svg.evaluate((element) => {
    const parent = element.parentElement;
    if (!parent) return null;
    const style = getComputedStyle(parent);
    return { backgroundColor: style.backgroundColor, color: style.color };
  });
  expect(surface?.backgroundColor).toBe("rgb(255, 255, 255)");
  expect(surface?.color).toBe("rgb(11, 11, 11)");
  const bodyBackground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBackground).not.toBe("rgb(255, 255, 255)");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(overflow).toBe(false);
});

test("guest restart mints a fresh trial thread", async ({ page }) => {
  await goto(page, "/try");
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
  await goto(page, "/settings");
  await expect(page).toHaveURL(/\/login/);
  await goto(page, "/chat");
  await expect(page).toHaveURL(/\/login/);
});

test("an ended solo discussion can produce a personal report (#1021)", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/chat");
  const question = `朋友之間要守約嗎，我說完了 ${uniqueName("report")}`;
  await student.page.getByLabel(uiText("chat_start_placeholder")).fill(question);
  await student.page.getByRole("button", { name: uiText("common_send") }).click();
  await student.page.getByRole("button", { name: uiText("dlg_conclude") }).click();
  await student.page.getByRole("button", { name: uiText("solo_report_generate") }).click();

  await expect(student.page).toHaveURL(/\/chat\/[^/]+\/report$/);
  await expect(student.page.getByRole("heading", { name: uiText("solo_report_title") })).toBeVisible();
  await expect(student.page.getByRole("heading", { name: uiText("solo_report_question") })).toBeVisible({
    timeout: 30_000,
  });

  await student.page.getByRole("link", { name: uiText("solo_report_back") }).click();
  await student.page.getByRole("button", { name: uiText("solo_report_view") }).click();
  await expect(student.page.getByRole("heading", { name: uiText("solo_report_question") })).toBeVisible();

  await student.page.getByRole("link", { name: uiText("bg_tasks_title") }).click();
  await expect(student.page.getByText(uiText("bg_task_solo_report")).first()).toBeVisible();
  await student.page
    .getByRole("link", { name: uiText("classroom_view_report") })
    .first()
    .click();
  await expect(student.page).toHaveURL(/\/chat\/[^/]+\/report$/);
  await closeSession(student);
});
