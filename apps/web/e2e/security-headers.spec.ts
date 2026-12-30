import { chooseInitialGuidance } from "./utils/guidance";
import { expect, test } from "@playwright/test";
import { collectCspViolations, expectHardeningHeaders } from "./utils/csp";
import { goto } from "./utils/navigate";
import { sendAndAwaitReply } from "./utils/dialogue";
import { uiText } from "./utils/i18n";

test("SPA shell, API success, and API error responses carry the hardening headers (#739)", async ({ page }) => {
  const shell = await expectHardeningHeaders(page, "/");
  expect(shell.status()).toBe(200);
  expect(shell.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");

  const api = await expectHardeningHeaders(page, "/api/auth/providers");
  expect(api.status()).toBe(200);
  const apiScriptSrc = api.headers()["content-security-policy"]?.match(/script-src ([^;]+);/)?.[1];
  expect(apiScriptSrc).toBeDefined();
  expect(apiScriptSrc).not.toContain("unsafe-inline");

  const apiError = await page.request.get("/api/definitely-not-a-route");
  expect(apiError.status()).toBe(404);
  expect(apiError.headers()["x-content-type-options"]).toBe("nosniff");
  expect(apiError.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(apiError.headers()["content-security-policy"]).toBeTruthy();
});

test("landing loads and streams a guest dialogue with zero CSP violations (#739)", async ({ page }) => {
  const watcher = collectCspViolations(page);
  await goto(page, "/");
  await expect(page.getByRole("img", { name: uiText("brand_name") })).toBeVisible();

  await goto(page, "/try");
  await chooseInitialGuidance(page);
  await sendAndAwaitReply(page, "我認為應該拉桿，五條生命明顯多於一條。");

  expect(watcher.violations()).toEqual([]);
});
