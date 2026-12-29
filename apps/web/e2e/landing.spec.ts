import { goto } from "./utils/navigate";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PREFERENCE_FLAG_KEYS } from "../src/lib/preferences.ts";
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
  const footerForm = page.locator("form[data-landing='join-code']");
  const codeInput = footerForm.getByRole("textbox", { name: uiText("join_code_label") });
  await expect(codeInput).toBeVisible();
  await codeInput.fill("demo-phil");
  await footerForm.getByRole("button", { name: uiText("login_code_go") }).click();
  await expect(page).toHaveURL(/\/join\/demo-phil$/);
});

test("header join-code entry navigates to the join page without scrolling (#746)", async ({ page }) => {
  await goto(page, "/");
  const headerCell = page.locator("[data-header-join]");
  const headerInput = page.getByRole("textbox", { name: uiText("landing_code_label") });
  await expect(headerInput).toBeVisible();
  await expect(headerInput).toHaveAttribute("placeholder", uiText("join_code_placeholder"));
  await expect(headerInput.locator("xpath=ancestor::header")).toBeVisible();
  await headerInput.fill("demo-phil");
  await headerCell.getByRole("button", { name: uiText("login_code_go") }).click();
  await expect(page).toHaveURL(/\/join\/demo-phil$/);
});

test("header join entry hands over to the trial and login links once the hero scrolls away (#746)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await goto(page, "/");
  const nav = page.getByRole("navigation");
  const language = nav.getByRole("button", { name: new RegExp(uiText("settings_lang")) });
  const tabTo = async (control: Locator) => {
    await page.keyboard.press("Tab");
    await expectVisibleFocus(page, control);
    const outerEdge = await control.evaluate((el) => {
      const style = getComputedStyle(el);
      return Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
    });
    expect(outerEdge).toBeLessThanOrEqual(0);
  };
  const headerInput = page.getByRole("textbox", { name: uiText("landing_code_label") });
  const headerTry = page.locator("[data-header-cta]").getByRole("link", { name: uiText("guest_try_short") });
  await expect(headerInput).toBeVisible();
  await expect(headerTry).toBeHidden();
  await language.focus();
  await page.keyboard.press("Enter");
  await tabTo(nav.getByRole("group").getByRole("button").first());
  await page.keyboard.press("Escape");
  await expect(language).toBeFocused();
  await tabTo(headerInput);
  await headerInput.fill("demo-phil");
  await tabTo(nav.getByRole("button", { name: uiText("login_code_go") }));

  await page.mouse.move(320, 400);
  await page.mouse.wheel(0, 2000);
  await expect(headerInput).toBeHidden();
  await expect(headerTry).toBeVisible();
  await language.focus();
  await tabTo(headerTry);
  await tabTo(nav.getByRole("link", { name: uiText("login_title") }));

  await page.mouse.wheel(0, -2000);
  await expect(headerTry).toBeHidden();
  await expect(headerInput).toBeVisible();
  await expect(headerInput).toHaveValue("demo-phil");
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

test("landing exposes the terms and privacy links before the guest trial", async ({ page }) => {
  await goto(page, "/");
  await expect(page.getByRole("link", { name: uiText("legal_terms_link") })).toBeVisible();
  await expect(page.getByRole("link", { name: uiText("legal_privacy_link") })).toBeVisible();
});

test("public terms and privacy pages open without an account and cross-link each other", async ({ page }) => {
  await goto(page, "/terms");
  await expect(page.getByRole("heading", { level: 1, name: uiText("legal_terms_link") })).toBeVisible();
  const privacyLink = page.getByRole("link", { name: uiText("legal_privacy_link") });
  await expect(privacyLink).toBeVisible();
  await privacyLink.click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { level: 1, name: uiText("legal_privacy_link") })).toBeVisible();
  await expect(page.getByRole("heading", { name: uiText("privacy_delete_title") })).toBeAttached();
  await expect(page.getByText(uiText("legal_effective", { date: "2026-12-14" }))).toBeVisible();
});

test("legal pages switch between all three locales in place", async ({ page }) => {
  await goto(page, "/privacy");
  for (const lang of LANGS) {
    await page.getByRole("button", { name: lang.label }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", lang.code);
    await expect(
      page.getByRole("heading", { level: 1, name: uiTextIn(lang.code, "legal_privacy_link") }),
    ).toBeVisible();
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

const VISIBLE_FOCUS = { style: "solid", width: "2px", transparent: false, inViewport: true };
const WCAG_NON_TEXT_CONTRAST_MIN = 3;

async function expectVisibleFocus(page: Page, control: Locator): Promise<void> {
  await expect(control).toBeFocused();
  await expect(control).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const el = document.activeElement;
        if (!(el instanceof HTMLElement)) return null;
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return {
          style: style.outlineStyle,
          width: style.outlineWidth,
          transparent: style.outlineColor === "transparent" || style.outlineColor === "rgba(0, 0, 0, 0)",
          inViewport:
            rect.width > 0 &&
            rect.height > 0 &&
            rect.top < window.innerHeight &&
            rect.bottom > 0 &&
            rect.left < window.innerWidth &&
            rect.right > 0,
        };
      }),
    )
    .toEqual(VISIBLE_FOCUS);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const rgb = (color: string): [number, number, number] | null => {
          const match = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,]+\/?[\s,]*([\d.]+%?))?\s*\)/.exec(color);
          if (!match) return null;
          const alpha = match[4];
          if (alpha?.endsWith("%") && Number(alpha.slice(0, -1)) < 100) return null;
          if (alpha && !alpha.endsWith("%") && Number(alpha) < 1) return null;
          return [Number(match[1]), Number(match[2]), Number(match[3])];
        };
        const luminance = ([r, g, b]: [number, number, number]): number => {
          const linear = (value: number) => {
            const srgb = value / 255;
            return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
        };
        const el = document.activeElement;
        if (!(el instanceof HTMLElement)) return null;
        const ring = rgb(getComputedStyle(el).outlineColor);
        if (!ring) return null;
        let node = Number.parseFloat(getComputedStyle(el).outlineOffset) < 0 ? el : el.parentElement;
        let surface: [number, number, number] | null = null;
        while (node instanceof HTMLElement && !surface) {
          surface = rgb(getComputedStyle(node).backgroundColor);
          node = node.parentElement;
        }
        if (!surface) return null;
        const ringLuminance = luminance(ring);
        const surfaceLuminance = luminance(surface);
        const [lighter, darker] =
          ringLuminance >= surfaceLuminance ? [ringLuminance, surfaceLuminance] : [surfaceLuminance, ringLuminance];
        return (lighter + 0.05) / (darker + 0.05);
      }),
    )
    .toBeGreaterThanOrEqual(WCAG_NON_TEXT_CONTRAST_MIN);
}

test("mobile sign-in precedes trial visually and by keyboard at both ends of the story (#997)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await goto(page, "/");
  for (const [login, trial] of [
    ["login", "try-guest"],
    ["cta-start", "cta-try"],
  ] as const) {
    const first = page.locator(`[data-landing='${login}']`);
    const second = page.locator(`[data-landing='${trial}']`);
    await first.focus();
    await page.keyboard.press("Tab");
    await expect(second).toBeFocused();
    const left = await first.boundingBox();
    const right = await second.boundingBox();
    if (!left || !right) throw new Error("missing landing action");
    expect(left.x + left.width).toBeLessThanOrEqual(right.x);
    expect(left.height).toBeGreaterThanOrEqual(48);
    expect(right.height).toBe(left.height);
  }
});

test("landing progress follows the visible story in both directions (#997)", async ({ page }) => {
  await goto(page, "/");
  const bar = page.locator("[data-bar]");
  for (const fraction of [0, 0.5, 1, 0]) {
    await bar.evaluate((element, position) => {
      const scroller = element.parentElement;
      if (!scroller) throw new Error("missing landing scroller");
      scroller.scrollTop = (scroller.scrollHeight - scroller.clientHeight) * position;
    }, fraction);
    await expect
      .poll(() => bar.evaluate((element) => element.getBoundingClientRect().width / element.clientWidth))
      .toBeCloseTo(fraction, 2);
  }
});

test("keyboard Tab reaches every landing end control with a visible focus ring (#748)", async ({ page }) => {
  await goto(page, "/");
  const ctaTry = page.locator("a[data-landing='cta-try']");
  const ctaStart = page.locator("button[data-landing='cta-start']");
  const ctaCode = page.locator("input[data-landing='cta-code']");
  const ctaGo = page.locator("button[data-landing='cta-go']");
  const ctaTerms = page.getByRole("link", { name: uiText("legal_terms_link") });
  const ctaPrivacy = page.getByRole("link", { name: uiText("legal_privacy_link") });
  const ctaGuide = page.getByRole("link", { name: uiText("nav_user_guide") });

  for (let stops = 0; stops < 100; stops++) {
    if (await ctaTry.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(ctaTry).toBeFocused();

  await expectVisibleFocus(page, ctaTry);
  await page.keyboard.press("Tab");
  await expectVisibleFocus(page, ctaStart);
  await page.keyboard.press("Tab");
  await expectVisibleFocus(page, ctaCode);
  await ctaCode.fill("demo-phil");
  await page.keyboard.press("Tab");
  await expectVisibleFocus(page, ctaGo);
  await page.keyboard.press("Tab");
  await expectVisibleFocus(page, ctaTerms);
  await page.keyboard.press("Tab");
  await expectVisibleFocus(page, ctaPrivacy);
  await page.keyboard.press("Tab");
  await expectVisibleFocus(page, ctaGuide);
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

test("landing sound toggle defaults to muted and persists the enabled choice (#128)", async ({ page }) => {
  await goto(page, "/");
  const toggle = page.locator("[data-sound-toggle='true']");
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-label", uiText("sound_on"));
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-label", uiText("sound_off"));
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), PREFERENCE_FLAG_KEYS.uxSound)).toBe("1");
  await goto(page, "/");
  await expect(page.locator("[data-sound-toggle='true']")).toHaveAttribute("aria-label", uiText("sound_off"));
});

test("landing sound toggle persists the muted choice back to storage (#128)", async ({ page }) => {
  await goto(page, "/");
  const toggle = page.locator("[data-sound-toggle='true']");
  await toggle.click();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-label", uiText("sound_on"));
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), PREFERENCE_FLAG_KEYS.uxSound)).toBe("0");
});
