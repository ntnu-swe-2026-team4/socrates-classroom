import { expect, type Page } from "@playwright/test";
import type { Locale } from "../../src/i18n/index.ts";
import { DEFAULT_LOCALE, uiTextIn } from "./i18n";

export async function chooseInitialGuidance(page: Page, locale: Locale = DEFAULT_LOCALE): Promise<void> {
  const choice = page.getByRole("group", { name: uiTextIn(locale, "guidance_title") });
  await choice.getByRole("radio", { name: uiTextIn(locale, "guidance_multiplist_label") }).check();
  await page.getByRole("button", { name: uiTextIn(locale, "guidance_continue"), exact: true }).click();
  await expect(choice).toHaveCount(0);
}
