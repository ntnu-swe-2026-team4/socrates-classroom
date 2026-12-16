import { describe, expect, it } from "vitest";
import { issueGuestSoloToken, lookupGuestSolo, issueSessionToken } from "../src/session";

const env = { AUTH_SECRET: "test-guest-secret-key" };

describe("guest solo session tokens", () => {
  it("issues and verifies a guest solo token", async () => {
    const { token, expiresAt } = await issueGuestSoloToken({ env }, "g_123", "solo_456");
    const parsed = await lookupGuestSolo({ env }, token);
    expect(parsed).toEqual({ guestId: "g_123", threadId: "solo_456", expiresAt });
    expect(expiresAt).toBeGreaterThan(Date.now());
  });

  it("rejects tampered, missing, or cross-purpose tokens", async () => {
    const { token } = await issueGuestSoloToken({ env }, "g_123", "solo_456");
    expect(await lookupGuestSolo({ env }, undefined)).toBeNull();
    expect(await lookupGuestSolo({ env }, `${token}x`)).toBeNull();
    expect(await lookupGuestSolo({ env: { AUTH_SECRET: "other-secret" } }, token)).toBeNull();

    const sessionToken = await issueSessionToken(
      { env },
      { id: "u_1", name: "User", isAdmin: false, emailVerified: true },
      1,
    );
    expect(await lookupGuestSolo({ env }, sessionToken)).toBeNull();
  });
});
