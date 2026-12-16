import { goto } from "./utils/navigate";
import { expect, test, type Page } from "@playwright/test";
import { LANGS, translate, type Locale } from "../src/i18n/index.ts";
import { LANG_SHORT, locales, uiText, uiTextIn } from "./utils/i18n";

async function openLanguageMenu(page: Page): Promise<void> {
  const current = await page.locator("html").getAttribute("lang");
  const found = locales.find((entry) => entry === current);
  const locale: Locale = found ?? "zh-TW";
  await page.getByRole("button", { name: new RegExp(translate(locale, "settings_lang")) }).click();
}

async function pickLanguage(page: Page, lang: (typeof LANGS)[number]): Promise<void> {
  await openLanguageMenu(page);
  await page.getByRole("button", { name: `${lang.label} · ${LANG_SHORT[lang.code]}`, exact: true }).click();
}

async function assertNoHorizontalOverflow(page: Page, viewportWidth: number): Promise<void> {
  await page.setViewportSize({ width: viewportWidth, height: 800 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewportWidth);
}

test("landing tells the story and routes guests to the trial", async ({ page }) => {
  await goto(page, "/");
  await expect(page.getByRole("img", { name: uiText("brand_name") })).toBeVisible();
  const tryLink = page.locator("a[data-landing='try-guest']");
  await expect(tryLink).toBeVisible();
  const loginLink = page.locator("a[data-landing='login']");
  await expect(loginLink).toBeVisible();
  await expect(page.getByText(uiText("comic_1"))).toBeAttached();
  await expect(page.getByText(uiText("comic_8_quote"))).toBeAttached();
  await tryLink.click();
  await expect(page).toHaveURL(/\/try$/);
});

test("landing join-code box navigates to the join page", async ({ page }) => {
  await goto(page, "/");
  const codeInput = page.getByLabel(uiText("join_code_label"));
  await codeInput.scrollIntoViewIfNeeded();
  await expect(codeInput).toBeVisible();
  await codeInput.fill("demo-phil");
  await page.getByRole("button", { name: uiText("login_code_go") }).click();
  await expect(page).toHaveURL(/\/join\/demo-phil$/);
});

test("browser language order respects Traditional Chinese before Japanese (#786)", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "languages", { configurable: true, value: ["zh-Hant", "ja-JP"] });
  });
  await goto(page, "/login");
  await expect(page.getByLabel(uiText("login_email"))).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
});

test("language switch updates html lang, document title, and story copy in every locale", async ({ page }) => {
  await goto(page, "/");
  for (const lang of LANGS) {
    await pickLanguage(page, lang);
    await expect(page.locator("html")).toHaveAttribute("lang", lang.code);
    await expect(page).toHaveTitle(`${uiTextIn(lang.code, "brand_name")} · ${uiTextIn(lang.code, "app_sub")}`);
    await expect(page.getByText(uiTextIn(lang.code, "comic_1"))).toBeAttached();
    for (const action of ["comic_hold", "comic_spin"] as const) {
      const name = uiTextIn(lang.code, `${action}_label`);
      await expect(page.getByRole("button", { name, exact: true })).toHaveText(uiTextIn(lang.code, action));
    }
  }
});

test("switching locale on login preserves unsent input and persists the selected language (#786)", async ({ page }) => {
  await goto(page, "/login");
  const draft = "unsent@example.com";
  await page.getByLabel(uiText("login_email")).fill(draft);
  for (const lang of LANGS) {
    await page.getByRole("button", { name: `${lang.label} · ${lang.short}`, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", lang.code);
    await expect(page.getByLabel(uiTextIn(lang.code, "login_email"))).toHaveValue(draft);
  }
  const last = LANGS.at(-1);
  if (!last) throw new Error("missing configured locale");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", last.code);
  await expect(page.getByLabel(uiTextIn(last.code, "login_email"))).toBeVisible();
});

test("landing has zero horizontal overflow at 390px (#809)", async ({ page }) => {
  await goto(page, "/");
  await assertNoHorizontalOverflow(page, 390);
});

test("login page has zero horizontal overflow at 390px (#809)", async ({ page }) => {
  await goto(page, "/login");
  await expect(page.getByRole("button", { name: uiText("login_code_go") })).toBeVisible();
  await assertNoHorizontalOverflow(page, 390);
});

test("hero CTAs stay inside the 390px viewport (#809)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await goto(page, "/");
  const heroCta = page.locator("a[data-landing='try-guest']");
  await expect(heroCta).toBeVisible();
  const box = await heroCta.boundingBox();
  if (!box) throw new Error("hero CTA rendered without a bounding box");
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
});

test("every locale keeps the guest trial copy on the landing end panel", async ({ page }) => {
  await goto(page, "/");
  for (const locale of locales) {
    const lang = LANGS.find((entry) => entry.code === locale);
    if (!lang) throw new Error(`no LANGS entry for ${locale}`);
    await pickLanguage(page, lang);
    await expect(page.getByText(uiTextIn(locale, "story_end_title"))).toBeVisible();
  }
});
