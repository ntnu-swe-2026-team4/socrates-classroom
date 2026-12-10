import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { beforeAll, describe, expect, inject, it } from "vitest";
import type { Lang } from "@socrates/contract";
import type { SessionLookup } from "@socrates/lib/http";
import { b64url } from "@socrates/lib/crypto";
import { all, run } from "@socrates/lib/d1";
import { fetchPage, pageBounds } from "@socrates/lib/pagination";
import {
  DUMMY_HASH,
  type AccountTokenPurpose,
  REAUTH_COOKIE,
  hashPassword,
  issueReauth,
  lookupParticipant,
  lookupSession,
  openAccountToken,
  openPayload,
  readReauth,
  contextCookieSink,
  resumeSession,
  sealAccountToken,
  startSession,
  startParticipantSession,
  toUser,
  verifyPassword,
} from "@socrates/lib/session";

const SECRET = "test-session-secret";
const expiredExp = Date.now();
const liveExp = Date.now() + 60_000;

interface TestCtx {
  Bindings: { DB: D1Database; AUTH_SECRET: string; ENVIRONMENT?: string };
  Variables: { session: SessionLookup; lang: Lang };
}

async function hmac(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return b64url(new Uint8Array(mac));
}

function sealed(claims: unknown, secret = SECRET): Promise<string> {
  const payload = b64url(new TextEncoder().encode(JSON.stringify(claims)));
  return hmac(payload, secret).then((sig) => `${payload}.${sig}`);
}

async function seedUser(name = "狀態測試"): Promise<string> {
  const id = `u_${crypto.randomUUID()}`;
  await run(
    env.DB,
    "INSERT INTO users (id, name, email, password_hash, lang, created_at) VALUES ($id, $name, $email, NULL, 'zh', $at)",
    { id, name, email: `${id}@example.com`, at: new Date().toISOString() },
  );
  return id;
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, inject("d1Migrations"));
});

describe("cookie transport for local development", () => {
  it.each([
    ["http://localhost:5187", "dev", false],
    ["http://127.0.0.1:5187", "dev", false],
    ["http://[::1]:5187", "dev", false],
    ["https://localhost:5187", "dev", true],
    ["http://localhost:5187", "production", true],
    ["http://localhost:5187", undefined, true],
    ["http://dev.example.com", "dev", true],
    ["http://localhost.example.com", "dev", true],
    ["https://example.com", "production", true],
  ] as const)("%s in %s sets Secure=%s for all identity cookies", async (origin, environment, secure) => {
    const app = new Hono<TestCtx>();
    app.get("/issue", async (c) => {
      await resumeSession(
        c,
        contextCookieSink(c),
        { id: "test-user", name: "Test", isAdmin: false, emailVerified: true },
        1,
      );
      await startParticipantSession(c, contextCookieSink(c), "activity", "participant");
      await issueReauth(c, contextCookieSink(c), "test-user", 1, Date.now() + 60_000);
      return c.text("ok");
    });
    const response = await app.request(
      `${origin}/issue`,
      {},
      { DB: env.DB, AUTH_SECRET: SECRET, ENVIRONMENT: environment },
    );
    const cookies = response.headers.getSetCookie();
    expect(cookies).toHaveLength(3);
    for (const cookie of cookies) {
      expect(/; Secure(?:;|$)/.test(cookie)).toBe(secure);
      expect(cookie).toContain("HttpOnly");
      expect(cookie).toContain("SameSite=Lax");
    }
  });
});

describe("account token verify-and-read (#587)", () => {
  const purposes: AccountTokenPurpose[] = [
    "password_reset",
    "email_verify",
    "email_change_verify",
    "email_change_cancel",
  ];

  it("returns the claims when signature, purpose, binding, and exp all hold", async () => {
    const token = await sealAccountToken({ env: { AUTH_SECRET: SECRET } }, "email_verify", "u_victim", "binding");
    const claims = await openAccountToken({ env: { AUTH_SECRET: SECRET } }, "email_verify", token, async () => [
      "binding",
      { email: "a@b.c" },
    ]);
    expect(claims).toMatchObject({ purpose: "email_verify", uid: "u_victim" });
    expect(claims?.exp).toBeGreaterThan(Date.now());
  });

  for (const purpose of purposes) {
    it(`rejects a forged ${purpose} token with valid-looking claims and a future exp`, async () => {
      const forged = await sealed({ purpose, uid: "u_victim", exp: liveExp }, "attacker-secret");
      expect(
        await openAccountToken({ env: { AUTH_SECRET: SECRET } }, purpose, forged, async () => ["binding", {}]),
      ).toBeNull();
    });

    it(`rejects a ${purpose} token signed with the right secret but the wrong binding`, async () => {
      const token = await sealAccountToken({ env: { AUTH_SECRET: SECRET } }, purpose, "u_victim", "expected");
      expect(
        await openAccountToken({ env: { AUTH_SECRET: SECRET } }, purpose, token, async () => ["wrong", {}]),
      ).toBeNull();
    });

    it(`rejects an expired ${purpose} token even when everything else matches`, async () => {
      const purposeKey = await hmac(`socrates:${purpose}`, SECRET);
      const token = await sealed({ purpose, uid: "u_victim", exp: expiredExp }, purposeKey);
      expect(
        await openAccountToken({ env: { AUTH_SECRET: SECRET } }, purpose, token, async () => ["binding", {}]),
      ).toBeNull();
    });

    it(`rejects a ${purpose} token with extra segments`, async () => {
      const token = await sealAccountToken({ env: { AUTH_SECRET: SECRET } }, purpose, "u_victim", "binding");
      expect(
        await openAccountToken({ env: { AUTH_SECRET: SECRET } }, purpose, `${token}.junk`, async () => ["binding", {}]),
      ).toBeNull();
    });
  }

  it("rejects a purpose-mismatched token", async () => {
    const token = await sealAccountToken({ env: { AUTH_SECRET: SECRET } }, "email_verify", "u_victim", "binding");
    expect(
      await openAccountToken({ env: { AUTH_SECRET: SECRET } }, "password_reset", token, async () => ["binding", {}]),
    ).toBeNull();
  });

  describe("cheap-first validation before the binding lookup (#589)", () => {
    const envCtx = { env: { AUTH_SECRET: SECRET } };
    let resolverCalls = 0;
    const countingResolver = async (uid: string): Promise<[binding: string | null, context: { uid: string }]> => {
      resolverCalls += 1;
      return ["binding", { uid }];
    };

    it("never invokes the resolver for structurally invalid tokens", async () => {
      const before = resolverCalls;
      const token = await sealAccountToken(envCtx, "email_verify", "u_victim", "binding");
      const [payload = "", sig = ""] = token.split(".");
      // non-canonical base64url: padding in the payload, `+` in the signature
      expect(await openAccountToken(envCtx, "email_verify", `${payload}=.${sig}`, countingResolver)).toBeNull();
      expect(
        await openAccountToken(envCtx, "email_verify", `${payload}.${sig.slice(0, -1)}+`, countingResolver),
      ).toBeNull();
      // three segments
      expect(await openAccountToken(envCtx, "email_verify", `${token}.junk`, countingResolver)).toBeNull();
      // uid beyond the bounded-id ceiling
      expect(
        await openAccountToken(
          envCtx,
          "email_verify",
          await sealed({ purpose: "email_verify", uid: `u_${"x".repeat(64)}`, exp: liveExp }),
          countingResolver,
        ),
      ).toBeNull();
      // exp beyond the TTL ceiling even with a perfect signature
      expect(
        await openAccountToken(
          envCtx,
          "email_verify",
          await sealed({ purpose: "email_verify", uid: "u_victim", exp: Date.now() + 30 * 864e5 }),
          countingResolver,
        ),
      ).toBeNull();
      expect(resolverCalls).toBe(before);
    });

    it("still accepts a memberitimate token through the resolver", async () => {
      const token = await sealAccountToken(envCtx, "email_verify", "u_victim", "binding");
      const before = resolverCalls;
      const claims = await openAccountToken(envCtx, "email_verify", token, countingResolver);
      expect(claims).toMatchObject({ purpose: "email_verify", uid: "u_victim" });
      expect(resolverCalls).toBe(before + 1);
    });
  });
});

describe("unified token parsing (#589): two segments only, exp <= now is expired", () => {
  it("openPayload rejects extra segments and accepts a well-formed token", async () => {
    const token = await sealed({ hello: "world" });
    expect(await openPayload({ env: { AUTH_SECRET: SECRET } }, token)).toEqual({ hello: "world" });
    expect(await openPayload({ env: { AUTH_SECRET: SECRET } }, `${token}.junk`)).toBeNull();
    expect(await openPayload({ env: { AUTH_SECRET: SECRET } }, token.slice(0, -2))).toBeNull();
  });

  it("lookupParticipant applies the same segment and expiry rules", async () => {
    const envCtx = { AUTH_SECRET: SECRET };
    const token = await sealed({ aid: "a1", pid: "p1", exp: liveExp });
    expect(await lookupParticipant({ env: envCtx }, token)).toEqual({ activityId: "a1", participantId: "p1" });
    expect(await lookupParticipant({ env: envCtx }, `${token}.junk`)).toBeNull();
    expect(
      await lookupParticipant({ env: envCtx }, await sealed({ aid: "a1", pid: "p1", exp: expiredExp })),
    ).toBeNull();
    expect(await lookupParticipant({ env: envCtx }, undefined)).toBeNull();
  });

  it("lookupSession treats exp == now as expired and a valid token as ok", async () => {
    const id = await seedUser();
    const dbEnv = { DB: env.DB, AUTH_SECRET: SECRET };
    const fresh = await sealed({ uid: id, ver: 0, exp: liveExp });
    const ok = await lookupSession(dbEnv, fresh);
    expect(ok.kind).toBe("ok");
    if (ok.kind === "ok") expect(ok.session.version).toBe(0);

    const boundary = await sealed({ uid: id, ver: 0, exp: expiredExp });
    expect(await lookupSession(dbEnv, boundary).then((l) => l.kind)).toBe("missing");

    expect((await lookupSession(dbEnv, `${fresh}.junk`)).kind).toBe("missing");

    const forged = await sealed({ uid: id, ver: 0, exp: liveExp }, "attacker-secret");
    expect((await lookupSession(dbEnv, forged)).kind).toBe("missing");
  });

  it("readReauth enforces segments, expiry, and signature on the reauth cookie", async () => {
    const app = new Hono<TestCtx>();
    app.get("/", async (c) => c.json(await readReauth(c, getCookie(c, REAUTH_COOKIE))));
    const call = async (token: string) =>
      await app.request(
        "http://localhost/",
        { headers: { Cookie: `socrates_reauth=${token}` } },
        { AUTH_SECRET: SECRET },
      );

    const purposeKey = await hmac(`socrates:reauth`, SECRET);
    const good = await sealed({ purpose: "reauth", uid: "u_1", ver: 3, exp: liveExp }, purposeKey);
    expect(await (await call(good)).json()).toEqual({ uid: "u_1", ver: 3, exp: liveExp });

    const expired = await sealed({ purpose: "reauth", uid: "u_1", ver: 3, exp: expiredExp }, purposeKey);
    expect(await (await call(expired)).json()).toBeNull();
    expect(await (await call(`${good}.junk`)).json()).toBeNull();
    const forged = await sealed({ purpose: "reauth", uid: "u_1", ver: 3, exp: liveExp }, "attacker");
    expect(await (await call(forged)).json()).toBeNull();
  });
});

describe("startSession refuses missing accounts (#588)", () => {
  const app = new Hono<TestCtx>();
  let lastUser: { id: string; name: string; isAdmin: boolean; emailVerified: boolean } | null = null;
  app.post("/", async (c) => {
    if (!lastUser) return c.json({ kind: "no_user" }, 500);
    const result = await startSession(c.env.DB, c, contextCookieSink(c), lastUser);
    return c.json(result, result.kind === "started" ? 200 : 409);
  });

  it("mints a session for an existing account", async () => {
    const id = await seedUser();
    lastUser = { id, name: "狀態測試", isAdmin: false, emailVerified: false };
    const res = await app.request("http://localhost/", { method: "POST" }, { DB: env.DB, AUTH_SECRET: SECRET });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ kind: "started", version: 0 });
    expect(res.headers.get("set-cookie")).toContain("socrates_session=");
  });

  it("fails explicitly without minting a cookie when the user does not exist", async () => {
    lastUser = { id: "u_ghost", name: "ghost", isAdmin: false, emailVerified: false };
    const res = await app.request("http://localhost/", { method: "POST" }, { DB: env.DB, AUTH_SECRET: SECRET });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ kind: "user_missing" });
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});

describe("verifyPassword enforces the PBKDF2 iteration floor (#589)", () => {
  it("accepts a hash it produced and rejects wrong passwords", async () => {
    const stored = await hashPassword("correct-pass-1");
    expect(await verifyPassword("correct-pass-1", stored)).toBe(true);
    expect(await verifyPassword("wrong-pass-1", stored)).toBe(false);
    expect(await verifyPassword("correct-pass-1", null)).toBe(false);
  });

  it("rejects malformed stored hashes", async () => {
    expect(await verifyPassword("x", "")).toBe(false);
    expect(await verifyPassword("x", "bcrypt$100000$salt$hash")).toBe(false);
    expect(await verifyPassword("x", "pbkdf2$abc$salt$hash")).toBe(false);
    expect(await verifyPassword("x", "pbkdf2$100000$salt")).toBe(false);
  });

  it("rejects hashes below the iteration floor instead of silently accepting them", async () => {
    const weak = "pbkdf2$1000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    expect(await verifyPassword("anything", weak)).toBe(false);
    expect(await verifyPassword("anything", DUMMY_HASH)).toBe(false);
  });
});

describe("toUser emailVerified gate-key mapping (#589)", () => {
  const rowOf = (email: string | null, verified: string | null, identity: number) => ({
    id: "u_1",
    name: "n",
    email,
    email_verified_at: verified,
    is_admin: 0,
    has_identity: identity,
  });

  it("counts email-only, verified-email, and SSO-identity accounts as verified", () => {
    expect(toUser(rowOf(null, null, 0)).emailVerified).toBe(true);
    expect(toUser(rowOf("a@b.c", new Date().toISOString(), 0)).emailVerified).toBe(true);
    expect(toUser(rowOf("a@b.c", null, 1)).emailVerified).toBe(true);
    expect(toUser(rowOf(null, null, 1)).emailVerified).toBe(true);
    expect(toUser(rowOf("a@b.c", "1970-01-01T00:00:00Z", 1)).emailVerified).toBe(true);
  });

  it("leaves an unverified email without identity unverified", () => {
    expect(toUser(rowOf("a@b.c", null, 0)).emailVerified).toBe(false);
  });

  it("maps admin and identity fields", () => {
    expect(toUser({ ...rowOf("a@b.c", null, 0), is_admin: 1 }).isAdmin).toBe(true);
  });
});

describe("fetchPage owns the limit+1 fetch (#589)", () => {
  it("derives has-next from the extra row and walks the cursor to the end", async () => {
    const base = new Date("2026-01-01T00:00:00.000Z").getTime();
    const ids: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const id = `u_page_${crypto.randomUUID()}`;
      ids.push(id);
      await run(
        env.DB,
        "INSERT INTO users (id, name, email, password_hash, lang, created_at) VALUES ($id, 'p', NULL, NULL, 'zh', $at)",
        { id, at: new Date(base + i * 1000).toISOString() },
      );
    }
    const load = (limit: number, at: string | null, after: string | null) =>
      all<{ id: string; created_at: string }>(
        env.DB,
        `SELECT id, created_at FROM users WHERE id LIKE 'u_page_%'
         AND ($at IS NULL OR (created_at, id) > ($at, $after))
         ORDER BY created_at, id LIMIT $limit`,
        { at, after, limit },
      );
    const page1 = await fetchPage(
      load,
      { limit: 2 },
      (row) => [row.created_at, row.id],
      (row) => row.id,
    );
    expect(page1.items).toEqual([ids[0], ids[1]]);
    expect(page1.nextCursor).not.toBeNull();

    const page2 = await fetchPage(
      load,
      { limit: 2, cursor: page1.nextCursor ?? "" },
      (row) => [row.created_at, row.id],
      (row) => row.id,
    );
    expect(page2.items).toEqual([ids[2]]);
    expect(page2.nextCursor).toBeNull();
  });

  it("rejects malformed cursors with 422 validation", () => {
    expect(() => pageBounds({ cursor: "garbage!" })).toThrow();
  });
});
