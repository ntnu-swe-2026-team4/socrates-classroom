import { describe, expect, test } from "vitest";
import {
  JOIN_CODE_ALPHABET,
  JOIN_CODE_LENGTH,
  freshJoinCodeFrom,
  joinCodeFromBytes,
  newJoinCode,
} from "../src/services/join-code";

const CODE_PATTERN = new RegExp(`^[${JOIN_CODE_ALPHABET}]{${JOIN_CODE_LENGTH}}$`);
const REJECT_FLOOR = 256 - (256 % JOIN_CODE_ALPHABET.length);

describe("join code generation", () => {
  test("uses a six-character readable alphabet without ambiguous glyphs", () => {
    expect(JOIN_CODE_LENGTH).toBe(6);
    for (const glyph of ["i", "l", "o", "0", "1"]) expect(JOIN_CODE_ALPHABET.includes(glyph)).toBe(false);
    for (const glyph of ["a", "z", "2", "9"]) expect(JOIN_CODE_ALPHABET.includes(glyph)).toBe(true);
  });

  test("skips bytes above the rejection floor and maps accepted bytes deterministically", () => {
    const bytes = [REJECT_FLOOR, 255, 1, 2, 3, 4, 5, 6, 7];
    let index = 0;
    const code = joinCodeFromBytes(() => bytes[index++] ?? 0);
    expect(code).toBe("bcdefg");
  });

  test("generates random codes inside the alphabet", () => {
    for (let sample = 0; sample < 200; sample += 1) expect(newJoinCode()).toMatch(CODE_PATTERN);
  });
});

describe("fresh join code uniqueness", () => {
  test("retries codes already used by classrooms and activities", async () => {
    const sequence = ["aaaaaa", "bbbbbb", "cccccc"];
    const taken = new Set(["aaaaaa", "bbbbbb"]);
    let cursor = 0;
    const code = await freshJoinCodeFrom(
      () => sequence[cursor++] ?? "dddddd",
      async (candidate) => taken.has(candidate),
    );
    expect(code).toBe("cccccc");
  });

  test("skips the classroom's own previous code during a reset", async () => {
    const sequence = ["cccccc", "dddddd"];
    let cursor = 0;
    const code = await freshJoinCodeFrom(
      () => sequence[cursor++] ?? "eeeeee",
      async () => false,
      "cccccc",
    );
    expect(code).toBe("dddddd");
  });

  test("fails when no fresh code can be found within the attempt budget", async () => {
    await expect(
      freshJoinCodeFrom(
        () => "aaaaaa",
        async () => true,
      ),
    ).rejects.toMatchObject({ code: "internal_error" });
  });
});
