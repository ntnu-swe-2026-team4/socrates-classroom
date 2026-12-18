import { describe, expect, it } from "vitest";
import { ERROR_CODES, PASSWORD_MAX, PASSWORD_MIN } from "@socrates/contract";
import { localize } from "../src/messages";

describe("messages", () => {
  it("localizes the password rule codes with the contract rule values in every language", () => {
    const vars = { min: PASSWORD_MIN, max: PASSWORD_MAX };
    expect(localize("password_too_short", "zh", vars)).toBe(`密碼長度至少需要 ${PASSWORD_MIN} 個字元。`);
    expect(localize("password_too_short", "en", vars)).toBe(
      `The password must be at least ${PASSWORD_MIN} characters.`,
    );
    expect(localize("password_too_short", "es", vars)).toBe(
      `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`,
    );
    expect(localize("password_too_long", "zh", vars)).toBe(`密碼長度最多 ${PASSWORD_MAX} 個字元。`);
    expect(localize("password_too_long", "en", vars)).toBe(`The password must be at most ${PASSWORD_MAX} characters.`);
    expect(localize("password_too_long", "es", vars)).toBe(
      `La contraseña debe tener como máximo ${PASSWORD_MAX} caracteres.`,
    );
  });

  it("keeps placeholders visible when vars are missing", () => {
    expect(localize("password_too_short", "en", {})).toBe("The password must be at least {min} characters.");
  });

  it("covers every error code in all three languages", () => {
    for (const code of ERROR_CODES) {
      for (const lang of ["zh", "en", "es"] as const) {
        expect(localize(code, lang).length, `${code}/${lang}`).toBeGreaterThan(0);
      }
    }
  });
});
