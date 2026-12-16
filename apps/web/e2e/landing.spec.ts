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

test("language switch updates html lang, document title, and story copy in every locale", async ({ page }) => {
  await goto(page, "/");
  for (const lang of LANGS) {
    await pickLanguage(page, lang);
    await expect(page.locator("html")).toHaveAttribute("lang", lang.code);
    await expect(page).toHaveTitle(`${uiTextIn(lang.code, "brand_name")} · ${uiTextIn(lang.code, "app_sub")}`);
    await expect(page.getByText(uiTextIn(lang.code, "comic_1"))).toBeAttached();
  }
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

test("landing app icon links and manifest resolve as real assets (#107)", async ({ page, request }) => {
  await goto(page, "/");
  const iconHrefs = await page
    .locator("link[rel='icon']")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  const manifestHref = await page.locator("link[rel='manifest']").getAttribute("href");
  expect(iconHrefs).toEqual(["/favicon.ico", "/icons/app-icon.svg"]);
  expect(manifestHref).toBe("/manifest.webmanifest");

  for (const href of [...iconHrefs, manifestHref]) {
    const response = await request.get(new URL(href ?? "", page.url()).toString());
    expect(response.status(), `GET ${href}`).toBe(200);
  }
  const manifest = await (await request.get(new URL(manifestHref ?? "", page.url()).toString())).json();
  expect(manifest.short_name).toBe("Enji");
  expect(Array.isArray(manifest.icons)).toBe(true);
  expect(manifest.icons.length).toBeGreaterThan(0);
  for (const icon of manifest.icons) {
    const response = await request.get(new URL(icon.src, page.url()).toString());
    expect(response.status(), `GET ${icon.src}`).toBe(200);
  }
});
