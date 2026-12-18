import { describe, expect, it } from "vitest";
import { sha1Hex, TEMP_PASSWORD_LENGTH, temporaryPassword, timingSafeEqual } from "../src/crypto";

describe("temporaryPassword (admin pre-created accounts, #800)", () => {
  it("uses the default length and avoids ambiguous characters", () => {
    const password = temporaryPassword();
    expect(password).toHaveLength(TEMP_PASSWORD_LENGTH);
    expect(password).toMatch(/^[abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/);
  });

  it("honors an explicit length", () => {
    expect(temporaryPassword(8)).toHaveLength(8);
    expect(temporaryPassword(24)).toHaveLength(24);
  });

  it("draws from the whole alphabet and stays unique across draws", () => {
    const draws = new Set(Array.from({ length: 64 }, () => temporaryPassword()));
    expect(draws.size).toBe(64);
    const seen = new Set(Array.from(draws).join("").split(""));
    expect(seen.size).toBeGreaterThanOrEqual(40);
  });
});

describe("timingSafeEqual (constant-time secret comparison)", () => {
  it("equal true; unequal false; different lengths false", () => {
    expect(timingSafeEqual("abc123", "abc123")).toBe(true);
    expect(timingSafeEqual("abc123", "abc124")).toBe(false);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });
});

describe("sha1Hex (HIBP k-anonymity digest)", () => {
  it("matches SHA-1 over UTF-8 bytes, lowercase hex", async () => {
    expect(await sha1Hex("password")).toBe("5baa61e4c9b93f3f0682250b6cf8331b7ee68fd8");
    expect(await sha1Hex("密碼")).toBe("6e25cb2224f0e4ff014a51c38282f7b75988dc31");
  });
});
