import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { setLocale } from "@/i18n";

afterEach(cleanup);

test("a failed topic translation explains the reason and the next action", () => {
  setLocale("en");
  render(<TopicTranslationNotice status="failed" />);
  expect(
    screen.getByText(
      "Translation failed because the model returned an unusable translation or the AI service was unavailable.",
    ),
  ).toBeTruthy();
  expect(
    screen.getByText("Reopen the topic to retry; the original text is shown until a translation succeeds."),
  ).toBeTruthy();
});

test("a failed topic translation is localized in zh-TW", () => {
  setLocale("zh-TW");
  render(<TopicTranslationNotice status="failed" />);
  expect(screen.getByText("翻譯失敗，因為模型回傳了無法使用的譯文或 AI 服務暫時無法使用。")).toBeTruthy();
  expect(screen.getByText("重新開啟主題即可重試；翻譯成功前會先顯示原文。")).toBeTruthy();
});
