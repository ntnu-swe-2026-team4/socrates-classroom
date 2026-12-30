import { chooseInitialGuidance } from "./utils/guidance";
import { expect, test } from "@playwright/test";
import { SECURITY_HEADERS } from "@socrates/contract";
import { collectCspViolations } from "./utils/csp";
import { sendAndAwaitReply } from "./utils/dialogue";
import { uiText } from "./utils/i18n";
import { goto } from "./utils/navigate";

test("the built shell runs under the strict policy in a real browser with zero CSP violations (#739)", async ({
  page,
}) => {
  const watcher = collectCspViolations(page);

  const shell = await page.request.get("/");
  expect(shell.status()).toBe(200);
  expect(shell.headers()["content-security-policy"]).toBe(SECURITY_HEADERS["Content-Security-Policy"]);
  expect(shell.headers()["x-content-type-options"]).toBe("nosniff");
  expect(shell.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");

  await goto(page, "/");
  await expect(page.getByRole("img", { name: uiText("brand_name") })).toBeVisible();
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  expect(["light", "dark"]).toContain(theme);

  await goto(page, "/try");
  await chooseInitialGuidance(page);
  await sendAndAwaitReply(page, "我認為應該拉桿，五條生命明顯多於一條。");

  expect(watcher.violations()).toEqual([]);
});
