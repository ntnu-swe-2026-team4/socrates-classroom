import { describe, expect, it } from "vitest";
import { timingSafeEqual } from "../src/crypto";

describe("timingSafeEqual (constant-time secret comparison)", () => {
  it("equal true; unequal false; different lengths false", () => {
    expect(timingSafeEqual("abc123", "abc123")).toBe(true);
    expect(timingSafeEqual("abc123", "abc124")).toBe(false);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });
});
