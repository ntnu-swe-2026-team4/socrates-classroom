import { describe, expect, it } from "vitest";
import { sha1Hex, timingSafeEqual } from "../src/crypto";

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
