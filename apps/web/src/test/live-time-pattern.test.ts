import { expect, test } from "vitest";
import { uiText, uiTextPattern } from "../../e2e/utils/i18n";

for (const key of ["live_offline", "live_stale"] as const) {
  test(`the ${key} banner matches localized roster times only`, () => {
    const pattern = uiTextPattern(key);
    for (const hour of [0, 12, 23]) {
      const at = new Date(2026, 11, 16, hour, 45, 3);
      const time = at.toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      expect(uiText(key, { time })).toMatch(pattern);
    }
    for (const time of ["24:00:00", "invalid12:34:56", "", "undefined", "{time}", "08:30", "08:72:03", "23:59:60"]) {
      expect(uiText(key, { time })).not.toMatch(pattern);
    }
    for (const time of ["00:00:00", "23:59:59"]) expect(uiText(key, { time })).toMatch(pattern);
    const other = key === "live_offline" ? "live_stale" : "live_offline";
    expect(uiText(other, { time: "12:34:56" })).not.toMatch(pattern);
  });

  test(`the ${key} banner respects an explicit time`, () => {
    const pattern = uiTextPattern(key, { time: "12:34:56" });
    expect(uiText(key, { time: "12:34:56" })).toMatch(pattern);
    expect(uiText(key, { time: "12:34:57" })).not.toMatch(pattern);
  });
}

test("message patterns preserve generic wildcards and escape supplied values", () => {
  const pattern = uiTextPattern("live_page", { page: "1.+" });
  expect(uiText("live_page", { page: "1.+", total: 8 })).toMatch(pattern);
  expect(uiText("live_page", { page: 12, total: 8 })).not.toMatch(pattern);
  expect(uiText("live_page", { page: 2, total: 7 })).toMatch(uiTextPattern("live_page"));
});
