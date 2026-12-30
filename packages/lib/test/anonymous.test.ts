import { describe, expect, it } from "vitest";
import {
  ANONYMOUS_ACCOUNT_TTL_DAYS,
  ANONYMOUS_ACCOUNT_TTL_MS,
  anonymousExpiresAt,
  anonymousNameOf,
} from "../src/anonymous";

describe("anonymous account primitives", () => {
  it("uses a seven-day TTL constant and derives expiry timestamps from it", () => {
    expect(ANONYMOUS_ACCOUNT_TTL_DAYS).toBe(7);
    expect(ANONYMOUS_ACCOUNT_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
    const now = 1_800_000_000_000;
    expect(anonymousExpiresAt(now)).toBe(now + ANONYMOUS_ACCOUNT_TTL_MS);
  });

  it("provides a localized display name for every supported language", () => {
    expect(anonymousNameOf("zh")).toBe("訪客");
    expect(anonymousNameOf("en")).toBe("Guest");
    expect(anonymousNameOf("es")).toBe("Invitado");
    expect(anonymousNameOf("ja")).toBe("ゲスト");
  });
});
