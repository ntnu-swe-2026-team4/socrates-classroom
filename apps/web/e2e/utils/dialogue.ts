import { Buffer } from "node:buffer";
import { expect, type Page, type WebSocket } from "@playwright/test";
import { parseWsRequest } from "@socrates/contract";
import { uiTextIn } from "./i18n";

export function fauxReplyOf(message: string, locale: "zh-TW" | "en" = "zh-TW"): string {
  const input = message.trim();
  return locale === "en"
    ? `You said "${input}". What is your first judgment, and why?`
    : `你提到「${input}」。先別急著找標準答案——你的直覺判斷是什麼？為什麼？`;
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

function submittedInput(payload: string): string | undefined {
  const parsed = parseWsRequest(payload);
  return parsed.ok && parsed.request.method === "submit" ? parsed.request.params.input : undefined;
}

export function watchDialogueFrames(
  page: SocketSource,
  message: string,
  browserName: "chromium" | "firefox" | "webkit",
): FrameCounter {
  const expected = message.trim();
  let active: WebSocket | undefined;
  let received = 0;
  page.on("websocket", (socket) => {
    if (!new URL(socket.url()).pathname.startsWith("/agents/solo-chat/")) return;
    socket.on("framesent", ({ payload }) => {
      if (typeof payload !== "string") return;
      let input = submittedInput(payload);
      if (browserName === "firefox" && input !== expected) {
        const decoded = Buffer.from(payload, "latin1").toString("utf8");
        if (decoded !== payload && Buffer.from(decoded, "utf8").toString("latin1") === payload) {
          input = submittedInput(decoded) ?? input;
        }
      }
      if (input === undefined) return;
      if (input === expected) {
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
