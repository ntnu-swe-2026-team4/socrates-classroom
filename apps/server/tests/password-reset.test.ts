import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { LANGUAGES } from "@socrates/contract";
import { one, run } from "@socrates/lib/d1";
import { type AccountTokenPurpose, hashPassword, passwordResetBinding, sealAccountToken } from "@socrates/lib/session";
import { cookieOf, expiredAccountToken, must, scopedEnv, str, workerFetch } from "./helpers";

interface SentEmail {
  to: string;
  from: string;
  subject: string;
  text: string;
}

const json = { "Content-Type": "application/json" };
const BASE = "https://socrates.test";

beforeAll(async () => {
  await applyD1Migrations(env.DB, inject("d1Migrations"));
});

type Delivery = "delivered" | "missing" | "failing";

function mailbox(delivery: Delivery = "delivered") {
  const sent: SentEmail[] = [];
  const binding = {
    send: async (message: SentEmail) => {
      if (delivery === "failing") throw new Error("send failed");
      sent.push(message);
      return { messageId: "m" };
    },
  };
  const scoped = scopedEnv({
    SEND_EMAIL: delivery === "missing" ? undefined : binding,
    ALERT_FROM_EMAIL: "noreply@socrates.test",
    PUBLIC_BASE_URL: BASE,
  });
  const request = async (path: string, init: RequestInit = {}): Promise<Response> => {
    const pending: Promise<unknown>[] = [];
    const res = await workerFetch(scoped, new Request(`http://worker.test${path}`, init), (promise) => {
      pending.push(promise);
    });
    await Promise.all(pending);
    return res;
  };
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    request(path, { method: "POST", headers: { ...json, ...headers }, body: JSON.stringify(body) });
  return { sent, request, post };
}

type Mailbox = ReturnType<typeof mailbox>;

function freshEmail(): string {
  return `reset-${crypto.randomUUID()}@example.com`;
}

async function signup(m: Mailbox, email: string, password: string, lang = "zh-TW") {
  const res = await m.post(
    "/api/auth/signup",
    { email, password, name: "重設測試", tosAccepted: true },
    { "Accept-Language": lang },
  );
  expect(res.status).toBe(200);
  const user = await res.json();
  return { id: str(user, "id"), cookie: cookieOf(res) };
}

function resetMails(m: Mailbox): SentEmail[] {
  return m.sent.filter((mail) => mail.text.includes("/reset-password#token="));
}

function tokenOf(mail: SentEmail): string {
  const token = must(/#token=([A-Za-z0-9_\-.]+)/.exec(mail.text), "reset token")[1];
  if (token === undefined) throw new Error("reset token group missing");
  return token;
}

async function requestLink(m: Mailbox, email: string): Promise<string> {
  const before = m.sent.length;
  const res = await m.post("/api/auth/password/forgot", { email });
  expect(res.status).toBe(204);
  expect(m.sent).toHaveLength(before + 1);
  return tokenOf(must(m.sent.at(-1), "latest email"));
}

const reset = (m: Mailbox, token: string, password: string) => m.post("/api/auth/password/reset", { token, password });

async function codeOf(res: Response): Promise<string> {
  return str(await res.json(), "code");
}

async function loginStatus(m: Mailbox, email: string, password: string): Promise<number> {
  return (await m.post("/api/auth/login", { email, password })).status;
}

async function bindingOf(id: string): Promise<string> {
  const row = await one<{ password_hash: string; email: string }>(
    env.DB,
    "SELECT password_hash, email FROM users WHERE id = $id",
    { id },
  );
  const record = must(row, "user row");
  return passwordResetBinding(record.password_hash, record.email);
}

async function sealedToken(purpose: AccountTokenPurpose, uid: string): Promise<string> {
  return sealAccountToken({ env }, purpose, uid, await bindingOf(uid));
}

describe("password reset (#230)", () => {
  test("forgot for an email account → 204 and one mail carrying the reset link", async () => {
    const m = mailbox();
    const email = freshEmail();
    await signup(m, email, "Pw7qx9Kz2Vt!mQe");

    const res = await m.post("/api/auth/password/forgot", { email: email.toUpperCase() });

    expect(res.status).toBe(204);
    const mails = resetMails(m);
    expect(mails).toHaveLength(1);
    expect(must(mails[0], "reset mail").to).toBe(email);
    expect(must(mails[0], "reset mail").from).toBe("noreply@socrates.test");
    expect(must(mails[0], "reset mail").text).toContain(`${BASE}/reset-password#token=`);
  });

  test("forgot for unknown, passwordless and disabled accounts → 204 and no mail", async () => {
    const m = mailbox();
    const passwordless = freshEmail();
    await run(env.DB, "INSERT INTO users (id, name, email, lang, created_at) VALUES ($id, $name, $email, 'zh', $at)", {
      id: `u_${crypto.randomUUID()}`,
      name: "無密碼",
      email: passwordless,
      at: new Date().toISOString(),
    });
    const disabled = freshEmail();
    const account = await signup(m, disabled, "Pw7qx9Kz2Vt!mQe");
    await run(env.DB, "UPDATE users SET disabled_at = $at WHERE id = $id", {
      id: account.id,
      at: new Date().toISOString(),
    });

    for (const email of [freshEmail(), passwordless, disabled]) {
      const res = await m.post("/api/auth/password/forgot", { email });
      expect(res.status).toBe(204);
    }
    expect(resetMails(m)).toHaveLength(0);
  });

  test("reset → 204, old password 401, new password 200; reusing the link → 400 reset_token_invalid", async () => {
    const m = mailbox();
    const email = freshEmail();
    await signup(m, email, "Pw7qx9Kz2Vt!mQe");
    const token = await requestLink(m, email);

    expect((await reset(m, token, "Tt8wmRc4Yhn!Zp6f")).status).toBe(204);
    expect(await loginStatus(m, email, "Pw7qx9Kz2Vt!mQe")).toBe(401);
    expect(await loginStatus(m, email, "Tt8wmRc4Yhn!Zp6f")).toBe(200);

    const again = await reset(m, token, "newer-password-1");
    expect(again.status).toBe(400);
    expect(await codeOf(again)).toBe("reset_token_invalid");
  });

  test("two links outstanding: using one → the other 400 reset_token_invalid", async () => {
    const m = mailbox();
    const email = freshEmail();
    const account = await signup(m, email, "Pw7qx9Kz2Vt!mQe");
    const first = await requestLink(m, email);
    const second = await sealedToken("password_reset", account.id);

    expect((await reset(m, first, "Tt8wmRc4Yhn!Zp6f")).status).toBe(204);
    const stale = await reset(m, second, "other-password-1");
    expect(stale.status).toBe(400);
    expect(await codeOf(stale)).toBe("reset_token_invalid");
  });

  test("concurrent resets with one link → exactly one 204, the other 400", async () => {
    const m = mailbox();
    const email = freshEmail();
    await signup(m, email, "Pw7qx9Kz2Vt!mQe");
    const token = await requestLink(m, email);

    const results = await Promise.all([reset(m, token, "Pw7qx9Kz2Vt!mQe"), reset(m, token, "Tt8wmRc4Yhn!Zp6f")]);

    expect(results.map((res) => res.status).sort((a, b) => a - b)).toEqual([204, 400]);
  });

  test("reset bumps session_version → an existing session reads /me as null", async () => {
    const m = mailbox();
    const email = freshEmail();
    const { cookie } = await signup(m, email, "Pw7qx9Kz2Vt!mQe");
    const token = await requestLink(m, email);

    expect((await reset(m, token, "Tt8wmRc4Yhn!Zp6f")).status).toBe(204);

    const me = await m.request("/api/me", { headers: { Cookie: cookie } });
    expect(await me.json()).toBeNull();
  });

  test("expired link → 400 reset_token_invalid", async () => {
    const m = mailbox();
    const account = await signup(m, freshEmail(), "Pw7qx9Kz2Vt!mQe");
    const token = await expiredAccountToken("password_reset", account.id, await bindingOf(account.id));

    const res = await reset(m, token, "Tt8wmRc4Yhn!Zp6f");

    expect(res.status).toBe(400);
    expect(await codeOf(res)).toBe("reset_token_invalid");
  });

  test("tampered or malformed links → 400 reset_token_invalid and the targeted account is untouched", async () => {
    const m = mailbox();
    const victim = freshEmail();
    const victimAccount = await signup(m, victim, "Pw7qx9Kz2Vt!mQe");
    const attacker = freshEmail();
    await signup(m, attacker, "Pw7qx9Kz2Vt!mQe");
    const token = await requestLink(m, attacker);
    const [payload = "", signature = ""] = token.split(".");
    const decoded: Record<string, unknown> = JSON.parse(atob(payload.replaceAll("-", "+").replaceAll("_", "/")));
    const forged = btoa(JSON.stringify({ ...decoded, uid: victimAccount.id }))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "");
    const flipped = `${payload}.${signature.startsWith("A") ? "B" : "A"}${signature.slice(1)}`;

    for (const bad of [`${forged}.${signature}`, flipped, "not-a-token", ""]) {
      const res = await reset(m, bad, "Tt8wmRc4Yhn!Zp6f");
      expect(res.status).toBe(400);
      expect(await codeOf(res)).toBe("reset_token_invalid");
    }
    expect(await loginStatus(m, victim, "Pw7qx9Kz2Vt!mQe")).toBe(200);
  });

  test("link signed for another purpose → 400 reset_token_invalid", async () => {
    const m = mailbox();
    const account = await signup(m, freshEmail(), "Pw7qx9Kz2Vt!mQe");
    const token = await sealedToken("email_verify", account.id);

    const res = await reset(m, token, "Tt8wmRc4Yhn!Zp6f");

    expect(res.status).toBe(400);
    expect(await codeOf(res)).toBe("reset_token_invalid");
  });

  test("password changed elsewhere → outstanding links 400 reset_token_invalid", async () => {
    const m = mailbox();
    const email = freshEmail();
    const account = await signup(m, email, "Pw7qx9Kz2Vt!mQe");
    const token = await requestLink(m, email);
    await run(env.DB, "UPDATE users SET password_hash = $hash WHERE id = $id", {
      id: account.id,
      hash: await hashPassword("changed-elsewhere-1"),
    });

    const res = await reset(m, token, "Tt8wmRc4Yhn!Zp6f");

    expect(res.status).toBe(400);
    expect(await codeOf(res)).toBe("reset_token_invalid");
  });

  test("email changed elsewhere → outstanding links 400 reset_token_invalid", async () => {
    const m = mailbox();
    const email = freshEmail();
    const account = await signup(m, email, "Pw7qx9Kz2Vt!mQe");
    const token = await requestLink(m, email);
    await run(env.DB, "UPDATE users SET email = $email WHERE id = $id", { id: account.id, email: freshEmail() });

    const res = await reset(m, token, "Tt8wmRc4Yhn!Zp6f");

    expect(res.status).toBe(400);
    expect(await codeOf(res)).toBe("reset_token_invalid");
  });

  test("new password under the signup minimum → 422, the link stays usable", async () => {
    const m = mailbox();
    const email = freshEmail();
    await signup(m, email, "Pw7qx9Kz2Vt!mQe");
    const token = await requestLink(m, email);

    expect((await reset(m, token, "short")).status).toBe(422);
    expect((await reset(m, token, "Tt8wmRc4Yhn!Zp6f")).status).toBe(204);
  });

  test("mail template follows users.lang: every contract locale gets its own subject", async () => {
    const m = mailbox();

    for (const { locale: lang } of LANGUAGES) {
      const email = freshEmail();
      await signup(m, email, "Pw7qx9Kz2Vt!mQe", lang);
      await requestLink(m, email);
    }

    const subjects = resetMails(m).map((mail) => mail.subject);
    expect(subjects.every((subject) => subject.length > 0)).toBe(true);
    expect(new Set(subjects).size).toBe(LANGUAGES.length);
  });

  test("account disabled after the link was mailed → 400 reset_token_invalid", async () => {
    const m = mailbox();
    const email = freshEmail();
    const account = await signup(m, email, "Pw7qx9Kz2Vt!mQe");
    const token = await requestLink(m, email);
    await run(env.DB, "UPDATE users SET disabled_at = $at WHERE id = $id", {
      id: account.id,
      at: new Date().toISOString(),
    });

    const res = await reset(m, token, "Tt8wmRc4Yhn!Zp6f");

    expect(res.status).toBe(400);
    expect(await codeOf(res)).toBe("reset_token_invalid");
  });

  test("missing or failing mail binding → forgot still 204 (fail-open)", async () => {
    for (const delivery of ["missing", "failing"] as const) {
      const m = mailbox(delivery);
      const email = freshEmail();
      await signup(m, email, "Pw7qx9Kz2Vt!mQe");

      const res = await m.post("/api/auth/password/forgot", { email });

      expect(res.status).toBe(204);
      expect(m.sent).toHaveLength(0);
    }
  });
});

describe("password reset rate limits (#230)", () => {
  test("forgot: calls 1-5 → 204, the 6th inside one minute → 429 rate_limited", async () => {
    const m = mailbox();
    const headers = { "CF-Connecting-IP": "198.51.100.230" };
    let last: Response | null = null;
    for (let i = 0; i < 6; i += 1) {
      last = await m.post("/api/auth/password/forgot", { email: freshEmail() }, headers);
      if (i < 5) expect(last.status).toBe(204);
    }
    expect(last?.status).toBe(429);
    expect(await codeOf(must(last, "rate-limit response"))).toBe("rate_limited");
  });

  test("reset: calls 1-10 → 400, the 11th inside one minute → 429 rate_limited", async () => {
    const m = mailbox();
    const headers = { "CF-Connecting-IP": "198.51.100.231" };
    let last: Response | null = null;
    for (let i = 0; i < 11; i += 1) {
      last = await m.post("/api/auth/password/reset", { token: "not-a-token", password: "Tt8wmRc4Yhn!Zp6f" }, headers);
      if (i < 10) expect(last.status).toBe(400);
    }
    expect(last?.status).toBe(429);
    expect(await codeOf(must(last, "rate-limit response"))).toBe("rate_limited");
  });
});

describe("password forgot per-email cooldown (#393)", () => {
  test("second forgot for the same email within cooldown returns 204 silently across IPs and casing", async () => {
    const m = mailbox();
    const email = freshEmail();
    await signup(m, email, "Pw7qx9Kz2Vt!mQe");

    const first = await m.post("/api/auth/password/forgot", { email }, { "CF-Connecting-IP": "198.51.100.10" });
    const second = await m.post(
      "/api/auth/password/forgot",
      { email: email.toUpperCase() },
      { "CF-Connecting-IP": "198.51.100.11" },
    );

    expect(first.status).toBe(204);
    expect(second.status).toBe(204);
    expect(resetMails(m)).toHaveLength(1);
  });

  test("cooldown for one email does not suppress a different email", async () => {
    const m = mailbox();
    const firstEmail = freshEmail();
    const secondEmail = freshEmail();
    await signup(m, firstEmail, "Pw7qx9Kz2Vt!mQe");
    await signup(m, secondEmail, "Pw7qx9Kz2Vt!mQe");

    expect((await m.post("/api/auth/password/forgot", { email: firstEmail })).status).toBe(204);
    expect((await m.post("/api/auth/password/forgot", { email: firstEmail })).status).toBe(204);
    expect((await m.post("/api/auth/password/forgot", { email: secondEmail })).status).toBe(204);

    expect(resetMails(m).map((mail) => mail.to)).toEqual([firstEmail, secondEmail]);
  });

  test("concurrent forgot requests for the same email send only one mail", async () => {
    const m = mailbox();
    const email = freshEmail();
    await signup(m, email, "Pw7qx9Kz2Vt!mQe");

    const responses = await Promise.all([
      m.post("/api/auth/password/forgot", { email }, { "CF-Connecting-IP": "198.51.100.12" }),
      m.post("/api/auth/password/forgot", { email }, { "CF-Connecting-IP": "198.51.100.13" }),
    ]);

    expect(responses.map((res) => res.status)).toEqual([204, 204]);
    expect(resetMails(m)).toHaveLength(1);
  });
});
