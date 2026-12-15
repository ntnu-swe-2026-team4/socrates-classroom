import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { byCodeUnit } from "@socrates/contract";
import { dictionaries, documentTitle, locales, setLocale, translate } from "@/i18n";

describe("i18n", () => {
  it.each(locales)("#572: provides the visible moderation controls and the target name in %s", (locale) => {
    for (const action of ["ban_create", "ban_lift", "mute_create"] as const) {
      const label = translate(locale, `${action}_named`, { name: "Jo" });
      expect(label).toContain(translate(locale, action));
      expect(label).toContain("Jo");
    }
  });

  it("every locale exposes the identical key set", async () => {
    const keys = Object.keys(dictionaries["zh-TW"]).sort(byCodeUnit);
    expect(keys.length).toBeGreaterThan(100);
    for (const locale of ["en", "es"] as const) {
      expect(Object.keys(dictionaries[locale]).sort(byCodeUnit)).toEqual(keys);
    }
  });

  it("substitutes {n} style placeholders", () => {
    expect(translate("zh-TW", "report_turn_ref", { turns: 3 })).toContain("3");
  });

  it("returns zh-TW text for the zh-TW locale", () => {
    expect(translate("zh-TW", "common_send")).toBe("送出");
  });

  it("syncs the document title and lang with the locale", () => {
    expect(document.title).toBe(documentTitle(locales.find((l) => l === document.documentElement.lang) ?? "zh-TW"));
    expect(locales.map(documentTitle)).toEqual([
      "Enji · 蘇格拉底式對話教室",
      "Enji · Socratic Dialogue Classroom",
      "Enji · Aula de diálogo socrático",
    ]);
    for (const locale of locales) {
      setLocale(locale);
      expect(document.documentElement.lang).toBe(locale);
      expect(document.title).toBe(documentTitle(locale));
    }
  });

  it("keeps the static HTML title equal to the zh-TW title", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain(`<title>${documentTitle("zh-TW")}</title>`);
  });
});
