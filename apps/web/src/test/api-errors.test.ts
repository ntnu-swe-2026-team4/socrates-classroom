import { byCodeUnit, ERROR_CODES } from "@socrates/contract";
import { expect, test } from "vitest";
import { API_ERROR_KEYS } from "@/api/errors";
import { dictionaries } from "@/i18n";

test("every ErrorCode maps to a dictionary key present in all three locales", () => {
  const codes = [...ERROR_CODES].sort(byCodeUnit);
  const mapped = Object.keys(API_ERROR_KEYS).sort(byCodeUnit);
  expect(mapped).toEqual(codes);
  for (const code of codes) {
    const key = API_ERROR_KEYS[code];
    for (const locale of ["zh-TW", "en", "es"] as const) {
      const text = dictionaries[locale][key];
      expect(`${code} -> ${locale}`, `${code} must map to a non-empty ${locale} message (${key})`).toBeTruthy();
      expect(typeof text === "string" && text.length > 0, `${key} is empty in ${locale}`).toBe(true);
    }
  }
});

test("API_ERROR_KEYS keys exist in the dictionary", () => {
  const zhKeys = Object.keys(dictionaries["zh-TW"]);
  const unknown = Object.values(API_ERROR_KEYS).filter((key) => !zhKeys.includes(key));
  expect(unknown).toEqual([]);
});
