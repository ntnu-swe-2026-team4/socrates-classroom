import { chooseInitialGuidance } from "./utils/guidance";
import { goto } from "./utils/navigate";
import { expect, test, type Page } from "@playwright/test";
import { uiText } from "./utils/i18n";

declare global {
  interface Window {
    __reflowNudges?: number;
  }
}

const LANDSCAPE = { width: 1024, height: 768 };
const PORTRAIT = { width: 768, height: 1024 };

const composer = (page: Page) => page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });

async function assertHealthyDialogueLayout(page: Page, viewport: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(viewport);
  await expect(composer(page)).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(viewport.width);
}

async function installReflowProbe(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__reflowNudges = 0;
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        const previous = mutation.oldValue ?? "";
        if (mutation.type === "attributes" && previous.includes("none"))
          window.__reflowNudges = (window.__reflowNudges ?? 0) + 1;
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style"],
      attributeOldValue: true,
    });
  });
}

const reflowNudgeCount = (page: Page) => page.evaluate(() => window.__reflowNudges ?? 0);

async function simulateStuckRotation(page: Page): Promise<void> {
  await page.evaluate(() => {
    Object.defineProperty(screen, "orientation", { value: { angle: 90 }, configurable: true });
    window.dispatchEvent(new Event("orientationchange"));
  });
}

async function clearOrientationStub(page: Page): Promise<void> {
  await page.evaluate(() => {
    Reflect.deleteProperty(screen, "orientation");
  });
}

test("dialogue layout recovers across landscape and portrait rotation with zero overflow (#450)", async ({ page }) => {
  await goto(page, "/try");
  await chooseInitialGuidance(page);
  await assertHealthyDialogueLayout(page, LANDSCAPE);
  await assertHealthyDialogueLayout(page, PORTRAIT);
  await assertHealthyDialogueLayout(page, LANDSCAPE);
  await expect(composer(page)).toBeEnabled();
});

test("stuck WebKit rotation nudges a bounded reflow and keeps the dialogue healthy (#450)", async ({ page }) => {
  await goto(page, "/try");
  await chooseInitialGuidance(page);
  await assertHealthyDialogueLayout(page, LANDSCAPE);

  await installReflowProbe(page);
  await simulateStuckRotation(page);
  await expect.poll(() => reflowNudgeCount(page), { timeout: 15_000 }).toBe(3);

  const boundedAt = Date.now();
  await expect.poll(() => Date.now() - boundedAt, { timeout: 4_000 }).toBeGreaterThanOrEqual(2_000);
  expect(await reflowNudgeCount(page)).toBe(3);

  await clearOrientationStub(page);
  await assertHealthyDialogueLayout(page, PORTRAIT);
  await assertHealthyDialogueLayout(page, LANDSCAPE);
  expect(await reflowNudgeCount(page)).toBe(3);
});
