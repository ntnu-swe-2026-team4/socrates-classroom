import { describe, expect, it } from "vitest";
import { type MethodSetRow, emailMethodOf, unbindDecision } from "../src/identity-state";

function rowOf(overrides: Partial<MethodSetRow> = {}): MethodSetRow {
  return {
    email: "user@example.com",
    password_hash: "hash",
    email_verified_at: "2026-01-01T00:00:00Z",
    oauth_identities: 1,
    ...overrides,
  };
}

describe("emailMethodOf", () => {
  it("classifies a fully verified email login method", () => {
    expect(emailMethodOf(rowOf())).toEqual({ kind: "verified", email: "user@example.com" });
  });

  it("classifies a password row without verification as unverified", () => {
    expect(emailMethodOf(rowOf({ email_verified_at: null }))).toEqual({
      kind: "unverified",
      email: "user@example.com",
    });
  });

  it("classifies a missing email as none even with a password hash", () => {
    expect(emailMethodOf(rowOf({ email: null }))).toEqual({ kind: "none" });
  });

  it("classifies a missing password hash as none even with an email", () => {
    expect(emailMethodOf(rowOf({ password_hash: null }))).toEqual({ kind: "none" });
  });

  it("classifies a fully detached row as none", () => {
    expect(emailMethodOf(rowOf({ email: null, password_hash: null, email_verified_at: null }))).toEqual({
      kind: "none",
    });
  });
});

describe("unbindDecision", () => {
  describe("email method", () => {
    it("rejects unbinding when no email login method exists", () => {
      expect(unbindDecision(rowOf({ email: null, password_hash: null }), "email", true)).toEqual({
        kind: "identity_not_found",
      });
    });

    it("protects the last login method when no OAuth identity is bound", () => {
      expect(unbindDecision(rowOf({ oauth_identities: 0 }), "email", true)).toEqual({
        kind: "last_login_method",
      });
    });

    it("allows unbinding the email method once an OAuth identity exists", () => {
      expect(unbindDecision(rowOf({ oauth_identities: 1 }), "email", true)).toEqual({ kind: "allowed" });
      expect(unbindDecision(rowOf({ oauth_identities: 3 }), "email", true)).toEqual({ kind: "allowed" });
    });

    it("allows unbinding the email method even when it is unverified", () => {
      expect(unbindDecision(rowOf({ email_verified_at: null, oauth_identities: 1 }), "email", true)).toEqual({
        kind: "allowed",
      });
    });

    it("ignores providerBound for the email method", () => {
      expect(unbindDecision(rowOf(), "email", false)).toEqual({ kind: "allowed" });
    });
  });

  describe("OAuth provider method", () => {
    it("rejects unbinding an identity that is not bound", () => {
      expect(unbindDecision(rowOf({ oauth_identities: 1 }), "google", false)).toEqual({
        kind: "identity_not_found",
      });
    });

    it("allows unbinding when more than one OAuth identity is bound", () => {
      expect(unbindDecision(rowOf({ oauth_identities: 2 }), "google", true)).toEqual({ kind: "allowed" });
      expect(unbindDecision(rowOf({ oauth_identities: 2, email: null, password_hash: null }), "google", true)).toEqual({
        kind: "allowed",
      });
    });

    it("allows unbinding the last identity when a verified email login method remains", () => {
      expect(unbindDecision(rowOf({ oauth_identities: 1 }), "google", true)).toEqual({ kind: "allowed" });
    });

    it("protects the last verified login method when only an unverified email remains", () => {
      expect(unbindDecision(rowOf({ oauth_identities: 1, email_verified_at: null }), "google", true)).toEqual({
        kind: "last_verified_method",
      });
    });

    it("protects the last login method when no email login method remains", () => {
      expect(unbindDecision(rowOf({ oauth_identities: 1, email: null, password_hash: null }), "google", true)).toEqual({
        kind: "last_login_method",
      });
    });

    it("applies the same rules to every OAuth provider", () => {
      expect(unbindDecision(rowOf({ oauth_identities: 1, email_verified_at: null }), "facebook", true)).toEqual({
        kind: "last_verified_method",
      });
      expect(unbindDecision(rowOf({ oauth_identities: 2 }), "facebook", true)).toEqual({ kind: "allowed" });
    });
  });
});
