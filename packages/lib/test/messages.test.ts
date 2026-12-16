import { describe, expect, it } from "vitest";
import { ERROR_CODES, LANGUAGES, type Lang } from "@socrates/contract";
import { localize } from "../src/messages";
import { normalizeLang } from "../src/http";

describe("localize", () => {
  it("covers every error code in every contract language", () => {
    for (const code of ERROR_CODES) {
      for (const { lang } of LANGUAGES) {
        expect(localize(code, lang).length).toBeGreaterThan(0);
      }
    }
  });

  it("returns the requested language", () => {
    expect(localize("unauthorized", "zh")).toBe("請先登入。");
    expect(localize("unauthorized", "en")).toBe("Please sign in first.");
    expect(localize("unauthorized", "es")).toBe("Inicia sesión primero.");
    expect(localize("unauthorized", "ja")).toBe("先にサインインしてください。");
  });

  it("ignores vars when the template has no placeholders", () => {
    for (const code of ERROR_CODES) {
      expect(localize(code, "en", { anything: 42 })).toBe(localize(code, "en"));
    }
  });

  it("is a pure data lookup, independent of call order", () => {
    const first = localize("name_taken", "ja");
    localize("forbidden", "es");
    expect(localize("name_taken", "ja")).toBe(first);
  });
});

describe("normalizeLang", () => {
  const cases: Array<[string | undefined, Lang]> = [
    ["zh-TW,zh;q=0.9", "zh"],
    ["zh-Hant", "zh"],
    ["en-US,en;q=0.8", "en"],
    ["es-419", "es"],
    ["ja-JP,ja;q=0.9,en;q=0.5", "ja"],
    ["ja", "ja"],
    ["fr-FR", "zh"],
    [undefined, "zh"],
    ["", "zh"],
  ];
  for (const [header, expected] of cases) {
    it(`maps ${JSON.stringify(header)} to ${expected}`, () => {
      expect(normalizeLang(header)).toBe(expected);
    });
  }
});
