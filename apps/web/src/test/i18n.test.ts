import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { byCodeUnit } from "@socrates/contract";
import { dictionaries, documentTitle, locales, setLocale, translate } from "@/i18n";

const placeholdersOf = (text: string): string[] =>
  [
    ...new Set(
      [...text.matchAll(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g)]
        .map((match) => match[1])
        .filter((name): name is string => !!name),
    ),
  ].sort(byCodeUnit);

describe("i18n", () => {
  it("every locale exposes the identical key set", async () => {
    const keys = Object.keys(dictionaries["zh-TW"]).sort(byCodeUnit);
    expect(keys.length).toBeGreaterThan(100);
    for (const locale of ["en", "es"] as const) {
      expect(Object.keys(dictionaries[locale]).sort(byCodeUnit)).toEqual(keys);
    }
  });

  it("every locale keeps the identical placeholder set for each key", () => {
    const reference = Object.entries(dictionaries["zh-TW"]).map(([key, text]) => [key, placeholdersOf(text)] as const);
    for (const locale of ["en", "es"] as const) {
      const localized = new Map<string, string[]>(
        Object.entries(dictionaries[locale]).map(([key, text]) => [key, placeholdersOf(text)]),
      );
      for (const [key, placeholders] of reference) {
        expect(localized.get(key), `${locale} ${key}`).toEqual(placeholders);
      }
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

  it("privacy and data-deletion copy points to the in-app deletion flow in every locale", () => {
    for (const locale of locales) {
      const privacy = translate(locale, "privacy_delete_body", { email: "privacy@g36maid.dev" });
      expect(privacy).toContain("/data-deletion");
      expect(privacy).not.toMatch(/開發中|in development|en desarrollo/);
      const contact = translate(locale, "datadeletion_contact_body", { email: "privacy@g36maid.dev" });
      expect(contact).toContain("privacy@g36maid.dev");
      expect(contact).not.toMatch(/管理管道|administration channels|canales de administración/);
    }
  });

  it("keeps the static HTML title equal to the zh-TW title", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain(`<title>${documentTitle("zh-TW")}</title>`);
  });
});
