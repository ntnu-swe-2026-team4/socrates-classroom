import { describe, expect, it } from "vitest";
import { TEMP_PASSWORD_LENGTH, temporaryPassword, timingSafeEqual } from "../src/crypto";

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
