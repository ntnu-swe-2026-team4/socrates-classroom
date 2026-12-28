import { describe, expect, it } from "vitest";
import { ERROR_CODES, LANGUAGES, PASSWORD_MAX, PASSWORD_MIN, type Lang } from "@socrates/contract";
import { localize, shellFailureHtml } from "../src/messages";
import { normalizeLang } from "../src/http";

describe("localize", () => {
  it("localizes the password rule codes with the contract rule values in every language", () => {
    const vars = { min: PASSWORD_MIN, max: PASSWORD_MAX };
    expect(localize("password_too_short", "zh", vars)).toBe(`密碼長度至少需要 ${PASSWORD_MIN} 個字元。`);
    expect(localize("password_too_short", "en", vars)).toBe(
      `The password must be at least ${PASSWORD_MIN} characters.`,
    );
    expect(localize("password_too_short", "es", vars)).toBe(
      `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`,
    );
    expect(localize("password_too_short", "ja", vars)).toBe(`パスワードは ${PASSWORD_MIN} 文字以上にしてください。`);
    expect(localize("password_too_long", "zh", vars)).toBe(`密碼長度最多 ${PASSWORD_MAX} 個字元。`);
    expect(localize("password_too_long", "en", vars)).toBe(`The password must be at most ${PASSWORD_MAX} characters.`);
    expect(localize("password_too_long", "es", vars)).toBe(
      `La contraseña debe tener como máximo ${PASSWORD_MAX} caracteres.`,
    );
    expect(localize("password_too_long", "ja", vars)).toBe(`パスワードは ${PASSWORD_MAX} 文字以内にしてください。`);
  });

  it("keeps placeholders visible when vars are missing", () => {
    expect(localize("password_too_short", "en", {})).toBe("The password must be at least {min} characters.");
  });

  it("covers every error code in every contract language", () => {
    for (const code of ERROR_CODES) {
      for (const { lang } of LANGUAGES) {
        expect(localize(code, lang).length, `${code}/${lang}`).toBeGreaterThan(0);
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

describe("shellFailureHtml", () => {
  it("renders the 503 shell copy in every contract language with the matching html lang", () => {
    for (const { lang, locale } of LANGUAGES) {
      const html = shellFailureHtml(lang);
      expect(html).toContain(`<html lang=${JSON.stringify(locale)}>`);
      expect(html).toContain("<title>");
      expect(html).not.toContain("undefined");
    }
  });

  it("uses localized copy for ja", () => {
    const html = shellFailureHtml("ja");
    expect(html).toContain("読み込み失敗");
    expect(html).toContain("ページを読み込めませんでした。再読み込みしてください。");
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
    ["zh-CN,zh;q=0.9,en;q=0.8", "zh"],
    ["zh, en;q=0.5", "zh"],
    ["zh-Hant, en;q=0.9", "zh"],
    ["en;q=0.1, ja;q=0.9", "ja"],
    ["de-DE,de;q=0.9", "de"],
    ["fr-FR,fr;q=0.9", "fr"],
    ["pt-BR,pt;q=0.9", "pt"],
    ["ko-KR,ko;q=0.9", "ko"],
    ["th-TH,th;q=0.9", "th"],
    ["it, ja;q=0.9", "ja"],
    ["it;q=0.8, en;q=0.5, ja;q=0.2", "en"],
    ["it-IT", "zh"],
    [undefined, "zh"],
    ["", "zh"],
  ];
  for (const [header, expected] of cases) {
    it(`maps ${JSON.stringify(header)} to ${expected}`, () => {
      expect(normalizeLang(header)).toBe(expected);
    });
  }
});
