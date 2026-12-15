import { expect, type Page, type WebSocket } from "@playwright/test";
import { parseWsRequest } from "@socrates/contract";
import { uiTextIn } from "./i18n";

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

interface SocketSource {
  on(event: "websocket", listener: (socket: WebSocket) => void): void;
}

export function watchDialogueFrames(page: SocketSource, message: string): FrameCounter {
  let active: WebSocket | undefined;
  let received = 0;
  page.on("websocket", (socket) => {
    if (!new URL(socket.url()).pathname.startsWith("/agents/solo-chat/")) return;
    socket.on("framesent", ({ payload }) => {
      if (typeof payload !== "string") return;
      const parsed = parseWsRequest(payload);
      if (!parsed.ok || parsed.request.method !== "submit") return;
      if (parsed.request.params.input === message) {
        active = socket;
        received = 0;
      } else if (socket === active) {
        active = undefined;
      }
    });
    socket.on("framereceived", () => {
      if (socket === active) received += 1;
    });
  });
  return { received: () => received };
}
