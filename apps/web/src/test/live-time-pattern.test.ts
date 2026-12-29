import { expect, test } from "vitest";
import { clockPattern, locales, uiText, uiTextIn, uiTextPattern } from "../../e2e/utils/i18n";

for (const key of ["live_offline", "live_stale"] as const) {
  test.each(locales)(`the ${key} banner matches localized roster times only in %s`, (locale) => {
    const pattern = uiTextPattern(key, { time: clockPattern(locale) }, locale);
    for (const hour of [0, 12, 23]) {
      const at = new Date(2026, 11, 16, hour, 45, 3);
      const time = at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      expect(uiTextIn(locale, key, { time })).toMatch(pattern);
    }
    for (const time of ["24:00:00", "invalid12:34:56", "", "undefined", "{time}", "08:30", "08:72:03", "23:59:60"]) {
      expect(uiTextIn(locale, key, { time })).not.toMatch(pattern);
    }
    for (const time of ["00:00:00", "23:59:59"]) expect(uiTextIn(locale, key, { time })).toMatch(pattern);
    if (locale === "zh-TW") {
      expect(uiText(key, { time: "上午 08:30:00" })).toMatch(pattern);
      expect(uiText(key, { time: "下午23:00:00" })).not.toMatch(pattern);
    }
    const other = key === "live_offline" ? "live_stale" : "live_offline";
    expect(uiTextIn(locale, other, { time: "12:34:56" })).not.toMatch(pattern);
  });

  test(`the ${key} banner respects an explicit time`, () => {
    const pattern = uiTextPattern(key, { time: "12:34:56" });
    expect(uiText(key, { time: "12:34:56" })).toMatch(pattern);
    expect(uiText(key, { time: "12:34:57" })).not.toMatch(pattern);
  });

  test(`the caller chooses how to match ${key} placeholders`, () => {
    const custom = uiTextPattern(key, { time: /noon|midnight/ });
    expect(uiText(key, { time: "noon" })).toMatch(custom);
    expect(uiText(key, { time: "midnight" })).toMatch(custom);
    expect("noon").not.toMatch(custom);
    expect(uiText(key, { time: "12:00:00" })).not.toMatch(custom);
    expect(uiText(key, { time: "custom" })).toMatch(uiTextPattern(key));
  });
}

test("message patterns preserve generic wildcards and escape supplied values", () => {
  const pattern = uiTextPattern("live_page", { page: "1.+" });
  expect(uiText("live_page", { page: "1.+", total: 8 })).toMatch(pattern);
  expect(uiText("live_page", { page: 12, total: 8 })).not.toMatch(pattern);
  expect(uiText("live_page", { page: 2, total: 7 })).toMatch(uiTextPattern("live_page"));
});

test("message patterns combine regex and literal placeholders in the localized order", () => {
  const pattern = uiTextPattern("live_page", { page: /1|2/, total: "3.+" }, "ja");
  expect(uiTextIn("ja", "live_page", { page: 2, total: "3.+" })).toMatch(pattern);
  expect(uiTextIn("ja", "live_page", { page: 3, total: "3.+" })).not.toMatch(pattern);
  expect(uiTextIn("ja", "live_page", { page: 1, total: 345 })).not.toMatch(pattern);
});

test("message patterns reject missing placeholders and unsupported regex flags", () => {
  expect(() => uiTextPattern("live_page", { time: /\d+/ })).toThrow(/time/);
  expect(() => uiTextPattern("live_page", { page: /next/i })).toThrow(/flags/);
});
