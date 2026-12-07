import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, test } from "vitest";
import type { Env } from "../src/env";
import { one, run } from "@socrates/lib/d1";
import { call, callWith, cookieOf, str } from "./helpers";

const migrations = inject("d1Migrations");
const json = { "Content-Type": "application/json" };

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
});

const jsonOf = async (res: Response): Promise<Record<string, unknown>> => {
  const body: Record<string, unknown> = await res.json();
  return body;
};

async function signup(email: string): Promise<{ id: string; session: string }> {
  const res = await call("/api/auth/signup", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, password: "password-1", name: email.split("@")[0], tosAccepted: true }),
  });
  expect(res.status).toBe(200);
  const id = str(await res.json(), "id");
  await run(env.DB, "UPDATE users SET email_verified_at = $at WHERE id = $id AND email_verified_at IS NULL", {
    id,
    at: new Date().toISOString(),
  });
  return { id, session: cookieOf(res) };
}

const patch = (session: string, body: Record<string, unknown>, ip?: string) =>
  call("/api/me/preferences", {
    method: "PATCH",
    headers: { ...json, Cookie: session, "CF-Connecting-IP": ip ?? "198.51.100.7" },
    body: JSON.stringify(body),
  });

const preferencesOf = (id: string): Promise<string> =>
  one<{ preferences: string }>(env.DB, "SELECT preferences FROM users WHERE id = $id", { id }).then(
    (row) => row?.preferences ?? "{}",
  );

describe("GET /api/me/preferences (#678)", () => {
  test("returns an empty object for an account that never stored preferences", async () => {
    const student = await signup(`prefs-read-${crypto.randomUUID()}@socrates.tw`);
    const res = await call("/api/me/preferences", { headers: { Cookie: student.session } });
    expect(res.status).toBe(200);
    expect(await jsonOf(res)).toEqual({});
  });

  test("requires a session on both methods", async () => {
    expect((await call("/api/me/preferences")).status).toBe(401);
    const noSession = await call("/api/me/preferences", {
      method: "PATCH",
      headers: json,
      body: JSON.stringify({ theme: "dark" }),
    });
    expect(noSession.status).toBe(401);
    expect(str(await jsonOf(noSession), "code")).toBe("unauthorized");
  });

  test("drops stored keys the current schema does not know", async () => {
    const student = await signup(`prefs-legacy-${crypto.randomUUID()}@socrates.tw`);
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id: student.id,
      p: JSON.stringify({ theme: "dark", abandonedKey: [1, 2] }),
    });
    const res = await call("/api/me/preferences", { headers: { Cookie: student.session } });
    expect(res.status).toBe(200);
    expect(await jsonOf(res)).toEqual({ theme: "dark" });
  });
});

describe("PATCH /api/me/preferences (#678)", () => {
  test("merges per field and returns the full stored preferences", async () => {
    const student = await signup(`prefs-merge-${crypto.randomUUID()}@socrates.tw`);
    const first = await patch(student.session, { theme: "dark" });
    expect(first.status).toBe(200);
    expect(await jsonOf(first)).toEqual({ theme: "dark" });
    const second = await patch(student.session, { uxSound: true });
    expect(await jsonOf(second)).toEqual({ theme: "dark", uxSound: true });
  });

  test("rejects an empty patch, unknown keys, and out-of-range values with 422", async () => {
    const student = await signup(`prefs-validation-${crypto.randomUUID()}@socrates.tw`);
    expect((await patch(student.session, {})).status).toBe(422);
    expect((await patch(student.session, { futureKey: 1 })).status).toBe(422);
    expect((await patch(student.session, { voiceVolume: 7 })).status).toBe(422);
  });

  test("never lets an invalid stored blob poison a patch response", async () => {
    const student = await signup(`prefs-poison-${crypto.randomUUID()}@socrates.tw`);
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id: student.id,
      p: '{"theme":"dark"',
    });
    const res = await patch(student.session, { uxSound: true });
    expect(res.status).toBe(200);
    expect(await jsonOf(res)).toEqual({ uxSound: true });
  });

  test("keeps other fields when an invalid patch arrives after a valid one", async () => {
    const student = await signup(`prefs-rollback-${crypto.randomUUID()}@socrates.tw`);
    await patch(student.session, { theme: "dark", tourSeen: true });
    expect((await patch(student.session, { termHistory: "bogus" })).status).toBe(422);
    const res = await call("/api/me/preferences", { headers: { Cookie: student.session } });
    expect(await jsonOf(res)).toEqual({ theme: "dark", tourSeen: true });
  });

  test("a stored blob with an out-of-range known value keeps valid siblings and self-heals on write", async () => {
    const student = await signup(`prefs-range-${crypto.randomUUID()}@socrates.tw`);
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id: student.id,
      p: JSON.stringify({ voiceVolume: 9, theme: "dark" }),
    });
    const got = await call("/api/me/preferences", { headers: { Cookie: student.session } });
    expect(got.status).toBe(200);
    expect(await jsonOf(got)).toEqual({ theme: "dark" });
    const set = await patch(student.session, { uxSound: true });
    expect(set.status).toBe(200);
    expect(await jsonOf(set)).toEqual({ theme: "dark", uxSound: true });
    const after = await call("/api/me/preferences", { headers: { Cookie: student.session } });
    expect(await jsonOf(after)).toEqual({ theme: "dark", uxSound: true });
    expect(JSON.parse(await preferencesOf(student.id))).toEqual({ theme: "dark", uxSound: true });
  });

  test("Object.prototype keys in a stored blob are ignored, not fatal", async () => {
    const student = await signup(`prefs-proto-${crypto.randomUUID()}@socrates.tw`);
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id: student.id,
      p: '{"__proto__":1,"constructor":"x","toString":{},"hasOwnProperty":9,"theme":"dark"}',
    });
    const got = await call("/api/me/preferences", { headers: { Cookie: student.session } });
    expect(got.status).toBe(200);
    expect(await jsonOf(got)).toEqual({ theme: "dark" });
    const set = await patch(student.session, { uxSound: true });
    expect(set.status).toBe(200);
    expect(await jsonOf(set)).toEqual({ theme: "dark", uxSound: true });
    expect(JSON.parse(await preferencesOf(student.id))).toEqual({ theme: "dark", uxSound: true });
  });

  test("non-object stored blobs read as empty and are rebuilt by the next write", async () => {
    const student = await signup(`prefs-shape-${crypto.randomUUID()}@socrates.tw`);
    for (const blob of ["[1,2]", "null", "42", '"str"', '{"theme":"dark"']) {
      await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", { id: student.id, p: blob });
      const got = await call("/api/me/preferences", { headers: { Cookie: student.session } });
      expect(got.status).toBe(200);
      expect(await jsonOf(got)).toEqual({});
    }
    const set = await patch(student.session, { theme: "dark" });
    expect(await jsonOf(set)).toEqual({ theme: "dark" });
    expect(await preferencesOf(student.id)).toBe(JSON.stringify({ theme: "dark" }));
  });

  test("a self-heal racing a concurrent write does not clobber it", async () => {
    const student = await signup(`prefs-race-${crypto.randomUUID()}@socrates.tw`);
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id: student.id,
      p: JSON.stringify({ voiceVolume: 9, theme: "dark" }),
    });
    let seenHeal = false;
    const racingWrite = async () => {
      if (seenHeal) return;
      seenHeal = true;
      await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
        id: student.id,
        p: JSON.stringify({ theme: "dark", uxSound: true, tourSeen: true }),
      });
    };
    const proxyDb = Object.create(env.DB, {
      prepare: {
        value: (sql: string) => {
          if (sql.includes("RETURNING preferences") && !seenHeal) void racingWrite();
          return env.DB.prepare(sql);
        },
      },
    }) satisfies D1Database;
    const raced = await callWith({ DB: proxyDb }, "/api/me/preferences", {
      method: "PATCH",
      headers: { ...json, Cookie: student.session },
      body: JSON.stringify({ uxSound: true }),
    });
    expect(raced.status).toBe(200);
    expect(await jsonOf(raced)).toEqual({ theme: "dark", uxSound: true, tourSeen: true });
    expect(JSON.parse(await preferencesOf(student.id))).toEqual({
      theme: "dark",
      uxSound: true,
      tourSeen: true,
    });
  });

  test("enforceUserLimit fails open when the limiter is unreachable (#721)", async () => {
    const student = await signup(`prefs-failopen-${crypto.randomUUID()}@socrates.tw`);
    const unavailable: Env["RateLimiter"] = new Proxy(env.RateLimiter, {
      get() {
        throw new Error("limiter unavailable");
      },
    });
    const res = await callWith({ RateLimiter: unavailable }, "/api/me/preferences", {
      method: "PATCH",
      headers: { ...json, Cookie: student.session },
      body: JSON.stringify({ tourSeen: true }),
    });
    expect(res.status).toBe(200);
  });

  test("unverified accounts are gated out of preferences (#234)", async () => {
    const res = await call("/api/auth/signup", {
      method: "POST",
      headers: json,
      body: JSON.stringify({
        email: `prefs-unverified-${crypto.randomUUID()}@socrates.tw`,
        password: "password-1",
        name: "未驗證",
        tosAccepted: true,
      }),
    });
    expect(res.status).toBe(200);
    const session = cookieOf(res);
    const got = await call("/api/me/preferences", { headers: { Cookie: session } });
    expect(got.status).toBe(403);
    expect(str(await jsonOf(got), "code")).toBe("email_unverified");
    const set = await patch(session, { theme: "dark" });
    expect(set.status).toBe(403);
  });

  test("stamps preferences_updated_at on every write", async () => {
    const student = await signup(`prefs-stamp-${crypto.randomUUID()}@socrates.tw`);
    await patch(student.session, { theme: "dark" });
    const row = await one<{ preferences_updated_at: string | null }>(
      env.DB,
      "SELECT preferences_updated_at FROM users WHERE id = $id",
      { id: student.id },
    );
    expect(row?.preferences_updated_at).not.toBeNull();
  });

  test("is rate limited per user, not per IP (#721)", async () => {
    const a = await signup(`prefs-limit-a-${crypto.randomUUID()}@socrates.tw`);
    const b = await signup(`prefs-limit-b-${crypto.randomUUID()}@socrates.tw`);
    const statuses: number[] = [];
    for (let i = 0; i < 16; i += 1) statuses.push((await patch(a.session, { tourSeen: true }, "203.0.113.77")).status);
    expect(statuses[14]).toBe(200);
    expect(statuses[15]).toBe(429);
    const otherUser = await patch(b.session, { tourSeen: true }, "203.0.113.77");
    expect(otherUser.status).toBe(200);
  });
});

describe("preferences persistence (#678)", () => {
  test("signup starts with no stored preferences", async () => {
    const student = await signup(`prefs-blank-${crypto.randomUUID()}@socrates.tw`);
    expect(await preferencesOf(student.id)).toBe("{}");
  });

  test("does not leak preferences across accounts", async () => {
    const a = await signup(`prefs-a-${crypto.randomUUID()}@socrates.tw`);
    const b = await signup(`prefs-b-${crypto.randomUUID()}@socrates.tw`);
    await patch(a.session, { theme: "dark" });
    const res = await call("/api/me/preferences", { headers: { Cookie: b.session } });
    expect(await jsonOf(res)).toEqual({});
  });
});
