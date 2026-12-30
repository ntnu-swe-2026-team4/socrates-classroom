import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { afterEach, beforeAll, describe, expect, inject, test, vi } from "vitest";
import { seedFixture } from "../src/seed";
import { EMAIL_CHANGE_TTL_MINUTES, EMAIL_VERIFY_TTL_HOURS, IdentitySummarySchema } from "@socrates/contract";
import { GOOGLE_JWKS_URL, GOOGLE_TOKEN_URL, resetGoogleKeyCache, verifyGoogleIdToken } from "@socrates/auth/oauth";
import {
  call,
  confirmPendingEmail,
  cookieOf,
  field,
  must,
  rows,
  scopedEnv,
  stepClock,
  str,
  verifyPendingEmail,
  verifyUserEmail,
  workerFetch,
} from "./helpers";
import { one, run } from "@socrates/lib/d1";
import { hashPassword } from "@socrates/lib/session";

const migrations = inject("d1Migrations");
const CLIENT_ID = "test-google-client-id";
const json = { "Content-Type": "application/json" };

let signingKey: CryptoKeyPair;

function b64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function encodeJson(value: unknown): string {
  return b64url(new TextEncoder().encode(JSON.stringify(value)));
}

function isCryptoKeyPair(pair: object): pair is CryptoKeyPair {
  return "privateKey" in pair && "publicKey" in pair;
}

async function rsaPair(): Promise<CryptoKeyPair> {
  const pair: unknown = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  if (pair instanceof CryptoKey || typeof pair !== "object" || pair === null || !isCryptoKeyPair(pair)) {
    throw new Error("RSASSA-PKCS1-v1_5 did not produce a key pair");
  }
  return pair;
}

async function idToken(claims: Record<string, unknown>, kid = "kid-1"): Promise<string> {
  const head = encodeJson({ alg: "RS256", kid, typ: "JWT" });
  const body = encodeJson(claims);
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    signingKey.privateKey,
    new TextEncoder().encode(`${head}.${body}`),
  );
  return `${head}.${body}.${b64url(new Uint8Array(sig))}`;
}

function cookieNamed(res: Response, name: string): string | undefined {
  return res.headers
    .getSetCookie()
    .map((line) => line.split(";")[0] ?? "")
    .find((pair) => pair.startsWith(`${name}=`) && pair.length > name.length + 1);
}

function validClaims(sub: string) {
  return (nonce: string) => ({
    iss: "https://accounts.google.com",
    aud: CLIENT_ID,
    sub,
    email: `${sub}@gmail.com`,
    email_verified: true,
    name: `Google ${sub}`,
    nonce,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
}

async function mockGoogle(nonce: string, sub: string): Promise<void> {
  const token = await idToken(validClaims(sub)(nonce));
  const publicJwk = await crypto.subtle.exportKey("jwk", signingKey.publicKey);
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (href === GOOGLE_TOKEN_URL) return Response.json({ id_token: token, access_token: "x" });
    if (href === GOOGLE_JWKS_URL) {
      return Response.json(
        { keys: [{ ...publicJwk, kid: "kid-1", alg: "RS256", use: "sig" }] },
        { headers: { "Cache-Control": "max-age=60" } },
      );
    }
    return new Response("unexpected", { status: 500 });
  });
}

interface OAuthStart {
  cookie: string;
  state: string;
  url: URL;
}

function readStart(res: Response, body: unknown): OAuthStart {
  const url = new URL(str(body, "url"));
  return {
    cookie: must(cookieNamed(res, "socrates_oauth"), "socrates_oauth cookie"),
    state: must(url.searchParams.get("state"), "oauth state"),
    url,
  };
}

async function loginWithGoogle(sub: string): Promise<{ id: string; session: string }> {
  const known = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM user_identities WHERE provider = 'google' AND provider_user_id = $sub",
    { sub },
  );
  const started = await call("/api/auth/oauth/google/start", { redirect: "manual" });
  const url = new URL(must(started.headers.get("Location"), "location"));
  const oauth = must(cookieNamed(started, "socrates_oauth"), "socrates_oauth cookie");
  await mockGoogle(must(url.searchParams.get("nonce"), "nonce"), sub);
  const res = await call(
    `/api/auth/oauth/google/callback?state=${encodeURIComponent(must(url.searchParams.get("state"), "state"))}&code=auth-code`,
    { headers: { Cookie: oauth }, redirect: "manual" },
  );
  vi.restoreAllMocks();
  expect(res.status).toBe(302);
  const location = must(res.headers.get("Location"), "Location header");
  if (must(known, "identity count").n > 0) expect(location).toBe("/home");
  else expect(location).toMatch(/^\/classrooms\/c_fx_/);
  const session = must(cookieNamed(res, "socrates_session"), "socrates_session cookie");
  return { id: str(await (await call("/api/me", { headers: { Cookie: session } })).json(), "id"), session };
}

async function signup(email: string): Promise<{ id: string; session: string }> {
  const res = await call("/api/auth/signup", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, password: "Pw7qx9Kz2Vt!mQe", name: email.split("@")[0], tosAccepted: true }),
  });
  expect(res.status).toBe(200);
  const id = str(await res.json(), "id");
  await verifyUserEmail(id);
  return { id, session: cookieOf(res) };
}

async function reauthWithPassword(session: string, password = "Pw7qx9Kz2Vt!mQe"): Promise<Response> {
  return call("/api/auth/reauth/password", {
    method: "POST",
    headers: { ...json, Cookie: session },
    body: JSON.stringify({ password }),
  });
}

function withReauth(session: string, reauth: Response): string {
  return `${session}; ${must(cookieNamed(reauth, "socrates_reauth"), "socrates_reauth cookie")}`;
}

async function reauthed(session: string, password = "Pw7qx9Kz2Vt!mQe"): Promise<string> {
  return withReauth(session, await reauthWithPassword(session, password));
}

async function startBind(cookies: string, body: unknown = {}): Promise<Response> {
  return call("/api/me/identities/oauth/google/start", {
    method: "POST",
    headers: { ...json, Cookie: cookies },
    body: JSON.stringify(body),
  });
}

async function reauthWithGoogle(session: string, sub: string): Promise<string> {
  const start = await call("/api/auth/reauth/oauth/google/start", {
    method: "POST",
    headers: { ...json, Cookie: session },
    body: "{}",
  });
  expect(start.status).toBe(200);
  const started = readStart(start, await start.json());
  await mockGoogle(must(started.url.searchParams.get("nonce"), "nonce"), sub);
  const res = await finishGoogle(started, session);
  vi.restoreAllMocks();
  expect(res.headers.get("Location")).toBe("/settings?reauth=ok");
  return `${session}; ${must(cookieNamed(res, "socrates_reauth"), "reauth cookie")}`;
}

async function finishGoogle(oauth: OAuthStart, session: string): Promise<Response> {
  return call(`/api/auth/oauth/google/callback?state=${encodeURIComponent(oauth.state)}&code=auth-code`, {
    headers: { Cookie: `${oauth.cookie}; ${session}` },
    redirect: "manual",
  });
}

interface SentEmail {
  to: string;
  subject: string;
  text: string;
}

type Call = (path: string, init?: RequestInit) => Promise<Response>;

function mailbox(): { sent: SentEmail[]; request: Call } {
  const sent: SentEmail[] = [];
  const scoped = scopedEnv({
    ALERT_FROM_EMAIL: "noreply@socrates.test",
    SEND_EMAIL: {
      send: async (message: SentEmail) => {
        sent.push(message);
        return { messageId: "m" };
      },
    },
  });
  const request: Call = async (path, init = {}) => {
    const pending: Promise<unknown>[] = [];
    const res = await workerFetch(scoped, new Request(`http://worker.test${path}`, init), (promise) => {
      pending.push(promise);
    });
    await Promise.all(pending);
    return res;
  };
  return { sent, request };
}

async function identities(cookie: string): Promise<Response> {
  return call("/api/me/identities", { headers: { Cookie: cookie } });
}

async function unbind(cookies: string, method: string): Promise<Response> {
  return call(`/api/me/identities/${method}`, { method: "DELETE", headers: { Cookie: cookies } });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  signingKey = await rsaPair();
});

afterEach(() => {
  vi.restoreAllMocks();
  resetGoogleKeyCache();
});

describe("google JWKS cache (#603)", () => {
  function mockJwks(publicJwk: object, delayMs = 0): { fetches(): number } {
    let fetches = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (href === GOOGLE_JWKS_URL) {
        fetches += 1;
        if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
        return Response.json(
          { keys: [{ ...publicJwk, kid: "kid-1", alg: "RS256", use: "sig" }] },
          { headers: { "Cache-Control": "max-age=60" } },
        );
      }
      return new Response("unexpected", { status: 500 });
    });
    return { fetches: () => fetches };
  }

  test("concurrent misses share a single in-flight JWKS fetch", async () => {
    const publicJwk = await crypto.subtle.exportKey("jwk", signingKey.publicKey);
    const jwks = mockJwks(publicJwk, 25);
    const token = await idToken(validClaims("id-jwks-singleflight")("nonce-single"));
    const results = await Promise.all([
      verifyGoogleIdToken(token, CLIENT_ID, "nonce-single").catch(() => null),
      verifyGoogleIdToken(token, CLIENT_ID, "nonce-single").catch(() => null),
      verifyGoogleIdToken(token, CLIENT_ID, "nonce-single").catch(() => null),
    ]);
    expect(results.every((profile) => profile !== null)).toBe(true);
    expect(jwks.fetches()).toBe(1);
  });

  test("an expired cache is refreshed before the next verification", async () => {
    const publicJwk = await crypto.subtle.exportKey("jwk", signingKey.publicKey);
    const jwks = mockJwks(publicJwk);
    const clock = stepClock();

    await verifyGoogleIdToken(await idToken(validClaims("id-jwks-exp")("nonce-exp")), CLIENT_ID, "nonce-exp");
    expect(jwks.fetches()).toBe(1);

    clock.advance(61_000);
    await verifyGoogleIdToken(await idToken(validClaims("id-jwks-exp")("nonce-exp2")), CLIENT_ID, "nonce-exp2");
    expect(jwks.fetches()).toBe(2);
  });

  test("an unknown kid forces one refetch before failing", async () => {
    const publicJwk = await crypto.subtle.exportKey("jwk", signingKey.publicKey);
    const jwks = mockJwks(publicJwk);
    const token = await idToken(validClaims("id-jwks-rotated")("nonce-rot"), "kid-rotated");
    await expect(verifyGoogleIdToken(token, CLIENT_ID, "nonce-rot")).rejects.toThrow();
    expect(jwks.fetches()).toBe(2);
  });
});

describe("verified-method gate alignment (#138 × #437)", () => {
  async function googleWithPendingEmail(sub: string, email: string, password: string) {
    const user = await loginWithGoogle(sub);
    const bind = await call("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: await reauthWithGoogle(user.session, sub) },
      body: JSON.stringify({ email, password }),
    });
    expect(bind.status).toBe(200);
    return user;
  }

  async function googleWithLegacyUnverifiedEmail(sub: string, email: string, password: string) {
    const user = await loginWithGoogle(sub);
    await run(
      env.DB,
      "UPDATE users SET email = $email, password_hash = $hash, email_verified_at = NULL WHERE id = $id",
      { id: user.id, email, hash: await hashPassword(password) },
    );
    return user;
  }

  test("a pending bound email does not gate an account that keeps a verified SSO method", async () => {
    const user = await googleWithPendingEmail("id-gate-aligned", "gate-aligned@example.com", "Pw7qx9Kz2Vt!mQe");
    const res = await call("/api/classrooms", { headers: { Cookie: user.session } });
    expect(res.status).toBe(200);
    const me = await call("/api/me", { headers: { Cookie: user.session } });
    expect(field(await me.json(), "emailVerified")).toBe(true);
  });

  test("a pending email + password cannot sign in until the address is confirmed", async () => {
    const user = await googleWithPendingEmail("id-login-method", "login-method@example.com", "Tt8wmRc4Yhn!Zp6f");
    const blocked = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: "login-method@example.com", password: "Tt8wmRc4Yhn!Zp6f" }),
    });
    expect(blocked.status).toBe(401);
    expect(str(await blocked.json(), "code")).toBe("unauthorized");
    expect(cookieNamed(blocked, "socrates_session")).toBeUndefined();

    const sso = await loginWithGoogle("id-login-method");
    expect(sso.id).toBe(user.id);

    await confirmPendingEmail(user.id, "login-method@example.com");
    const login = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: "login-method@example.com", password: "Tt8wmRc4Yhn!Zp6f" }),
    });
    expect(login.status).toBe(200);
    expect(str(await login.json(), "id")).toBe(user.id);
  });

  test("a pending email is not a login method: only the confirmed address unlocks unbinding Google", async () => {
    const user = await googleWithPendingEmail("id-last-verified", "last-verified@example.com", "Vb5nrGw8Tsk!Hd3e");
    const cookies = await reauthWithGoogle(user.session, "id-last-verified");
    const blocked = await unbind(cookies, "google");
    expect(blocked.status).toBe(409);
    expect(str(await blocked.json(), "code")).toBe("last_login_method");
    const noEmail = await unbind(cookies, "email");
    expect(noEmail.status).toBe(404);
    expect(str(await noEmail.json(), "code")).toBe("identity_not_found");

    await confirmPendingEmail(user.id, "last-verified@example.com");
    const allowed = await unbind(await reauthed(user.session, "Vb5nrGw8Tsk!Hd3e"), "google");
    expect(allowed.status).toBe(204);
  });

  test("a legacy unverified bound email still cannot sign in or become the last method", async () => {
    const user = await googleWithLegacyUnverifiedEmail(
      "id-legacy-unverified",
      "legacy-unverified@example.com",
      "Tt8wmRc4Yhn!Zp6f",
    );
    const blocked = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: "legacy-unverified@example.com", password: "Tt8wmRc4Yhn!Zp6f" }),
    });
    expect(blocked.status).toBe(403);
    expect(str(await blocked.json(), "code")).toBe("email_unverified");
    expect(cookieNamed(blocked, "socrates_session")).toBeUndefined();

    const cookies = await reauthed(user.session, "Tt8wmRc4Yhn!Zp6f");
    const lastVerified = await unbind(cookies, "google");
    expect(lastVerified.status).toBe(409);
    expect(str(await lastVerified.json(), "code")).toBe("last_verified_method");
  });
});

describe("login method overview (#138)", () => {
  test("requires a session", async () => {
    expect((await identities("socrates_session=")).status).toBe(401);
  });

  test("email account lists its email method and no reauth window", async () => {
    const user = await signup("overview@example.com");
    const res = await identities(user.session);
    expect(res.status).toBe(200);
    const body = IdentitySummarySchema.parse(await res.json());
    expect(body.email?.email).toBe("overview@example.com");
    expect(body.email?.verified).toBe(true);
    expect(body.oauth).toEqual({});
    expect(body.methods).toEqual(["email"]);
    expect(body.reauthExpiresAt).toBeNull();
  });

  test("SSO account has no email method and lists its linked provider", async () => {
    const user = await loginWithGoogle("id-overview");
    const body = IdentitySummarySchema.parse(await (await identities(user.session)).json());
    expect(body.email).toBeNull();
    expect(body.methods).toEqual(["google"]);
    expect(typeof body.oauth.google?.linkedAt).toBe("string");
  });
});

describe("anonymous account SSO claim (#979)", () => {
  test("binding Google promotes the same anonymous user without reauth and keeps its threads", async () => {
    const started = await call("/api/solo/guest", {
      method: "POST",
      headers: json,
      body: JSON.stringify({}),
    });
    expect(started.status).toBe(200);
    const session = cookieOf(started);
    const anonymousId = str(await started.json(), "guestId");
    const thread = await call("/api/solo/threads", {
      method: "POST",
      headers: { ...json, Cookie: session },
      body: JSON.stringify({ title: "Anonymous SSO history" }),
    });
    expect(thread.status).toBe(201);
    const threadId = str(await thread.json(), "id");

    const bind = await startBind(session);
    expect(bind.status).toBe(200);
    const oauth = readStart(bind, await bind.json());
    await mockGoogle(must(oauth.url.searchParams.get("nonce"), "nonce"), "id-anonymous-claim");
    const res = await finishGoogle(oauth, session);
    vi.restoreAllMocks();
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/settings?linked=google");

    const me = await call("/api/me", { headers: { Cookie: session } });
    const body = await me.json();
    expect(body).toMatchObject({ id: anonymousId, isAnonymous: false, emailVerified: true });
    const row = must(
      await one<{ is_anonymous: number; anonymous_expires_at: number | null }>(
        env.DB,
        "SELECT is_anonymous, anonymous_expires_at FROM users WHERE id = $id",
        { id: anonymousId },
      ),
      "claimed user",
    );
    expect(row).toEqual({ is_anonymous: 0, anonymous_expires_at: null });
    const threads = await call("/api/solo/threads", { headers: { Cookie: session } });
    expect(rows(await threads.json())).toContainEqual(expect.objectContaining({ id: threadId }));
    const identity = await one<{ provider: string }>(
      env.DB,
      "SELECT provider FROM user_identities WHERE user_id = $id AND provider = 'google'",
      { id: anonymousId },
    );
    expect(identity).toEqual({ provider: "google" });
  });
});

describe("re-auth (#138 D2)", () => {
  test("wrong password → 401 invalid_credentials, no reauth cookie", async () => {
    const user = await signup("reauth-bad@example.com");
    const res = await reauthWithPassword(user.session, "not-my-password");
    expect(res.status).toBe(401);
    expect(str(await res.json(), "code")).toBe("invalid_credentials");
    expect(cookieNamed(res, "socrates_reauth")).toBeUndefined();
  });

  test("correct password → short-lived reauth cookie reflected by the overview", async () => {
    const user = await signup("reauth-ok@example.com");
    const res = await reauthWithPassword(user.session);
    expect(res.status).toBe(200);
    const setCookie = res.headers.getSetCookie().find((line) => line.startsWith("socrates_reauth="));
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Path=/api");
    expect(setCookie).toContain("Max-Age=600");
    const expiresAt = str(await res.json(), "expiresAt");
    expect(Number.isNaN(Date.parse(expiresAt))).toBe(false);

    const body = await (await identities(withReauth(user.session, res))).json();
    expect(field(body, "reauthExpiresAt")).toBe(expiresAt);
  });

  test("passwordless account → 409 password_not_set", async () => {
    const user = await loginWithGoogle("id-passwordless");
    const res = await reauthWithPassword(user.session);
    expect(res.status).toBe(409);
    expect(str(await res.json(), "code")).toBe("password_not_set");
  });

  test("logout clears the reauth cookie", async () => {
    const user = await signup("reauth-logout@example.com");
    const cookies = await reauthed(user.session);
    const res = await call("/api/auth/logout", { method: "POST", headers: { Cookie: cookies } });
    expect(res.status).toBe(204);
    const cleared = res.headers.getSetCookie().find((line) => line.startsWith("socrates_reauth="));
    expect(cleared).toContain("Max-Age=0");
  });
});

describe("re-auth gate (#138 驗收：沒通過身分再驗證時一律拒絕)", () => {
  test("bind email without reauth → 403 reauth_required", async () => {
    const user = await signup("gate-email@example.com");
    const res = await call("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: user.session },
      body: JSON.stringify({ email: "gate-new@example.com", password: "Tt8wmRc4Yhn!Zp6f" }),
    });
    expect(res.status).toBe(403);
    expect(str(await res.json(), "code")).toBe("reauth_required");
  });

  test("bind SSO and unbind without reauth → 403 reauth_required", async () => {
    const user = await loginWithGoogle("id-gate");
    const bind = await startBind(user.session);
    expect(bind.status).toBe(403);
    expect(str(await bind.json(), "code")).toBe("reauth_required");

    const remove = await unbind(user.session, "google");
    expect(remove.status).toBe(403);
    expect(str(await remove.json(), "code")).toBe("reauth_required");
  });

  test("reauth built on an older session version is rejected after a bump", async () => {
    const user = await signup("gate-stale@example.com");
    const reauth = await reauthWithPassword(user.session);
    expect((await unbind(withReauth(user.session, reauth), "email")).status).toBe(409);

    await run(env.DB, "UPDATE users SET session_version = session_version + 1 WHERE id = $id", { id: user.id });
    const login = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: "gate-stale@example.com", password: "Pw7qx9Kz2Vt!mQe" }),
    });
    expect(login.status).toBe(200);
    const stale = await call("/api/me/identities/email", {
      method: "POST",
      headers: {
        ...json,
        Cookie: `${cookieOf(login)}; ${must(cookieNamed(reauth, "socrates_reauth"), "reauth cookie")}`,
      },
      body: JSON.stringify({ email: "gate-stale-new@example.com", password: "Tt8wmRc4Yhn!Zp6f" }),
    });
    expect(stale.status).toBe(403);
    expect(str(await stale.json(), "code")).toBe("reauth_required");
  });
});

describe("SSO re-auth (#138 D3)", () => {
  test("Google reauth uses max_age=0 and login_hint; bound identity required", async () => {
    const user = await signup("reauth-google@example.com");
    await run(
      env.DB,
      "INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at) VALUES ('google', 'id-reauth-google', $uid, $email, $at)",
      { uid: user.id, email: "reauth-google@gmail.com", at: new Date().toISOString() },
    );
    const cookies = await reauthed(user.session);
    const res = await call("/api/auth/reauth/oauth/google/start", {
      method: "POST",
      headers: { ...json, Cookie: cookies },
      body: JSON.stringify({ returnTo: "/settings" }),
    });
    expect(res.status).toBe(200);
    const started = readStart(res, await res.json());
    expect(started.url.searchParams.get("max_age")).toBe("0");
    expect(started.url.searchParams.get("prompt")).toBe("select_account");
    expect(started.url.searchParams.get("login_hint")).toBe("reauth-google@gmail.com");
  });

  test("Facebook reauth uses auth_type=reauthenticate", async () => {
    const user = await signup("reauth-facebook@example.com");
    await run(
      env.DB,
      "INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at) VALUES ('facebook', 'fb-reauth', $uid, NULL, $at)",
      { uid: user.id, at: new Date().toISOString() },
    );
    const cookies = await reauthed(user.session);
    const res = await call("/api/auth/reauth/oauth/facebook/start", {
      method: "POST",
      headers: { ...json, Cookie: cookies },
      body: "{}",
    });
    expect(res.status).toBe(200);
    const started = readStart(res, await res.json());
    expect(started.url.searchParams.get("auth_type")).toBe("reauthenticate");
  });

  test("unbound provider → 404 identity_not_found", async () => {
    const user = await signup("reauth-unbound@example.com");
    const res = await call("/api/auth/reauth/oauth/google/start", {
      method: "POST",
      headers: { ...json, Cookie: await reauthed(user.session) },
      body: "{}",
    });
    expect(res.status).toBe(404);
    expect(str(await res.json(), "code")).toBe("identity_not_found");
  });

  test("callback grants the sudo window and returns to the origin page", async () => {
    const user = await loginWithGoogle("id-reauth-flow");
    const start = await call("/api/auth/reauth/oauth/google/start", {
      method: "POST",
      headers: { ...json, Cookie: user.session },
      body: JSON.stringify({ returnTo: "/settings?section=dialogue" }),
    });
    expect(start.status).toBe(200);
    const started = readStart(start, await start.json());
    await mockGoogle(must(started.url.searchParams.get("nonce"), "nonce"), "id-reauth-flow");
    const res = await finishGoogle(started, user.session);
    vi.restoreAllMocks();
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/settings?section=dialogue&reauth=ok");
    expect(cookieNamed(res, "socrates_reauth")).toBeDefined();
  });

  test("callback for an identity bound to someone else → reauth_identity_mismatch", async () => {
    const owner = await loginWithGoogle("id-reauth-owner");
    const intruder = await loginWithGoogle("id-reauth-intruder");
    const start = await call("/api/auth/reauth/oauth/google/start", {
      method: "POST",
      headers: { ...json, Cookie: owner.session },
      body: "{}",
    });
    const started = readStart(start, await start.json());
    await mockGoogle(must(started.url.searchParams.get("nonce"), "nonce"), "id-reauth-intruder");
    const res = await finishGoogle(started, intruder.session);
    vi.restoreAllMocks();
    expect(res.headers.get("Location")).toBe("/settings?error=reauth_identity_mismatch");
    expect(cookieNamed(res, "socrates_reauth")).toBeUndefined();
  });
});

describe("bind email (#138 D6)", () => {
  test("SSO account adds email + password, then both sign-in paths reach the same account", async () => {
    const user = await loginWithGoogle("id-bind-email");
    const res = await call("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: await reauthWithGoogle(user.session, "id-bind-email") },
      body: JSON.stringify({ email: "Bound.User@Example.com", password: "Pw7qx9Kz2Vt!mQe" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(str(body, "email")).toBe("bound.user@example.com");
    expect(field(body, "verified")).toBe(false);
    await confirmPendingEmail(user.id, "bound.user@example.com");

    const login = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: "bound.user@example.com", password: "Pw7qx9Kz2Vt!mQe" }),
    });
    expect(login.status).toBe(200);
    expect(str(await login.json(), "id")).toBe(user.id);

    const overview = await (await identities(await reauthed(user.session, "Pw7qx9Kz2Vt!mQe"))).json();
    expect(field(field(overview, "email"), "email")).toBe("bound.user@example.com");
  });
  test("already having an email → 409 email_already_linked", async () => {
    const user = await signup("bind-again@example.com");
    const res = await call("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: await reauthed(user.session) },
      body: JSON.stringify({ email: "bind-again-2@example.com", password: "Tt8wmRc4Yhn!Zp6f" }),
    });
    expect(res.status).toBe(409);
    expect(str(await res.json(), "code")).toBe("email_already_linked");
  });

  test("email owned by another account → 409 email_taken", async () => {
    const existing = await signup("bind-taken@example.com");
    expect(existing.id).toBeTruthy();
    const user = await loginWithGoogle("id-bind-taken");
    const res = await call("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: await reauthWithGoogle(user.session, "id-bind-taken") },
      body: JSON.stringify({ email: "bind-taken@example.com", password: "Tt8wmRc4Yhn!Zp6f" }),
    });
    expect(res.status).toBe(409);
    expect(str(await res.json(), "code")).toBe("email_taken");
  });
});

describe("bind SSO provider (#138)", () => {
  test("email account links Google, then both sign-in paths reach the same account", async () => {
    const user = await signup("bind-google@example.com");
    const start = await startBind(await reauthed(user.session), { returnTo: "/settings" });
    expect(start.status).toBe(200);
    const started = readStart(start, await start.json());
    await mockGoogle(must(started.url.searchParams.get("nonce"), "nonce"), "id-bind-google");
    const res = await finishGoogle(started, user.session);
    vi.restoreAllMocks();
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/settings?linked=google");

    const google = await loginWithGoogle("id-bind-google");
    expect(google.id).toBe(user.id);
  });

  test("provider already linked → 409 provider_already_linked", async () => {
    const user = await loginWithGoogle("id-bind-twice");
    const res = await startBind(await reauthWithGoogle(user.session, "id-bind-twice"));
    expect(res.status).toBe(409);
    expect(str(await res.json(), "code")).toBe("provider_already_linked");
  });

  test("identity bound to another account → callback redirects with identity_taken", async () => {
    const owner = await loginWithGoogle("id-bind-owner");
    const other = await signup("bind-other@example.com");
    const start = await startBind(await reauthed(other.session));
    const started = readStart(start, await start.json());
    await mockGoogle(must(started.url.searchParams.get("nonce"), "nonce"), "id-bind-owner");
    const res = await finishGoogle(started, other.session);
    vi.restoreAllMocks();
    expect(res.headers.get("Location")).toBe("/settings?error=identity_taken");
    expect(owner.id).not.toBe(other.id);
  });

  test("callback under a different session → reauth_identity_mismatch", async () => {
    const starter = await signup("bind-mismatch-a@example.com");
    const other = await signup("bind-mismatch-b@example.com");
    const start = await startBind(await reauthed(starter.session));
    const started = readStart(start, await start.json());
    await mockGoogle(must(started.url.searchParams.get("nonce"), "nonce"), "id-bind-mismatch");
    const res = await finishGoogle(started, other.session);
    vi.restoreAllMocks();
    expect(res.headers.get("Location")).toBe("/settings?error=reauth_identity_mismatch");
    const overview = IdentitySummarySchema.parse(await (await identities(other.session)).json());
    expect(overview.oauth).toEqual({});
  });

  test("returnTo outside the origin falls back to /settings", async () => {
    const user = await signup("bind-returnto@example.com");
    const start = await startBind(await reauthed(user.session), { returnTo: "https://evil.example/phish" });
    const started = readStart(start, await start.json());
    await mockGoogle(must(started.url.searchParams.get("nonce"), "nonce"), "id-bind-returnto");
    const res = await finishGoogle(started, user.session);
    vi.restoreAllMocks();
    expect(res.headers.get("Location")).toBe("/settings?linked=google");
  });
});

describe("unbind (#138 D5/D7)", () => {
  test("last login method cannot be removed", async () => {
    const ssoOnly = await loginWithGoogle("id-unbind-last-sso");
    const ssoRes = await unbind(await reauthWithGoogle(ssoOnly.session, "id-unbind-last-sso"), "google");
    expect(ssoRes.status).toBe(409);
    expect(str(await ssoRes.json(), "code")).toBe("last_login_method");

    const emailOnly = await signup("unbind-last-email@example.com");
    const emailRes = await unbind(await reauthed(emailOnly.session), "email");
    expect(emailRes.status).toBe(409);
    expect(str(await emailRes.json(), "code")).toBe("last_login_method");
  });

  test("unknown method → 404 not_found; unbound provider → 404 identity_not_found", async () => {
    const user = await signup("unbind-missing@example.com");
    const cookies = await reauthed(user.session);
    const unknown = await unbind(cookies, "apple");
    expect(unknown.status).toBe(404);
    expect(str(await unknown.json(), "code")).toBe("not_found");
    const missing = await unbind(cookies, "google");
    expect(missing.status).toBe(404);
    expect(str(await missing.json(), "code")).toBe("identity_not_found");
  });

  test("identity-bind and identity-unbind are rate limited per user, not per IP (#821)", async () => {
    const ip = "203.0.113.95";
    const bind = (cookies: string, email: string): Promise<Response> =>
      call("/api/me/identities/email", {
        method: "POST",
        headers: { ...json, Cookie: cookies, "CF-Connecting-IP": ip },
        body: JSON.stringify({ email, password: "Tt8wmRc4Yhn!Zp6f" }),
      });
    const unbindFrom = (cookies: string, method: string): Promise<Response> =>
      call(`/api/me/identities/${method}`, { method: "DELETE", headers: { Cookie: cookies, "CF-Connecting-IP": ip } });

    const holder = await signup("identity-limit-holder@example.com");
    const holderCookies = await reauthed(holder.session);
    for (let i = 0; i < 10; i += 1) {
      const res = await bind(holderCookies, `identity-limit-${i}@example.com`);
      expect(res.status).toBe(409);
      expect(str(await res.json(), "code")).toBe("email_already_linked");
    }
    expect((await bind(holderCookies, "identity-limit-over@example.com")).status).toBe(429);

    const binder = await loginWithGoogle("id-limit-bind");
    const bound = await bind(
      await reauthWithGoogle(binder.session, "id-limit-bind"),
      "identity-limit-bind@example.com",
    );
    expect(bound.status).toBe(200);
    await confirmPendingEmail(binder.id, "identity-limit-bind@example.com");

    for (let i = 0; i < 10; i += 1) {
      const res = await unbindFrom(holderCookies, "google");
      expect(res.status).toBe(404);
      expect(str(await res.json(), "code")).toBe("identity_not_found");
    }
    expect((await unbindFrom(holderCookies, "google")).status).toBe(429);
    expect((await unbindFrom(await reauthed(binder.session, "Tt8wmRc4Yhn!Zp6f"), "google")).status).toBe(204);
  });

  test("removing Google keeps the email method usable and revokes other devices", async () => {
    const user = await signup("unbind-google@example.com");
    const start = await startBind(await reauthed(user.session));
    const started = readStart(start, await start.json());
    await mockGoogle(must(started.url.searchParams.get("nonce"), "nonce"), "id-unbind-google");
    await finishGoogle(started, user.session);
    vi.restoreAllMocks();

    const res = await unbind(await reauthed(user.session), "google");
    expect(res.status).toBe(204);
    const refreshed = cookieOf(res);
    expect(refreshed).not.toBe(user.session);

    expect(str(await (await call("/api/me", { headers: { Cookie: refreshed } })).json(), "id")).toBe(user.id);
    expect(await (await call("/api/me", { headers: { Cookie: user.session } })).json()).toBeNull();

    const google = await loginWithGoogle("id-unbind-google");
    expect(google.id).not.toBe(user.id);
  });

  test("removing email keeps the SSO method usable and invalidates the password", async () => {
    const user = await loginWithGoogle("id-unbind-email");
    const bind = await call("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: await reauthWithGoogle(user.session, "id-unbind-email") },
      body: JSON.stringify({ email: "unbind-email@example.com", password: "Pw7qx9Kz2Vt!mQe" }),
    });
    expect(bind.status).toBe(200);
    await confirmPendingEmail(user.id, "unbind-email@example.com");

    const res = await unbind(await reauthed(user.session, "Pw7qx9Kz2Vt!mQe"), "email");
    expect(res.status).toBe(204);
    const refreshed = cookieOf(res);
    expect(str(await (await call("/api/me", { headers: { Cookie: refreshed } })).json(), "id")).toBe(user.id);

    const login = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: "unbind-email@example.com", password: "Pw7qx9Kz2Vt!mQe" }),
    });
    expect(login.status).toBe(401);

    const overview = IdentitySummarySchema.parse(await (await identities(refreshed)).json());
    expect(overview.email).toBeNull();
    expect(overview.methods).toEqual(["google"]);
    expect(Object.keys(overview.oauth)).toEqual(["google"]);
  });

  test("the reauth window survives the bump on the same device but not on its old version", async () => {
    const user = await loginWithGoogle("id-unbind-window");
    const bind = await call("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: await reauthWithGoogle(user.session, "id-unbind-window") },
      body: JSON.stringify({ email: "unbind-window@example.com", password: "Tt8wmRc4Yhn!Zp6f" }),
    });
    expect(bind.status).toBe(200);
    await confirmPendingEmail(user.id, "unbind-window@example.com");
    const cookies = await reauthed(user.session, "Tt8wmRc4Yhn!Zp6f");
    const oldReauth = must(
      cookieNamed(await reauthWithPassword(user.session, "Tt8wmRc4Yhn!Zp6f"), "socrates_reauth"),
      "reauth cookie",
    );
    const res = await unbind(cookies, "email");
    expect(res.status).toBe(204);
    const refreshed = cookieOf(res);
    const reissued = must(cookieNamed(res, "socrates_reauth"), "reissued reauth cookie");

    const overview = await (
      await call("/api/me/identities", { headers: { Cookie: `${refreshed}; ${reissued}` } })
    ).json();
    expect(field(overview, "reauthExpiresAt")).not.toBeNull();

    const stale = await unbind(`${refreshed}; ${oldReauth}`, "google");
    expect(stale.status).toBe(403);
    expect(str(await stale.json(), "code")).toBe("reauth_required");
  });
});

describe("unverified email claims never own an account (#942)", () => {
  const stale = (): string => new Date(Date.now() - (EMAIL_VERIFY_TTL_HOURS + 1) * 3_600_000).toISOString();

  async function bindAs(request: Call, cookies: string, email: string, password: string): Promise<Response> {
    return request("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: cookies },
      body: JSON.stringify({ email, password }),
    });
  }

  async function emailColumns(id: string) {
    return one<{
      email: string | null;
      password_hash: string | null;
      email_verified_at: string | null;
      pending_email: string | null;
      pending_password_hash: string | null;
    }>(
      env.DB,
      "SELECT email, password_hash, email_verified_at, pending_email, pending_password_hash FROM users WHERE id = $id",
      { id },
    );
  }

  test("bind stages address and password as pending, mails a #bind link, and the link promotes both", async () => {
    const { sent, request } = mailbox();
    const user = await loginWithGoogle("id-942-bind");
    const cookies = await reauthWithGoogle(user.session, "id-942-bind");
    const bind = await bindAs(request, cookies, "bind-942@example.com", "Pw7qx9Kz2Vt!mQe");
    expect(bind.status).toBe(200);

    const staged = must(await emailColumns(user.id), "staged row");
    expect(staged.email).toBeNull();
    expect(staged.password_hash).toBeNull();
    expect(staged.pending_email).toBe("bind-942@example.com");
    expect(staged.pending_password_hash).not.toBeNull();

    const overview = IdentitySummarySchema.parse(await (await identities(cookies)).json());
    expect(overview.email).toBeNull();
    expect(overview.pendingEmail).toBe("bind-942@example.com");
    expect(overview.methods).toEqual(["google"]);

    expect(sent).toHaveLength(1);
    const mail = must(sent[0], "bind mail");
    expect(mail.to).toBe("bind-942@example.com");
    const token = must(mail.text.match(/\/verify-email#bind=([^\s]+)/)?.[1], "bind token");
    const verified = await call("/api/auth/email/change/verify", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ token }),
    });
    expect(verified.status).toBe(204);

    const promoted = must(await emailColumns(user.id), "promoted row");
    expect(promoted.email).toBe("bind-942@example.com");
    expect(promoted.password_hash).toBe(staged.pending_password_hash);
    expect(promoted.email_verified_at).not.toBeNull();
    expect(promoted.pending_email).toBeNull();
    expect(promoted.pending_password_hash).toBeNull();

    const login = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: "bind-942@example.com", password: "Pw7qx9Kz2Vt!mQe" }),
    });
    expect(login.status).toBe(200);
    expect(str(await login.json(), "id")).toBe(user.id);
  });

  test("a later signup with a pending bound address gets a fresh account the SSO holder cannot reach", async () => {
    const attacker = await loginWithGoogle("id-942-attacker");
    const bind = await bindAs(
      call,
      await reauthWithGoogle(attacker.session, "id-942-attacker"),
      "victim-942@example.com",
      "Pw7qx9Kz2Vt!mQe",
    );
    expect(bind.status).toBe(200);
    await run(env.DB, "UPDATE users SET created_at = $at WHERE id = $id", { id: attacker.id, at: stale() });

    const victim = await call("/api/auth/signup", {
      method: "POST",
      headers: json,
      body: JSON.stringify({
        email: "victim-942@example.com",
        password: "Tt8wmRc4Yhn!Zp6f",
        name: "王老師",
        tosAccepted: true,
      }),
    });
    expect(victim.status).toBe(200);
    const victimId = str(await victim.json(), "id");
    expect(victimId).not.toBe(attacker.id);
    const linked = await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM user_identities WHERE user_id = $id", {
      id: victimId,
    });
    expect(linked?.n).toBe(0);

    const again = await loginWithGoogle("id-942-attacker");
    expect(again.id).toBe(attacker.id);

    const late = await verifyPendingEmail(attacker.id, "victim-942@example.com");
    expect(late.status).toBe(409);
    expect(str(await late.json(), "code")).toBe("email_taken");
    expect(must(await emailColumns(attacker.id), "attacker row").email).toBeNull();
  });

  async function legacyUnverified(sub: string, email: string, createdAt: string) {
    const holder = await loginWithGoogle(sub);
    const hash = await hashPassword("Pw7qx9Kz2Vt!mQe");
    await run(
      env.DB,
      "UPDATE users SET email = $email, password_hash = $hash, email_verified_at = NULL, created_at = $at WHERE id = $id",
      { id: holder.id, email, hash, at: createdAt },
    );
    return { ...holder, sub, hash };
  }

  async function signupWith(email: string, name: string): Promise<Response> {
    return call("/api/auth/signup", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email, password: "Tt8wmRc4Yhn!Zp6f", name, tosAccepted: true }),
    });
  }

  async function registerWith(email: string, name: string): Promise<Response> {
    return call("/api/auth/register", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ code: "demo-phil", email, password: "Tt8wmRc4Yhn!Zp6f", name, tosAccepted: true }),
    });
  }

  async function expectReleased(holder: { id: string; sub: string }, claimantId: string): Promise<void> {
    expect(claimantId).not.toBe(holder.id);
    const kept = must(await emailColumns(holder.id), "holder row");
    expect(kept.email).toBeNull();
    expect(kept.password_hash).toBeNull();
    const name = await one<{ name: string }>(env.DB, "SELECT name FROM users WHERE id = $id", { id: holder.id });
    expect(name?.name).toBe(`Google ${holder.sub}`);
    const linked = await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM user_identities WHERE user_id = $id", {
      id: claimantId,
    });
    expect(linked?.n).toBe(0);
    expect((await loginWithGoogle(holder.sub)).id).toBe(holder.id);
  }

  test("signup with a stale unverified address held by an SSO account releases it instead of reusing the account", async () => {
    const holder = await legacyUnverified("id-942-legacy", "legacy-942@example.com", stale());
    const res = await signupWith("legacy-942@example.com", "王老師");
    expect(res.status).toBe(200);
    await expectReleased(holder, str(await res.json(), "id"));
  });

  test("classroom-code register releases a stale unverified address held by an SSO account the same way", async () => {
    const holder = await legacyUnverified("id-942-legacy-reg", "legacy-942-reg@example.com", stale());
    const res = await registerWith("legacy-942-reg@example.com", `王同學${crypto.randomUUID().slice(0, 6)}`);
    expect(res.status).toBe(200);
    await expectReleased(holder, str(await res.json(), "id"));
  });

  test("an unverified address on an SSO account is kept inside the verification window", async () => {
    const holder = await legacyUnverified("id-942-fresh", "fresh-942@example.com", new Date().toISOString());
    const res = await signupWith("fresh-942@example.com", "太早來");
    expect(res.status).toBe(409);
    expect(str(await res.json(), "code")).toBe("email_taken");
    const kept = must(await emailColumns(holder.id), "holder row");
    expect(kept.email).toBe("fresh-942@example.com");
    expect(kept.password_hash).toBe(holder.hash);
  });

  test("a verified address on an SSO account is never released", async () => {
    const holder = await legacyUnverified("id-942-verified", "verified-942@example.com", stale());
    await verifyUserEmail(holder.id);
    const res = await signupWith("verified-942@example.com", "不該成功");
    expect(res.status).toBe(409);
    expect(must(await emailColumns(holder.id), "holder row").email).toBe("verified-942@example.com");
  });

  test("binding an address that a stale unverified SSO account holds releases it and stages the claim", async () => {
    const holder = await legacyUnverified("id-942-legacy-bind", "legacy-942-bind@example.com", stale());
    const claimant = await loginWithGoogle("id-942-claimant");
    const bind = await bindAs(
      call,
      await reauthWithGoogle(claimant.session, "id-942-claimant"),
      "legacy-942-bind@example.com",
      "Tt8wmRc4Yhn!Zp6f",
    );
    expect(bind.status).toBe(200);
    expect(must(await emailColumns(holder.id), "holder row").email).toBeNull();
    await confirmPendingEmail(claimant.id, "legacy-942-bind@example.com");
    expect(must(await emailColumns(claimant.id), "claimant row").email).toBe("legacy-942-bind@example.com");
  });

  test("classroom-code register is not blocked by another account's pending claim", async () => {
    const claimant = await loginWithGoogle("id-942-pending-reg");
    const email = "pending-942-reg@example.com";
    const bind = await bindAs(
      call,
      await reauthWithGoogle(claimant.session, "id-942-pending-reg"),
      email,
      "Pw7qx9Kz2Vt!mQe",
    );
    expect(bind.status).toBe(200);
    const res = await registerWith(email, `李同學${crypto.randomUUID().slice(0, 6)}`);
    expect(res.status).toBe(200);
    expect(str(await res.json(), "id")).not.toBe(claimant.id);
    expect((await verifyPendingEmail(claimant.id, email)).status).toBe(409);
  });

  test("a pending address without a staged password cannot give an SSO-only account an email", async () => {
    const user = await loginWithGoogle("id-942-nohash");
    await run(env.DB, "UPDATE users SET pending_email = $email, pending_email_at = $at WHERE id = $id", {
      id: user.id,
      email: "nohash-942@example.com",
      at: new Date().toISOString(),
    });
    const res = await verifyPendingEmail(user.id, "nohash-942@example.com");
    expect(res.status).toBe(400);
    expect(str(await res.json(), "code")).toBe("verify_token_invalid");
    expect(must(await emailColumns(user.id), "row").email).toBeNull();
  });

  test("unbinding the email method drops a pending change with it", async () => {
    const user = await signup("unbind-pending-942@example.com");
    const start = await startBind(await reauthed(user.session));
    const started = readStart(start, await start.json());
    await mockGoogle(must(started.url.searchParams.get("nonce"), "nonce"), "id-942-unbind-pending");
    await finishGoogle(started, user.session);
    vi.restoreAllMocks();
    await run(env.DB, "UPDATE users SET pending_email = $email, pending_email_at = $at WHERE id = $id", {
      id: user.id,
      email: "unbind-next-942@example.com",
      at: new Date().toISOString(),
    });

    const res = await unbind(await reauthed(user.session), "email");
    expect(res.status).toBe(204);
    const row = must(await emailColumns(user.id), "row");
    expect(row.email).toBeNull();
    expect(row.pending_email).toBeNull();
    expect((await verifyPendingEmail(user.id, "unbind-next-942@example.com")).status).toBe(400);
  });

  test("a lapsed or cancelled pending bind cannot be promoted and drops its staged password", async () => {
    const user = await loginWithGoogle("id-942-lapse");
    const cookies = await reauthWithGoogle(user.session, "id-942-lapse");
    expect((await bindAs(call, cookies, "lapse-942@example.com", "Pw7qx9Kz2Vt!mQe")).status).toBe(200);
    await run(env.DB, "UPDATE users SET pending_email_at = $at WHERE id = $id", {
      id: user.id,
      at: new Date(Date.now() - (EMAIL_CHANGE_TTL_MINUTES + 1) * 60_000).toISOString(),
    });
    const lapsed = await verifyPendingEmail(user.id, "lapse-942@example.com");
    expect(lapsed.status).toBe(400);
    expect(str(await lapsed.json(), "code")).toBe("verify_token_invalid");
    expect(field(await (await identities(cookies)).json(), "pendingEmail")).toBeNull();

    expect((await bindAs(call, cookies, "lapse-942-b@example.com", "Tt8wmRc4Yhn!Zp6f")).status).toBe(200);
    expect(must(await emailColumns(user.id), "restaged row").pending_email).toBe("lapse-942-b@example.com");

    const cancelled = await call("/api/me/email/change/cancel", {
      method: "POST",
      headers: { ...json, Cookie: cookies },
      body: "{}",
    });
    expect(cancelled.status).toBe(204);
    const cleared = must(await emailColumns(user.id), "cleared row");
    expect(cleared.pending_email).toBeNull();
    expect(cleared.pending_password_hash).toBeNull();
    expect((await verifyPendingEmail(user.id, "lapse-942-b@example.com")).status).toBe(400);
    expect(cleared.email).toBeNull();
    expect(cleared.password_hash).toBeNull();
  });
});
