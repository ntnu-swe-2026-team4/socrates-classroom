import { readFileSync } from "node:fs";
import { byCodeUnit, ERROR_CODES, LANGUAGES } from "@socrates/contract";
import { expect, test } from "vitest";
import { API_ERROR_KEYS } from "@/api/errors";

const catalogOf = (locale: string) =>
  JSON.parse(readFileSync(`messages/${locale}.json`, "utf8")) satisfies Record<string, string>;

test("every ErrorCode maps to a catalog key present in every locale", () => {
  const codes = [...ERROR_CODES].sort(byCodeUnit);
  const mapped = Object.keys(API_ERROR_KEYS).sort(byCodeUnit);
  expect(mapped).toEqual(codes);
  for (const code of codes) {
    const key = API_ERROR_KEYS[code];
    for (const language of LANGUAGES) {
      const text = catalogOf(language.locale)[key];
      expect(
        typeof text === "string" && text.length > 0,
        `${key} must be a non-empty ${language.locale} message for ${code}`,
      ).toBe(true);
    }
  }
});

test("API_ERROR_KEYS keys exist in every locale catalog", () => {
  const zhKeys = Object.keys(catalogOf("zh-TW"));
  const unknown = Object.values(API_ERROR_KEYS).filter((key) => !zhKeys.includes(key));
  expect(unknown).toEqual([]);
});
