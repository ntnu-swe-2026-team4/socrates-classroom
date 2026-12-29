import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { one, run } from "@socrates/lib/d1";
import { issueSessionToken, passwordResetBinding, sealAccountToken } from "@socrates/lib/session";
import { call, field, must, scopedEnv, str, workerFetch } from "./helpers";

interface SentEmail {
  to: string;
  from: string;
  subject: string;
  text: string;
}

type Call = (path: string, init?: RequestInit) => Promise<Response>;

const migrations = inject("d1Migrations");
const json = { "Content-Type": "application/json" };

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
});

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

async function signupAt(email: string): Promise<{ id: string; session: string }> {
  const res = await call("/api/auth/signup", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, password: "Pw7qx9Kz2Vt!mQe", name: "換信測試", tosAccepted: true }),
  });
  expect(res.status).toBe(200);
  const id = str(await res.json(), "id");
  await run(env.DB, "UPDATE users SET email_verified_at = $at WHERE id = $id AND email_verified_at IS NULL", {
    id,
    at: new Date().toISOString(),
  });
  return { id, session: must(res.headers.getSetCookie()[0]?.split(";")[0], "session cookie") };
}

async function reauthOf(session: string): Promise<string> {
  const res = await call("/api/auth/reauth/password", {
    method: "POST",
    headers: { ...json, Cookie: session },
    body: JSON.stringify({ password: "Pw7qx9Kz2Vt!mQe" }),
  });
  expect(res.status).toBe(200);
  return reauthCookie(res);
}

function reauthCookie(res: Response): string {
  return must(
    res.headers
      .getSetCookie()
      .find((line) => line.startsWith("socrates_reauth="))
      ?.split(";")[0],
    "reauth cookie",
  );
}

async function requestChange(request: Call, session: string, email: string, reauth: string): Promise<Response> {
  return request("/api/me/email/change", {
    method: "POST",
    headers: { ...json, Cookie: `${session}; ${reauth}` },
    body: JSON.stringify({ email }),
  });
}

function tokenOf(mail: SentEmail, fragment: string): string {
  const match = mail.text.match(new RegExp(`${fragment}=([^\\s]+)`));
  return must(match?.[1], `token in mail fragment ${fragment}`);
}

describe("email change (#463: pending_email, dual mails, atomic promote)", () => {
  test("request keeps users.email intact and sends verify+notice mails", async () => {
    const { request, sent } = mailbox();
    const oldEmail = `old-${crypto.randomUUID()}@example.com`;
    const newEmail = `new-${crypto.randomUUID()}@example.com`;
    const { id, session } = await signupAt(oldEmail);
    const reauth = await reauthOf(session);

    const res = await requestChange(request, session, newEmail, reauth);
    expect(res.status).toBe(204);

    const row = await one<{ email: string | null; pending_email: string | null }>(
      env.DB,
      "SELECT email, pending_email FROM users WHERE id = $id",
      { id },
    );
    expect(row?.email).toBe(oldEmail);
    expect(row?.pending_email).toBe(newEmail);

    const identities = await request("/api/me/identities", { headers: { Cookie: `${session}; ${reauth}` } });
    expect(identities.status).toBe(200);
    expect(str(await identities.json(), "pendingEmail")).toBe(newEmail);

    const verifyMail = sent.find((mail) => mail.to === newEmail);
    expect(verifyMail?.text).toContain("換信測試");
    const noticeMail = sent.find((mail) => mail.to === oldEmail);
    expect(noticeMail?.text).toContain(newEmail);
  });

  test("no reauth is rejected", async () => {
    const { request } = mailbox();
    const { session } = await signupAt(`noreauth-${crypto.randomUUID()}@example.com`);
    const res = await request("/api/me/email/change", {
      method: "POST",
      headers: { ...json, Cookie: session },
      body: JSON.stringify({ email: `x-${crypto.randomUUID()}@example.com` }),
    });
    expect(res.status).toBe(403);
    expect(str(await res.json(), "code")).toBe("reauth_required");
  });

  test("verify promotes atomically; old sessions survive; old address loses login", async () => {
    const { request, sent } = mailbox();
    const oldEmail = `promote-old-${crypto.randomUUID()}@example.com`;
    const newEmail = `promote-new-${crypto.randomUUID()}@example.com`;
    const { id, session } = await signupAt(oldEmail);
    const reauth = await reauthOf(session);
    await requestChange(request, session, newEmail, reauth);
    const verifyMail = must(
      sent.find((mail) => mail.to === newEmail),
      "verify mail",
    );

    const verified = await request("/api/auth/email/change/verify", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ token: tokenOf(verifyMail, "#change") }),
    });
    expect(verified.status).toBe(204);

    const row = await one<{ email: string | null; pending_email: string | null; email_verified_at: string | null }>(
      env.DB,
      "SELECT email, pending_email, email_verified_at FROM users WHERE id = $id",
      { id },
    );
    expect(row?.email).toBe(newEmail);
    expect(row?.pending_email).toBeNull();
    expect(row?.email_verified_at).not.toBeNull();

    const me = await request("/api/me", { headers: { Cookie: session } });
    expect(me.status).toBe(200);
    expect(str(await me.json(), "id")).toBe(id);

    const loginNew = await request("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: newEmail, password: "Pw7qx9Kz2Vt!mQe" }),
    });
    expect(loginNew.status).toBe(200);
    const loginOld = await request("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: oldEmail, password: "Pw7qx9Kz2Vt!mQe" }),
    });
    expect(loginOld.status).toBe(401);

    const replay = await request("/api/auth/email/change/verify", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ token: tokenOf(verifyMail, "#change") }),
    });
    expect(replay.status).toBe(400);
  });

  test("an address owned by another account is rejected", async () => {
    const { request } = mailbox();
    const target = `taken-target-${crypto.randomUUID()}@example.com`;
    await signupAt(target);
    const { session } = await signupAt(`taken-old-${crypto.randomUUID()}@example.com`);
    const reauth = await reauthOf(session);
    const res = await requestChange(request, session, target, reauth);
    expect(res.status).toBe(409);
    expect(str(await res.json(), "code")).toBe("email_taken");
  });

  test("a pending claim never blocks signup; the claimant's late verify answers email_taken (#942)", async () => {
    const { request, sent } = mailbox();
    const oldEmail = `squat-old-${crypto.randomUUID()}@example.com`;
    const claimed = `squat-target-${crypto.randomUUID()}@example.com`;
    const { id, session } = await signupAt(oldEmail);
    const reauth = await reauthOf(session);
    for (let round = 0; round < 2; round += 1) {
      expect((await requestChange(request, session, claimed, reauth)).status).toBe(204);
    }

    const signup = await request("/api/auth/signup", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: claimed, password: "Tt8wmRc4Yhn!Zp6f", name: "王老師", tosAccepted: true }),
    });
    expect(signup.status).toBe(200);
    expect(str(await signup.json(), "id")).not.toBe(id);

    const verifyMail = must(
      sent.find((mail) => mail.to === claimed && mail.text.includes("#change=")),
      "verify mail",
    );
    const late = await request("/api/auth/email/change/verify", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ token: tokenOf(verifyMail, "#change") }),
    });
    expect(late.status).toBe(409);
    expect(str(await late.json(), "code")).toBe("email_taken");
    const row = await one<{ email: string | null }>(env.DB, "SELECT email FROM users WHERE id = $id", { id });
    expect(row?.email).toBe(oldEmail);
  });

  test("two accounts may stage the same address; the first to confirm owns it (#942)", async () => {
    const { request, sent } = mailbox();
    const target = `race-target-${crypto.randomUUID()}@example.com`;
    const firstOld = `race-a-${crypto.randomUUID()}@example.com`;
    const secondOld = `race-b-${crypto.randomUUID()}@example.com`;
    const first = await signupAt(firstOld);
    const second = await signupAt(secondOld);
    expect((await requestChange(request, first.session, target, await reauthOf(first.session))).status).toBe(204);
    expect((await requestChange(request, second.session, target, await reauthOf(second.session))).status).toBe(204);

    const mails = sent.filter((mail) => mail.to === target);
    expect(mails).toHaveLength(2);
    const verify = (mail: SentEmail): Promise<Response> =>
      request("/api/auth/email/change/verify", {
        method: "POST",
        headers: json,
        body: JSON.stringify({ token: tokenOf(mail, "#change") }),
      });
    expect((await verify(must(mails[1], "second mail"))).status).toBe(204);
    const loser = await verify(must(mails[0], "first mail"));
    expect(loser.status).toBe(409);
    expect(str(await loser.json(), "code")).toBe("email_taken");

    const rows = await Promise.all(
      [first.id, second.id].map((id) =>
        one<{ email: string | null }>(env.DB, "SELECT email FROM users WHERE id = $id", { id }),
      ),
    );
    expect(rows.map((row) => row?.email)).toEqual([firstOld, target]);
  });

  test("changing or resetting the password drops a pending email change (#942)", async () => {
    const { request, sent } = mailbox();
    for (const how of ["change", "reset"] as const) {
      const oldEmail = `cred-${how}-old-${crypto.randomUUID()}@example.com`;
      const staged = `cred-${how}-new-${crypto.randomUUID()}@example.com`;
      const { id, session } = await signupAt(oldEmail);
      const reauth = await reauthOf(session);
      expect((await requestChange(request, session, staged, reauth)).status).toBe(204);
      const verifyMail = must(
        sent.find((mail) => mail.to === staged),
        "verify mail",
      );

      if (how === "change") {
        const changed = await request("/api/me/password", {
          method: "POST",
          headers: { ...json, Cookie: `${session}; ${reauth}` },
          body: JSON.stringify({ currentPassword: "Pw7qx9Kz2Vt!mQe", newPassword: "Tt8wmRc4Yhn!Zp6f" }),
        });
        expect(changed.status).toBe(204);
      } else {
        const current = must(
          await one<{ password_hash: string }>(env.DB, "SELECT password_hash FROM users WHERE id = $id", { id }),
          "user row",
        );
        const token = await sealAccountToken(
          { env },
          "password_reset",
          id,
          passwordResetBinding(current.password_hash, oldEmail),
        );
        const reset = await request("/api/auth/password/reset", {
          method: "POST",
          headers: json,
          body: JSON.stringify({ token, password: "Tt8wmRc4Yhn!Zp6f" }),
        });
        expect(reset.status).toBe(204);
      }

      const late = await request("/api/auth/email/change/verify", {
        method: "POST",
        headers: json,
        body: JSON.stringify({ token: tokenOf(verifyMail, "#change") }),
      });
      expect(late.status).toBe(400);
      const row = await one<{ email: string | null; pending_email: string | null }>(
        env.DB,
        "SELECT email, pending_email FROM users WHERE id = $id",
        { id },
      );
      expect(row).toEqual({ email: oldEmail, pending_email: null });
    }
  });

  test("cancel by token clears the pending claim; a late verify fails", async () => {
    const { request, sent } = mailbox();
    const oldEmail = `cancel-old-${crypto.randomUUID()}@example.com`;
    const newEmail = `cancel-new-${crypto.randomUUID()}@example.com`;
    const { session } = await signupAt(oldEmail);
    const reauth = await reauthOf(session);
    await requestChange(request, session, newEmail, reauth);
    const notice = must(
      sent.find((mail) => mail.to === oldEmail),
      "notice mail",
    );

    const cancelled = await request("/api/me/email/change/cancel", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ token: tokenOf(notice, "#cancel") }),
    });
    expect(cancelled.status).toBe(204);

    const verifyMail = must(
      sent.find((mail) => mail.to === newEmail),
      "verify mail",
    );
    const late = await request("/api/auth/email/change/verify", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ token: tokenOf(verifyMail, "#change") }),
    });
    expect(late.status).toBe(400);

    const garbage = await request("/api/me/email/change/cancel", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ token: "not-a-token" }),
    });
    expect(garbage.status).toBe(400);
  });

  test("cancel with session+reauth clears the claim", async () => {
    const { request } = mailbox();
    const oldEmail = `sc-old-${crypto.randomUUID()}@example.com`;
    const newEmail = `sc-new-${crypto.randomUUID()}@example.com`;
    const { session } = await signupAt(oldEmail);
    const reauth = await reauthOf(session);
    await requestChange(request, session, newEmail, reauth);
    const res = await request("/api/me/email/change/cancel", {
      method: "POST",
      headers: { ...json, Cookie: `${session}; ${reauth}` },
      body: "{}",
    });
    expect(res.status).toBe(204);
    const row = await one<{ pending_email: string | null }>(
      env.DB,
      "SELECT pending_email FROM users WHERE email = $email",
      { email: oldEmail },
    );
    expect(row?.pending_email).toBeNull();
    const identities = await request("/api/me/identities", { headers: { Cookie: `${session}; ${reauth}` } });
    expect(field(await identities.json(), "pendingEmail")).toBeNull();
  });

  test("SSO-only accounts are directed to the bind flow (#138)", async () => {
    const { request } = mailbox();
    const id = `u_sso_${crypto.randomUUID().replaceAll("-", "").slice(0, 8)}`;
    await run(env.DB, "INSERT INTO users (id, name, lang, created_at) VALUES ($id, '純SSO', 'zh', $at)", {
      id,
      at: new Date().toISOString(),
    });
    await run(
      env.DB,
      "INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at) VALUES ('google', $pid, $id, NULL, $at)",
      { pid: id, id, at: new Date().toISOString() },
    );
    const token = await issueSessionToken(
      { env },
      { id, name: "純SSO", isAdmin: false, emailVerified: false, isAnonymous: false },
      0,
    );
    const res = await request("/api/me/email/change", {
      method: "POST",
      headers: { ...json, Cookie: `socrates_session=${token}` },
      body: JSON.stringify({ email: `sso-${crypto.randomUUID()}@example.com` }),
    });
    expect(res.status).toBe(409);
    expect(str(await res.json(), "code")).toBe("email_not_set");
  });

  test("changing to the current email is a no-op without mails", async () => {
    const { request, sent } = mailbox();
    const email = `noop-${crypto.randomUUID()}@example.com`;
    const { session } = await signupAt(email);
    const reauth = await reauthOf(session);
    const res = await requestChange(request, session, email, reauth);
    expect(res.status).toBe(204);
    expect(sent.length).toBe(0);
  });

  test("an expired pending email is displayed as no pending (#602)", async () => {
    const { request } = mailbox();
    const oldEmail = `expired-old-${crypto.randomUUID()}@example.com`;
    const newEmail = `expired-new-${crypto.randomUUID()}@example.com`;
    const { id, session } = await signupAt(oldEmail);
    const reauth = await reauthOf(session);
    await requestChange(request, session, newEmail, reauth);

    const fresh = await request("/api/me/identities", { headers: { Cookie: `${session}; ${reauth}` } });
    expect(str(await fresh.json(), "pendingEmail")).toBe(newEmail);

    await run(env.DB, "UPDATE users SET pending_email_at = $at WHERE id = $id", {
      id,
      at: new Date(Date.now() - 31 * 60_000).toISOString(),
    });
    const lapsed = await request("/api/me/identities", { headers: { Cookie: `${session}; ${reauth}` } });
    expect(field(await lapsed.json(), "pendingEmail")).toBeNull();
  });

  test("a lapsed pending claim cannot be promoted even while its token is still alive (#602)", async () => {
    const { request, sent } = mailbox();
    const oldEmail = `lapse-old-${crypto.randomUUID()}@example.com`;
    const newEmail = `lapse-new-${crypto.randomUUID()}@example.com`;
    const { id, session } = await signupAt(oldEmail);
    const reauth = await reauthOf(session);
    await requestChange(request, session, newEmail, reauth);
    const verifyMail = must(
      sent.find((mail) => mail.to === newEmail),
      "verify mail",
    );

    await run(env.DB, "UPDATE users SET pending_email_at = $at WHERE id = $id", {
      id,
      at: new Date(Date.now() - 31 * 60_000).toISOString(),
    });
    const lapsed = await request("/api/auth/email/change/verify", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ token: tokenOf(verifyMail, "#change") }),
    });
    expect(lapsed.status).toBe(400);
    expect(str(await lapsed.json(), "code")).toBe("verify_token_invalid");

    const row = await one<{ email: string | null; pending_email: string | null }>(
      env.DB,
      "SELECT email, pending_email FROM users WHERE id = $id",
      { id },
    );
    expect(row?.email).toBe(oldEmail);
    expect(row?.pending_email).toBe(newEmail);
  });

  test("POST /me/email/change is rate limited per user, not per IP (#821)", async () => {
    const { request } = mailbox();
    const a = await signupAt(`email-limit-a-${crypto.randomUUID()}@socrates.tw`);
    const reauthA = await reauthOf(a.session);
    for (let i = 0; i < 10; i += 1) {
      const res = await request("/api/me/email/change", {
        method: "POST",
        headers: { ...json, Cookie: `${a.session}; ${reauthA}`, "CF-Connecting-IP": "203.0.113.94" },
        body: JSON.stringify({ email: `email-limit-a-${i}@socrates.tw` }),
      });
      expect(res.status).toBe(204);
    }
    const limited = await request("/api/me/email/change", {
      method: "POST",
      headers: { ...json, Cookie: `${a.session}; ${reauthA}`, "CF-Connecting-IP": "203.0.113.94" },
      body: JSON.stringify({ email: "email-limit-a-over@socrates.tw" }),
    });
    expect(limited.status).toBe(429);
    expect(str(await limited.json(), "code")).toBe("rate_limited");

    const b = await signupAt(`email-limit-b-${crypto.randomUUID()}@socrates.tw`);
    const other = await request("/api/me/email/change", {
      method: "POST",
      headers: { ...json, Cookie: `${b.session}; ${await reauthOf(b.session)}`, "CF-Connecting-IP": "203.0.113.94" },
      body: JSON.stringify({ email: `email-limit-b-${crypto.randomUUID()}@socrates.tw` }),
    });
    expect(other.status).toBe(204);
  });
});
