import { expect, test } from "@playwright/test";
import { uiText } from "./utils/i18n";
import { closeSession, openSessionAs } from "./utils/server";

async function holdToTalk(page: import("@playwright/test").Page): Promise<void> {
  const hold = page.getByRole("button", { name: uiText("dlg_hold_to_talk") });
  await expect(hold).toBeVisible({ timeout: 15_000 });
  const listeningHint = page.getByRole("paragraph").filter({ hasText: uiText("dlg_listening") });
  await hold.hover();
  await page.mouse.down();
  await expect(listeningHint).toBeVisible({ timeout: 20_000 });
  await page.mouse.up();
  await expect(listeningHint).toBeHidden({ timeout: 20_000 });
}

test("composer offers voice mode and returns to text (#462)", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/chat");
  const voiceModeButton = student.page.getByRole("button", { name: uiText("dlg_voice_mode") });
  await expect(voiceModeButton).toBeVisible();
  await voiceModeButton.click();
  const holdToTalkButton = student.page.getByRole("button", { name: uiText("dlg_hold_to_talk") });
  await expect(holdToTalkButton).toBeVisible({ timeout: 15_000 });
  await expect(student.page.getByRole("button", { name: uiText("dlg_text_mode") })).toBeVisible();
  await student.page.getByRole("button", { name: uiText("dlg_text_mode") }).click();
  await expect(student.page.getByRole("textbox", { name: uiText("chat_start_placeholder") })).toBeVisible();
  await closeSession(student);
});

test("dialogue voice mode captures the fake mic and releases it (#761, #462)", async ({
  browser,
  browserName,
  request,
}) => {
  test.skip(browserName === "webkit", "Headless Linux WebKit lacks fake mic capture");
  const student = await openSessionAs(browser, request, "student", "/chat");
  await student.page.getByRole("button", { name: uiText("dlg_voice_mode") }).click();
  await holdToTalk(student.page);
  await closeSession(student);
});

test("voice capture after a streamed reply reaches the listening state (#642, #488)", async ({
  browser,
  browserName,
  request,
}) => {
  test.skip(browserName === "webkit", "Headless Linux WebKit lacks fake mic capture");
  const student = await openSessionAs(browser, request, "student", "/chat");
  await student.page.getByLabel(uiText("chat_start_placeholder")).fill("朗讀中按住說話要能打斷。");
  await student.page.getByRole("button", { name: uiText("common_send") }).click();
  await expect(student.page.getByText(/提到/)).toBeVisible({ timeout: 30_000 });
  const voiceModeButton = student.page.getByRole("button", { name: uiText("dlg_voice_mode") });
  await expect(voiceModeButton).toBeVisible();
  await voiceModeButton.click();
  await holdToTalk(student.page);
  await closeSession(student);
});
