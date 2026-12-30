import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { afterEach, beforeAll, describe, expect, inject, test, vi } from "vitest";
import { seedFixture } from "../src/seed";
import { b64url, sha1Hex } from "@socrates/lib/crypto";
import { hashPassword, issueSessionToken, passwordResetBinding, sealAccountToken } from "@socrates/lib/session";
import { one, run } from "@socrates/lib/d1";
import { PASSWORD_MAX, PASSWORD_MIN } from "@socrates/contract";
import { call, cookieOf, str } from "./helpers";

const migrations = inject("d1Migrations");
const json = { "Content-Type": "application/json" };

const WEAK = "aaaaaaaaaaaaaaa";
const STRONG = "Zx7q-Mw4v-Nt8k-Pp2b";
const LEGACY = "legacy88";

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
});

afterEach(() => {
  vi.restoreAllMocks();
});

type FetchMock = ReturnType<typeof vi.fn>;

async function stubPwned(hit: boolean): Promise<FetchMock> {
  const suffix = hit ? (await sha1Hex(STRONG)).slice(5).toUpperCase() : null;
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith("https://api.pwnedpasswords.com/range/")) {
      return new Response("outbound fetch is not available in tests", { status: 503 });
    }
    return suffix === null
      ? new Response("0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n", { status: 200 })
      : new Response(`${suffix}:7\r\n`, { status: 200 });
  });
}

const signup = (email: string, password: string): Promise<Response> =>
  call("/api/auth/signup", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, password, name: "密碼政策", tosAccepted: true }),
  });

const register = (code: string, email: string, password: string): Promise<Response> =>
  call("/api/auth/register", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ code, email, password, name: "註冊生", tosAccepted: true }),
  });

const login = async (email: string, password: string): Promise<Response> =>
  call("/api/auth/login", { method: "POST", headers: json, body: JSON.stringify({ email, password }) });

const emailOf = (label: string): string => `pw-policy-${label}-${crypto.randomUUID()}@socrates.tw`;

async function sessionOf(email: string, password: string, verified = true): Promise<string> {
  const res = await signup(email, password);
  expect(res.status).toBe(200);
  const id = str(await res.json(), "id");
  if (verified) {
    await run(env.DB, "UPDATE users SET email_verified_at = $at WHERE id = $id AND email_verified_at IS NULL", {
      id,
      at: new Date().toISOString(),
    });
  }
  return cookieOf(res);
}

async function legacyAccount(): Promise<{ email: string; password: string }> {
  const email = emailOf("legacy");
  const hash = await hashPassword(LEGACY);
  await run(
    env.DB,
    "INSERT INTO users (id, name, email, password_hash, lang, email_verified_at, created_at) VALUES ($id, '舊密碼', $email, $hash, 'zh', $at, $at)",
    { id: `u_legacy_${crypto.randomUUID().slice(0, 8)}`, email, hash, at: new Date().toISOString() },
  );
  return { email, password: LEGACY };
}

async function ssoOnlySession(): Promise<{ cookie: string; reauth: string; id: string }> {
  const id = `u_sso_${crypto.randomUUID().replaceAll("-", "").slice(0, 8)}`;
  const at = new Date().toISOString();
  await run(env.DB, "INSERT INTO users (id, name, lang, created_at) VALUES ($id, '純SSO', 'zh', $at)", { id, at });
  await run(
    env.DB,
    "INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at) VALUES ('google', $pid, $id, NULL, $at)",
    { pid: id, id, at },
  );
  const token = await issueSessionToken(
    { env },
    { id, name: "純SSO", isAdmin: false, emailVerified: true, isAnonymous: false },
    0,
  );
  const payload = b64url(
    new TextEncoder().encode(JSON.stringify({ purpose: "reauth", uid: id, ver: 0, exp: Date.now() + 600_000 })),
  );
  const hmac = async (data: string, secret: string): Promise<string> => {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data))));
  };
  const reauth = `${payload}.${await hmac(payload, await hmac("socrates:reauth", "test-auth-secret"))}`;
  return { cookie: `socrates_session=${token}`, reauth: `socrates_reauth=${reauth}`, id };
}

const adminSession = async (): Promise<string> => {
  const res = await login("admin@socrates.tw", "demo-demo");
  expect(res.status).toBe(200);
  return cookieOf(res);
};

const bindEmail = (session: string, reauth: string, email: string, password: string): Promise<Response> =>
  call("/api/me/identities/email", {
    method: "POST",
    headers: { ...json, Cookie: `${session}; ${reauth}` },
    body: JSON.stringify({ email, password }),
  });

describe("password policy (#617): weak passwords are refused at every setting entry", () => {
  test("signup rejects 15+ character weak patterns with 422 weak_password", async () => {
    for (const password of [WEAK, "passwordpassword", "123456781234567"]) {
      const res = await signup(emailOf("weak"), password);
      expect(res.status).toBe(422);
      expect(str(await res.json(), "code")).toBe("weak_password");
    }
  });

  test("signup accepts a strong password while HIBP is unreachable (fail-open) and rejects it on a hit", async () => {
    const failOpen = await signup(emailOf("failopen"), STRONG);
    expect(failOpen.status).toBe(200);
    expect(failOpen.headers.getSetCookie().some((line) => line.startsWith("socrates_session="))).toBe(true);

    const spy = await stubPwned(true);
    const hit = await signup(emailOf("hit"), STRONG);
    expect(hit.status).toBe(422);
    expect(str(await hit.json(), "code")).toBe("common_password");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test("signup accepts a strong password when HIBP misses", async () => {
    await stubPwned(false);
    const res = await signup(emailOf("miss"), STRONG);
    expect(res.status).toBe(200);
  });

  test("register refuses weak passwords before resolving the join code", async () => {
    const res = await register("no-such-code", emailOf("register-weak"), WEAK);
    expect(res.status).toBe(422);
    expect(str(await res.json(), "code")).toBe("weak_password");

    const strong = await register("demo-phil", emailOf("register-ok"), STRONG);
    expect(strong.status).toBe(200);
  });

  test("legacy accounts keep signing in with their short password", async () => {
    const { email, password } = await legacyAccount();
    const res = await login(email, password);
    expect(res.status).toBe(200);
    expect(str(await res.json(), "id")).toBeTruthy();
    const wrong = await login(email, `${LEGACY}9`);
    expect(wrong.status).toBe(401);
  });

  test("me/password refuses weak and leaked new passwords, accepts strong ones", async () => {
    const email = emailOf("change");
    const session = await sessionOf(email, STRONG);
    const change = (newPassword: string): Promise<Response> =>
      call("/api/me/password", {
        method: "POST",
        headers: { ...json, Cookie: session },
        body: JSON.stringify({ currentPassword: STRONG, newPassword }),
      });

    const weak = await change("passwordpassword");
    expect(weak.status).toBe(422);
    expect(str(await weak.json(), "code")).toBe("weak_password");

    await stubPwned(true);
    const pwned = await change(STRONG);
    expect(pwned.status).toBe(422);
    expect(str(await pwned.json(), "code")).toBe("common_password");

    await stubPwned(false);
    const ok = await change(STRONG);
    expect(ok.status).toBe(204);
    const relogin = await login(email, STRONG);
    expect(relogin.status).toBe(200);
  });

  test("password/reset refuses weak passwords on a valid token", async () => {
    const email = emailOf("reset");
    const created = await signup(email, STRONG);
    expect(created.status).toBe(200);
    const row = await one<{ id: string; password_hash: string }>(
      env.DB,
      "SELECT id, password_hash FROM users WHERE email = $email",
      { email },
    );
    if (!row) throw new Error("reset fixture user missing");
    const token = await sealAccountToken(
      { env },
      "password_reset",
      row.id,
      passwordResetBinding(row.password_hash, email),
    );
    const reset = (password: string): Promise<Response> =>
      call("/api/auth/password/reset", {
        method: "POST",
        headers: json,
        body: JSON.stringify({ token, password }),
      });

    const weak = await reset("qwertyuiopasdfghjkl");
    expect(weak.status).toBe(422);
    expect(str(await weak.json(), "code")).toBe("weak_password");

    await stubPwned(true);
    const pwned = await reset(STRONG);
    expect(pwned.status).toBe(422);
    expect(str(await pwned.json(), "code")).toBe("common_password");

    await stubPwned(false);
    const ok = await reset(STRONG);
    expect(ok.status).toBe(204);
  });

  test("identities/email bind refuses weak and leaked passwords for SSO-only accounts", async () => {
    const { cookie, reauth } = await ssoOnlySession();
    const bind = (email: string, password: string): Promise<Response> => bindEmail(cookie, reauth, email, password);

    const weak = await bind(emailOf("bind-weak"), WEAK);
    expect(weak.status).toBe(422);
    expect(str(await weak.json(), "code")).toBe("weak_password");

    await stubPwned(true);
    const pwned = await bind(emailOf("bind-pwned"), STRONG);
    expect(pwned.status).toBe(422);
    expect(str(await pwned.json(), "code")).toBe("common_password");

    await stubPwned(false);
    const ok = await bind(emailOf("bind-ok"), STRONG);
    expect(ok.status).toBe(200);
  });

  test("admin user creation refuses weak passwords and accepts strong ones", async () => {
    const admin = await adminSession();
    const create = (email: string, password: string): Promise<Response> =>
      call("/api/admin/users", {
        method: "POST",
        headers: { ...json, Cookie: admin },
        body: JSON.stringify({ name: "管理建立", email, password }),
      });

    const weak = await create(emailOf("admin-weak"), WEAK);
    expect(weak.status).toBe(422);
    expect(str(await weak.json(), "code")).toBe("weak_password");

    await stubPwned(true);
    const pwned = await create(emailOf("admin-pwned"), STRONG);
    expect(pwned.status).toBe(422);
    expect(str(await pwned.json(), "code")).toBe("common_password");

    await stubPwned(false);
    const ok = await create(emailOf("admin-ok"), STRONG);
    expect(ok.status).toBe(201);
    expect(str(await ok.json(), "email")).toBeTruthy();
  });
});

describe("password length errors (#684): out-of-bound passwords name the rule at every setting entry", () => {
  const tooShort = "a".repeat(PASSWORD_MIN - 1);
  const tooLong = "a".repeat(PASSWORD_MAX + 1);

  test("signup answers password_too_short and password_too_long with the rule values in the message", async () => {
    const short = await signup(emailOf("len-short"), tooShort);
    expect(short.status).toBe(422);
    const shortBody = await short.json();
    expect(str(shortBody, "code")).toBe("password_too_short");
    expect(str(shortBody, "message")).toContain(String(PASSWORD_MIN));

    const long = await signup(emailOf("len-long"), tooLong);
    expect(long.status).toBe(422);
    const longBody = await long.json();
    expect(str(longBody, "code")).toBe("password_too_long");
    expect(str(longBody, "message")).toContain(String(PASSWORD_MAX));
  });

  test("register names the length rule before resolving the join code", async () => {
    const short = await register("no-such-code", emailOf("register-short"), tooShort);
    expect(short.status).toBe(422);
    expect(str(await short.json(), "code")).toBe("password_too_short");

    const long = await register("no-such-code", emailOf("register-long"), tooLong);
    expect(long.status).toBe(422);
    expect(str(await long.json(), "code")).toBe("password_too_long");
  });

  test("password/reset names the length rule before resolving the token", async () => {
    const short = await call("/api/auth/password/reset", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ token: "junk-token", password: tooShort }),
    });
    expect(short.status).toBe(422);
    expect(str(await short.json(), "code")).toBe("password_too_short");

    const long = await call("/api/auth/password/reset", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ token: "junk-token", password: tooLong }),
    });
    expect(long.status).toBe(422);
    expect(str(await long.json(), "code")).toBe("password_too_long");
  });

  test("me/password names the length rule on the new password", async () => {
    const session = await sessionOf(emailOf("len-change"), STRONG);
    const change = (newPassword: string): Promise<Response> =>
      call("/api/me/password", {
        method: "POST",
        headers: { ...json, Cookie: session },
        body: JSON.stringify({ currentPassword: STRONG, newPassword }),
      });

    const short = await change(tooShort);
    expect(short.status).toBe(422);
    expect(str(await short.json(), "code")).toBe("password_too_short");

    const long = await change(tooLong);
    expect(long.status).toBe(422);
    expect(str(await long.json(), "code")).toBe("password_too_long");
  });

  test("identities/email names the length rule for SSO-only accounts", async () => {
    const { cookie, reauth } = await ssoOnlySession();
    const short = await bindEmail(cookie, reauth, emailOf("bind-short"), tooShort);
    expect(short.status).toBe(422);
    expect(str(await short.json(), "code")).toBe("password_too_short");

    const long = await bindEmail(cookie, reauth, emailOf("bind-long"), tooLong);
    expect(long.status).toBe(422);
    expect(str(await long.json(), "code")).toBe("password_too_long");
  });

  test("admin user creation names the length rule", async () => {
    const admin = await adminSession();
    const create = (email: string, password: string): Promise<Response> =>
      call("/api/admin/users", {
        method: "POST",
        headers: { ...json, Cookie: admin },
        body: JSON.stringify({ name: "管理建立", email, password }),
      });

    const short = await create(emailOf("admin-short"), tooShort);
    expect(short.status).toBe(422);
    expect(str(await short.json(), "code")).toBe("password_too_short");

    const long = await create(emailOf("admin-long"), tooLong);
    expect(long.status).toBe(422);
    expect(str(await long.json(), "code")).toBe("password_too_long");
  });

  test("a broken email keeps the generic validation code even when the password is also out of bounds", async () => {
    const res = await signup("not-an-email", tooShort);
    expect(res.status).toBe(422);
    expect(str(await res.json(), "code")).toBe("validation");
  });

  test("login keeps generic validation for out-of-bound passwords", async () => {
    const tooLong = await login(emailOf("login-long"), "a".repeat(PASSWORD_MAX + 1));
    expect(tooLong.status).toBe(422);
    expect(str(await tooLong.json(), "code")).toBe("validation");

    const tooShort = await login(emailOf("login-short"), "a".repeat(7));
    expect(tooShort.status).toBe(422);
    expect(str(await tooShort.json(), "code")).toBe("validation");
  });
});
