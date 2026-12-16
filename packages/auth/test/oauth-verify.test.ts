import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GOOGLE_JWKS_URL, OAuthError, readOAuthPending, resetGoogleKeyCache, verifyGoogleIdToken } from "../src/oauth";
import {
  type FetchHandler,
  type RsaTestKey,
  generateRsaKey,
  jwksResponse,
  mintIdToken,
  stubFetch,
} from "./oauth-testkit";

const CLIENT_ID = "web-client-id";
const NONCE = "nonce-value";
const NOW = Date.parse("2026-03-01T12:00:00Z");
const nowSeconds = Math.floor(NOW / 1000);

function validClaims(): Record<string, unknown> {
  return {
    iss: "https://accounts.google.com",
    aud: CLIENT_ID,
    exp: nowSeconds + 300,
    iat: nowSeconds - 5,
    nonce: NONCE,
    sub: "google-sub-1",
    email: "Student@Example.COM",
    email_verified: true,
    name: "  Alice Chen  ",
  };
}

function jwksOf(...keys: RsaTestKey[]): FetchHandler {
  return (url) => {
    if (url !== GOOGLE_JWKS_URL) throw new Error(`unexpected fetch: ${url}`);
    return jwksResponse(keys);
  };
}

function expectOAuthFailed(promise: Promise<unknown>): Promise<unknown> {
  return expect(promise).rejects.toMatchObject({ code: "oauth_failed" });
}

async function expectOAuthUnverifiedEmail(promise: Promise<unknown>): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code: "oauth_email_unverified" });
}

describe("verifyGoogleIdToken", () => {
  let key: RsaTestKey;
  let otherKey: RsaTestKey;

  beforeAll(async () => {
    key = await generateRsaKey("kid-1");
    otherKey = await generateRsaKey("kid-2");
  });

  beforeEach(() => {
    resetGoogleKeyCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("verifies a freshly minted token and normalizes the profile", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: validClaims() });
    await expect(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW)).resolves.toEqual({
      subject: "google-sub-1",
      email: "student@example.com",
      name: "Alice Chen",
    });
  });

  it("accepts the alternate Google issuer", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), iss: "accounts.google.com" } });
    await expect(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW)).resolves.toMatchObject({
      subject: "google-sub-1",
    });
  });

  it("rejects tokens that are not three segments", async () => {
    stubFetch(jwksOf(key));
    await expectOAuthFailed(verifyGoogleIdToken("not-a-token", CLIENT_ID, NONCE, NOW));
    await expectOAuthFailed(verifyGoogleIdToken("a.b", CLIENT_ID, NONCE, NOW));
  });

  it("rejects undecodable header or payload segments", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: validClaims() });
    const [header, payload, signature] = token.split(".");
    await expectOAuthFailed(verifyGoogleIdToken("%%%.%%%.%%%", CLIENT_ID, NONCE, NOW));
    await expectOAuthFailed(verifyGoogleIdToken(`%%%.${payload}.${signature}`, CLIENT_ID, NONCE, NOW));
    await expectOAuthFailed(verifyGoogleIdToken(`${header}.%%%.${signature}`, CLIENT_ID, NONCE, NOW));
  });

  it("rejects a header or payload that does not decode to an object", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: validClaims() });
    const [, payload, signature] = token.split(".");
    const arrayHeader = btoa('["a"]').replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
    await expectOAuthFailed(verifyGoogleIdToken(`${arrayHeader}.${payload}.${signature}`, CLIENT_ID, NONCE, NOW));
    const scalarToken = await mintIdToken(key, { claims: 123 });
    await expectOAuthFailed(verifyGoogleIdToken(scalarToken, CLIENT_ID, NONCE, NOW));
  });

  it("rejects algorithm confusion without contacting the JWKS endpoint", async () => {
    const { calls } = stubFetch(jwksOf(key));
    const token = await mintIdToken(key, {
      header: { alg: "HS256", kid: key.kid },
      claims: validClaims(),
    });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
    expect(calls).toHaveLength(0);
  });

  it("rejects the none algorithm", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, {
      header: { alg: "none" },
      claims: validClaims(),
    });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects a header without kid", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, {
      header: { alg: "RS256" },
      claims: validClaims(),
    });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("refreshes the JWKS cache once for an unknown kid and still rejects", async () => {
    const { calls } = stubFetch(jwksOf(key));
    const token = await mintIdToken(otherKey, { claims: validClaims() });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
    expect(calls).toHaveLength(2);
  });

  it("rejects a token whose kid is published but signature is by another key", async () => {
    const { calls } = stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: validClaims(), signingKey: otherKey.privateKey });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
    expect(calls).toHaveLength(1);
  });

  it("does not refetch the JWKS when the kid is known", async () => {
    const { calls } = stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: validClaims() });
    await expect(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW)).resolves.toMatchObject({
      subject: "google-sub-1",
    });
    expect(calls).toHaveLength(1);
  });

  it("rejects a tampered payload", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: validClaims() });
    const [header, , signature] = token.split(".");
    const tamperedPayload = btoa(JSON.stringify({ ...validClaims(), sub: "attacker" }))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "");
    await expectOAuthFailed(verifyGoogleIdToken(`${header}.${tamperedPayload}.${signature}`, CLIENT_ID, NONCE, NOW));
  });

  it("rejects an unknown issuer", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), iss: "https://evil.example.com" } });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects a missing issuer", async () => {
    stubFetch(jwksOf(key));
    const claims = validClaims();
    delete claims.iss;
    const token = await mintIdToken(key, { claims });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects a foreign audience", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), aud: "other-client-id" } });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects an expired token", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), exp: nowSeconds - 61 } });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("accepts a token that is expired but within the clock skew", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), exp: nowSeconds - 59 } });
    await expect(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW)).resolves.toMatchObject({
      subject: "google-sub-1",
    });
  });

  it("rejects a token expiring exactly at the clock-skew boundary", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), exp: nowSeconds - 60 } });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects a token issued too far in the future", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), iat: nowSeconds + 61 } });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("accepts an issued-at time within the clock skew", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), iat: nowSeconds + 59 } });
    await expect(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW)).resolves.toMatchObject({
      subject: "google-sub-1",
    });
  });

  it("accepts an issued-at time exactly at the clock-skew boundary", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), iat: nowSeconds + 60 } });
    await expect(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW)).resolves.toMatchObject({
      subject: "google-sub-1",
    });
  });

  it("rejects a token without iat", async () => {
    stubFetch(jwksOf(key));
    const claims = validClaims();
    delete claims.iat;
    const token = await mintIdToken(key, { claims });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects a replayed nonce", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), nonce: "different-nonce" } });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects a token without a nonce", async () => {
    stubFetch(jwksOf(key));
    const claims = validClaims();
    delete claims.nonce;
    const token = await mintIdToken(key, { claims });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects a token without a subject", async () => {
    stubFetch(jwksOf(key));
    const claims = validClaims();
    delete claims.sub;
    const token = await mintIdToken(key, { claims });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects an empty subject", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), sub: "" } });
    await expectOAuthFailed(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects an unverified email with the dedicated error code", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), email_verified: false } });
    await expectOAuthUnverifiedEmail(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("rejects a missing email with the dedicated error code", async () => {
    stubFetch(jwksOf(key));
    const claims = validClaims();
    delete claims.email;
    const token = await mintIdToken(key, { claims });
    await expectOAuthUnverifiedEmail(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW));
  });

  it("propagates non-OAuthError failures thrown by JWKS fetch", async () => {
    stubFetch(() => {
      throw new Error("jwks endpoint down");
    });
    const token = await mintIdToken(key, { claims: validClaims() });
    await expect(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW)).rejects.toThrow("jwks endpoint down");
  });

  it("falls back to the email local part when the name is missing", async () => {
    stubFetch(jwksOf(key));
    const claims = validClaims();
    delete claims.name;
    const token = await mintIdToken(key, { claims });
    await expect(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW)).resolves.toMatchObject({
      name: "student",
    });
  });

  it("falls back to the email local part when the name is blank", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), name: "   " } });
    await expect(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW)).resolves.toMatchObject({
      name: "student",
    });
  });

  it("truncates an overlong name to 80 characters", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: { ...validClaims(), name: "a".repeat(120) } });
    await expect(verifyGoogleIdToken(token, CLIENT_ID, NONCE, NOW)).resolves.toMatchObject({
      name: "a".repeat(80),
    });
  });

  it("surfaces OAuthError instances with their code", async () => {
    stubFetch(jwksOf(key));
    const token = await mintIdToken(key, { claims: validClaims() });
    const error = await verifyGoogleIdToken(token, "wrong-client", NONCE, NOW).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(OAuthError);
    expect(error).toHaveProperty("code", "oauth_failed");
  });
});

describe("readOAuthPending", () => {
  const base = {
    provider: "google",
    state: "state-value",
    verifier: "verifier-value",
    nonce: "nonce-value",
    exp: NOW + 600_000,
  };

  it("reads a login pending without user fields", () => {
    expect(readOAuthPending({ ...base, intent: "login" })).toEqual({
      provider: "google",
      state: "state-value",
      verifier: "verifier-value",
      nonce: "nonce-value",
      exp: NOW + 600_000,
      intent: "login",
    });
  });

  it("reads a bind pending with uid and ver", () => {
    expect(readOAuthPending({ ...base, intent: "bind", uid: "u1", ver: 3 })).toEqual({
      ...base,
      intent: "bind",
      uid: "u1",
      ver: 3,
    });
  });

  it("reads a reauth pending with optional hint and returnTo", () => {
    expect(readOAuthPending({ ...base, intent: "reauth", uid: "u1", ver: 1, hint: "a@b.c", returnTo: "/x" })).toEqual({
      ...base,
      intent: "reauth",
      uid: "u1",
      ver: 1,
      hint: "a@b.c",
      returnTo: "/x",
    });
  });

  it("rejects a bind pending without uid or ver", () => {
    expect(readOAuthPending({ ...base, intent: "bind" })).toBeNull();
    expect(readOAuthPending({ ...base, intent: "bind", uid: "u1" })).toBeNull();
    expect(readOAuthPending({ ...base, intent: "bind", ver: 1 })).toBeNull();
  });

  it("rejects non-object values", () => {
    expect(readOAuthPending(null)).toBeNull();
    expect(readOAuthPending("pending")).toBeNull();
    expect(readOAuthPending(42)).toBeNull();
    expect(readOAuthPending([])).toBeNull();
  });

  it("rejects invalid provider, intent, or malformed fields", () => {
    expect(readOAuthPending({ ...base, provider: "evil", intent: "login" })).toBeNull();
    expect(readOAuthPending({ ...base, intent: "escalate" })).toBeNull();
    expect(readOAuthPending({ ...base, exp: "soon", intent: "login" })).toBeNull();
    expect(readOAuthPending({ ...base, state: 1, intent: "login" })).toBeNull();
    expect(readOAuthPending({ ...base, verifier: null, intent: "login" })).toBeNull();
    expect(readOAuthPending({ ...base, nonce: {}, intent: "login" })).toBeNull();
    expect(readOAuthPending({ ...base, intent: "bind", uid: 7, ver: 1 })).toBeNull();
    expect(readOAuthPending({ ...base, intent: "bind", uid: "u1", ver: "1" })).toBeNull();
  });
});
