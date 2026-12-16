import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { b64url } from "@socrates/lib";
import {
  FACEBOOK_ME_URL,
  FACEBOOK_TOKEN_URL,
  GOOGLE_AUTH_URL,
  GOOGLE_JWKS_URL,
  OAuthError,
  facebookAuthorizeUrl,
  facebookProfile,
  googleAuthorizeUrl,
  googleProfile,
  isOAuthProvider,
  oauthProviders,
  pkceChallenge,
  randomToken,
  resetGoogleKeyCache,
} from "../src/oauth";
import { generateRsaKey, googleIdClaims, hmacSha256Hex, jwksResponse, mintIdToken, stubFetch } from "./oauth-testkit";

const CONFIG = {
  clientId: "web-client-id",
  clientSecret: "web-secret",
  redirectUri: "https://app.example.com/callback",
};

const LOGIN_PENDING = {
  provider: "google" as const,
  state: "state-value",
  verifier: "verifier-value",
  nonce: "nonce-value",
  exp: Date.now() + 600_000,
  intent: "login" as const,
};

describe("pkceChallenge", () => {
  it("returns the base64url SHA-256 digest of the verifier", async () => {
    const verifier = "test-verifier-with-entropy";
    const expected = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
    await expect(pkceChallenge(verifier)).resolves.toBe(expected);
  });

  it("produces the S256 challenge format without padding", async () => {
    const challenge = await pkceChallenge("another-verifier");
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

describe("googleAuthorizeUrl", () => {
  it("builds the S256 PKCE authorization URL", async () => {
    const url = new URL(await googleAuthorizeUrl(CONFIG, LOGIN_PENDING));
    expect(url.origin + url.pathname).toBe(GOOGLE_AUTH_URL);
    expect(url.searchParams.get("client_id")).toBe("web-client-id");
    expect(url.searchParams.get("redirect_uri")).toBe("https://app.example.com/callback");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("state")).toBe("state-value");
    expect(url.searchParams.get("nonce")).toBe("nonce-value");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBe(await pkceChallenge("verifier-value"));
    expect(url.searchParams.get("prompt")).toBe("select_account");
    expect(url.searchParams.has("max_age")).toBe(false);
  });

  it("forces reauthentication for the reauth intent", async () => {
    const url = new URL(
      await googleAuthorizeUrl(CONFIG, { ...LOGIN_PENDING, intent: "reauth", uid: "u1", ver: 1, hint: "a@b.c" }),
    );
    expect(url.searchParams.get("max_age")).toBe("0");
    expect(url.searchParams.get("login_hint")).toBe("a@b.c");
  });
});

describe("oauthProviders", () => {
  it("lists only providers with a complete id and secret pair", () => {
    expect(oauthProviders({})).toEqual([]);
    expect(oauthProviders({ GOOGLE_CLIENT_ID: "id" })).toEqual([]);
    expect(oauthProviders({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" })).toEqual(["google"]);
    expect(oauthProviders({ FACEBOOK_APP_ID: "id", FACEBOOK_APP_SECRET: "secret" })).toEqual(["facebook"]);
    expect(
      oauthProviders({
        GOOGLE_CLIENT_ID: "id",
        GOOGLE_CLIENT_SECRET: "secret",
        FACEBOOK_APP_ID: "id",
        FACEBOOK_APP_SECRET: "secret",
      }),
    ).toEqual(["google", "facebook"]);
  });
});

describe("isOAuthProvider", () => {
  it("narrows only the known providers", () => {
    expect(isOAuthProvider("google")).toBe(true);
    expect(isOAuthProvider("facebook")).toBe(true);
    expect(isOAuthProvider("microsoft")).toBe(false);
    expect(isOAuthProvider("")).toBe(false);
  });
});

describe("randomToken", () => {
  it("emits unpadded url-safe base64 of the requested entropy", () => {
    const token = randomToken(32);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken(16)).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(randomToken()).not.toBe(randomToken());
  });
});

describe("googleProfile", () => {
  beforeEach(() => {
    resetGoogleKeyCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fails when the exchanged id token fails verification", async () => {
    const key = await generateRsaKey("kid-1");
    const idToken = await mintIdToken(key, {
      claims: googleIdClaims({ nonce: "wrong-nonce" }),
    });
    vi.stubGlobal("fetch", async (input: unknown) => {
      const target = String(input);
      if (target === "https://oauth2.googleapis.com/token") return new Response(JSON.stringify({ id_token: idToken }));
      if (target === GOOGLE_JWKS_URL) return jwksResponse([key]);
      throw new Error(`unexpected fetch: ${target}`);
    });
    await expect(googleProfile(CONFIG, "auth-code", LOGIN_PENDING)).rejects.toMatchObject({
      code: "oauth_failed",
    });
  });

  it("fails when the token endpoint rejects the exchange", async () => {
    stubFetch(() => new Response("denied", { status: 400 }));
    await expect(googleProfile(CONFIG, "code", LOGIN_PENDING)).rejects.toMatchObject({
      code: "oauth_failed",
    });
  });

  it("fails when the token response has no id_token", async () => {
    stubFetch(() => new Response(JSON.stringify({ access_token: "at" })));
    await expect(googleProfile(CONFIG, "code", LOGIN_PENDING)).rejects.toMatchObject({
      code: "oauth_failed",
    });
  });

  it("exchanges the code with the PKCE verifier and verifies the returned id token", async () => {
    const key = await generateRsaKey("kid-1");
    const idToken = await mintIdToken(key, {
      claims: googleIdClaims(),
    });
    const requests: Array<{ url: string; body: string }> = [];
    vi.stubGlobal("fetch", async (input: unknown, init?: { body?: string }) => {
      const target = String(input);
      requests.push({ url: target, body: init?.body ?? "" });
      if (target === "https://oauth2.googleapis.com/token") return new Response(JSON.stringify({ id_token: idToken }));
      if (target === GOOGLE_JWKS_URL) return jwksResponse([key]);
      throw new Error(`unexpected fetch: ${target}`);
    });
    await expect(googleProfile(CONFIG, "auth-code", LOGIN_PENDING)).resolves.toEqual({
      subject: "google-sub-9",
      email: "user@example.com",
      name: "User",
    });
    expect(requests).toHaveLength(2);
    const exchange = new URLSearchParams(requests[0]?.body ?? "");
    expect(exchange.get("code")).toBe("auth-code");
    expect(exchange.get("code_verifier")).toBe("verifier-value");
    expect(exchange.get("client_id")).toBe("web-client-id");
    expect(exchange.get("client_secret")).toBe("web-secret");
    expect(exchange.get("redirect_uri")).toBe("https://app.example.com/callback");
    expect(exchange.get("grant_type")).toBe("authorization_code");
  });
});

describe("facebookAuthorizeUrl", () => {
  const facebookConfig = {
    appId: "fb-app-id",
    appSecret: "fb-app-secret",
    redirectUri: "https://app.example.com/callback",
  };

  it("builds the dialog URL with the state parameter", () => {
    const url = new URL(facebookAuthorizeUrl(facebookConfig, LOGIN_PENDING));
    expect(url.origin + url.pathname).toBe("https://www.facebook.com/v27.0/dialog/oauth");
    expect(url.searchParams.get("client_id")).toBe("fb-app-id");
    expect(url.searchParams.get("redirect_uri")).toBe("https://app.example.com/callback");
    expect(url.searchParams.get("scope")).toBe("email");
    expect(url.searchParams.get("state")).toBe("state-value");
    expect(url.searchParams.has("auth_type")).toBe(false);
  });

  it("requests reauthentication for the reauth intent", () => {
    const url = new URL(
      facebookAuthorizeUrl(facebookConfig, { ...LOGIN_PENDING, intent: "reauth", uid: "u1", ver: 1 }),
    );
    expect(url.searchParams.get("auth_type")).toBe("reauthenticate");
  });
});

describe("facebookProfile", () => {
  const facebookConfig = {
    appId: "fb-app-id",
    appSecret: "fb-app-secret",
    redirectUri: "https://app.example.com/callback",
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubFacebookFetch(options: {
    tokenStatus?: number;
    tokenBody?: unknown;
    meStatus?: number;
    meBody?: unknown;
  }): Array<URL> {
    const requested: Array<URL> = [];
    vi.stubGlobal("fetch", async (input: unknown) => {
      const url = input instanceof URL ? input : new URL(String(input));
      requested.push(url);
      if (url.origin + url.pathname === FACEBOOK_TOKEN_URL) {
        if (options.tokenStatus === 400) return new Response("denied", { status: 400 });
        return new Response(JSON.stringify(options.tokenBody ?? { access_token: "access-token-value" }));
      }
      if (url.origin + url.pathname === FACEBOOK_ME_URL) {
        if (options.meStatus === 500) return new Response("error", { status: 500 });
        return new Response(
          JSON.stringify(options.meBody ?? { id: "fb-123456789", name: "Fb User", email: "FB@Example.com" }),
        );
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    return requested;
  }

  it("returns the profile with a lowercased email", async () => {
    stubFacebookFetch({});
    await expect(facebookProfile(facebookConfig, "fb-code")).resolves.toEqual({
      subject: "fb-123456789",
      email: "fb@example.com",
      name: "Fb User",
    });
  });

  it("sends the appsecret_proof derived from the access token", async () => {
    const requested = stubFacebookFetch({});
    await facebookProfile(facebookConfig, "fb-code");
    expect(requested).toHaveLength(2);
    const meUrl = requested[1];
    expect(meUrl?.searchParams.get("fields")).toBe("id,name,email");
    expect(meUrl?.searchParams.get("access_token")).toBe("access-token-value");
    expect(meUrl?.searchParams.get("appsecret_proof")).toBe(await hmacSha256Hex("fb-app-secret", "access-token-value"));
    const tokenUrl = requested[0];
    expect(`${tokenUrl?.origin}${tokenUrl?.pathname}`).toBe(FACEBOOK_TOKEN_URL);
    expect(tokenUrl?.searchParams.get("code")).toBe("fb-code");
    expect(tokenUrl?.searchParams.get("client_id")).toBe("fb-app-id");
    expect(tokenUrl?.searchParams.get("client_secret")).toBe("fb-app-secret");
  });

  it("returns a null email when Facebook does not provide one", async () => {
    stubFacebookFetch({ meBody: { id: "fb-1", name: "Fb User" } });
    await expect(facebookProfile(facebookConfig, "fb-code")).resolves.toMatchObject({ email: null });
  });

  it("falls back to a generated name when Facebook provides none", async () => {
    stubFacebookFetch({ meBody: { id: "fb-1234567890" } });
    await expect(facebookProfile(facebookConfig, "fb-code")).resolves.toMatchObject({ name: "Facebook fb-12345" });
  });

  it("truncates an overlong name", async () => {
    stubFacebookFetch({ meBody: { id: "fb-1", name: "b".repeat(120) } });
    await expect(facebookProfile(facebookConfig, "fb-code")).resolves.toMatchObject({ name: "b".repeat(80) });
  });

  it("fails when the token endpoint rejects the exchange", async () => {
    stubFacebookFetch({ tokenStatus: 400 });
    await expect(facebookProfile(facebookConfig, "fb-code")).rejects.toMatchObject({ code: "oauth_failed" });
  });

  it("fails when the token response has no access token", async () => {
    stubFacebookFetch({ tokenBody: { error: "nope" } });
    await expect(facebookProfile(facebookConfig, "fb-code")).rejects.toMatchObject({ code: "oauth_failed" });
  });

  it("fails when the me endpoint fails", async () => {
    stubFacebookFetch({ meStatus: 500 });
    await expect(facebookProfile(facebookConfig, "fb-code")).rejects.toMatchObject({ code: "oauth_failed" });
  });

  it("fails when the me response has no id", async () => {
    stubFacebookFetch({ meBody: { name: "Fb User" } });
    await expect(facebookProfile(facebookConfig, "fb-code")).rejects.toMatchObject({ code: "oauth_failed" });
  });

  it("surfaces OAuthError with the oauth_failed code", async () => {
    stubFacebookFetch({ tokenStatus: 400 });
    const error = await facebookProfile(facebookConfig, "fb-code").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(OAuthError);
    expect(error).toHaveProperty("code", "oauth_failed");
  });
});
