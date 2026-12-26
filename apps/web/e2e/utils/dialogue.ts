import { expect, type Page, type WebSocket } from "@playwright/test";
import { uiTextIn } from "./i18n";

export async function chooseGuidance(page: Page, locale: Parameters<typeof uiTextIn>[0] = "zh-TW") {
  const start = page.getByRole("button", { name: uiTextIn(locale, "guidance_start") });
  await expect(start).toBeDisabled();
  await page.getByRole("radio", { name: uiTextIn(locale, "guidance_multiplist_label") }).check();
  await start.click();
}

export function fauxReplyOf(message: string, locale: "zh-TW" | "en" = "zh-TW"): string {
  return locale === "en"
    ? `You said "${message}". What is your first judgment, and why?`
    : `你提到「${message}」。先別急著找標準答案——你的直覺判斷是什麼？為什麼？`;
}

export async function sendAndAwaitReply(page: Page, message: string, locale: "zh-TW" | "en" = "zh-TW"): Promise<void> {
  const composer = page.getByRole("textbox", { name: uiTextIn(locale, "dlg_input_placeholder") });
  await expect(composer).toBeEnabled();
  await composer.fill(message);
  await composer.press("Enter");
  await expect(page.getByText(fauxReplyOf(message, locale))).toBeVisible({ timeout: 30_000 });
}

export interface FrameCounter {
  received(): number;
}

export async function watchDialogueFrames(page: Page): Promise<FrameCounter> {
  const socket = await page.waitForEvent("websocket", (candidate: WebSocket) =>
    candidate.url().includes("/agents/solo-chat/"),
  );
  let received = 0;
  socket.on("framereceived", () => {
    received += 1;
  });
  return { received: () => received };
}
