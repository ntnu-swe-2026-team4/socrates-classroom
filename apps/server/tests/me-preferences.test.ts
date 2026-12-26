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

async function signup(email: string, verify = true): Promise<{ id: string; session: string }> {
  const res = await call("/api/auth/signup", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, password: "Pw7qx9Kz2Vt!mQe", name: email.split("@")[0], tosAccepted: true }),
  });
  expect(res.status).toBe(200);
  const id = str(await res.json(), "id");
  if (verify) {
    await run(env.DB, "UPDATE users SET email_verified_at = $at WHERE id = $id AND email_verified_at IS NULL", {
      id,
      at: new Date().toISOString(),
    });
  }
  return { id, session: cookieOf(res) };
}

const patch = (session: string, body: Record<string, unknown>, ip?: string) =>
  call("/api/me/preferences", {
    method: "PATCH",
    headers: { ...json, Cookie: session, "CF-Connecting-IP": ip ?? "198.51.100.7" },
    body: JSON.stringify(body),
  });

const get = (session: string) => call("/api/me/preferences", { headers: { Cookie: session } });

const storedPreferences = (id: string): Promise<Record<string, unknown>> =>
  one<{ preferences: string }>(env.DB, "SELECT preferences FROM users WHERE id = $id", { id }).then((row) =>
    JSON.parse(row?.preferences ?? "{}"),
  );

describe("GET /api/me/preferences (#678)", () => {
  test("returns an empty object for an account that never stored preferences", async () => {
    const student = await signup(`prefs-read-${crypto.randomUUID()}@socrates.tw`);
    const res = await get(student.session);
    expect(res.status).toBe(200);
    expect(await jsonOf(res)).toEqual({});
  });

  test("remembers the selected guidance and allows explicit changes", async () => {
    const student = await signup(`prefs-guidance-${crypto.randomUUID()}@socrates.tw`);
    for (const dialogueGuidance of ["absolutist", "multiplist", "evaluativist"]) {
      expect((await patch(student.session, { dialogueGuidance })).status).toBe(200);
      expect(await jsonOf(await get(student.session))).toEqual({ dialogueGuidance });
    }
    expect((await patch(student.session, { dialogueGuidance: "automatic" })).status).toBe(422);
    expect(await storedPreferences(student.id)).toEqual({ dialogueGuidance: "evaluativist" });
  });

  test("requires a session on both methods", async () => {
    expect((await get("")).status).toBe(401);
    const noSession = await call("/api/me/preferences", {
      method: "PATCH",
      headers: json,
      body: JSON.stringify({ theme: "dark" }),
    });
    expect(noSession.status).toBe(401);
    expect(str(await jsonOf(noSession), "code")).toBe("unauthorized");
  });

  test("clearing term history with an empty array works", async () => {
    const student = await signup(`prefs-clear-${crypto.randomUUID()}@socrates.tw`);
    await patch(student.session, {
      termHistory: [
        { term: "正義", at: "2026-12-01T00:00:00.000Z" },
        { term: "德行", at: "2026-12-02T00:00:00.000Z" },
      ],
    });
    const cleared = await patch(student.session, { termHistory: [] });
    expect(cleared.status).toBe(200);
    expect(await jsonOf(cleared)).toEqual({ termHistory: [] });
    expect(await storedPreferences(student.id)).toEqual({ termHistory: [] });
  });

  test("over-cap legacy termHistory is truncated to the contract limit", async () => {
    const student = await signup(`prefs-cap-${crypto.randomUUID()}@socrates.tw`);
    const overCap = Array.from({ length: 35 }, (_, i) => ({
      term: `t${i}`,
      at: new Date(2026, 0, 1 + i).toISOString(),
    }));
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id: student.id,
      p: JSON.stringify({ theme: "dark", termHistory: overCap }),
    });
    const got = await get(student.session);
    expect(got.status).toBe(200);
    const body = await jsonOf(got);
    expect(body.termHistory).toHaveLength(30);
    expect(await storedPreferences(student.id).then((v) => v.termHistory)).toHaveLength(30);
  });

  test("unverified accounts are gated out of preferences (#234)", async () => {
    const student = await signup(`prefs-unverified-${crypto.randomUUID()}@socrates.tw`, false);
    expect((await get(student.session)).status).toBe(403);
    expect((await patch(student.session, { theme: "dark" })).status).toBe(403);
  });

  test("a poisoned stored column is healed by the next read and the next write", async () => {
    const student = await signup(`prefs-poison-${crypto.randomUUID()}@socrates.tw`);
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id: student.id,
      p: '{"__proto__":{"theme":"dark"},"voiceVolume":9,"theme":"dark","stale":1}',
    });
    const got = await get(student.session);
    expect(got.status).toBe(200);
    expect(await jsonOf(got)).toEqual({ theme: "dark" });
    expect(await storedPreferences(student.id)).toEqual({ theme: "dark" });
    const set = await patch(student.session, { uxSound: true });
    expect(await jsonOf(set)).toEqual({ theme: "dark", uxSound: true });
    expect(await storedPreferences(student.id)).toEqual({ theme: "dark", uxSound: true });
  });

  test("a heal racing a committed concurrent write does not clobber it (CAS discriminated)", async () => {
    const student = await signup(`prefs-cas-${crypto.randomUUID()}@socrates.tw`);
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id: student.id,
      p: '{"__proto__":{"theme":"dark"},"theme":"dark","stale":1}',
    });
    let announceHeal: () => void = () => {};
    const healArrived = new Promise<void>((resolve) => {
      announceHeal = resolve;
    });
    let releaseHeal: () => void = () => {};
    const healReleased = new Promise<void>((resolve) => {
      releaseHeal = resolve;
    });
    const gatedDb: Env["DB"] = new Proxy(env.DB, {
      get(target, prop) {
        if (prop !== "prepare") return Reflect.get(target, prop, target);
        return (query: string) => {
          const stmt = Reflect.get(target, "prepare", target).call(target, query);
          const isHealWrite = query.includes("UPDATE users SET preferences = ? WHERE id = ? AND preferences = ?");
          return isHealWrite
            ? new Proxy(stmt, {
                get(stmtTarget, stmtProp) {
                  if (stmtProp !== "bind") return Reflect.get(stmtTarget, stmtProp, stmtTarget);
                  return (...params: unknown[]) => {
                    const bound = Reflect.get(stmtTarget, "bind", stmtTarget).apply(stmtTarget, params);
                    return new Proxy(bound, {
                      get(boundTarget, boundProp) {
                        if (boundProp !== "run") return Reflect.get(boundTarget, boundProp, boundTarget);
                        return async () => {
                          announceHeal();
                          await healReleased;
                          return Reflect.get(boundTarget, "run", boundTarget).call(boundTarget);
                        };
                      },
                    });
                  };
                },
              })
            : stmt;
        };
      },
    });
    const racingGet = callWith({ DB: gatedDb }, "/api/me/preferences", { headers: { Cookie: student.session } });
    await healArrived;
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id: student.id,
      p: '{"theme":"light"}',
    });
    releaseHeal();
    const res = await racingGet;
    expect(res.status).toBe(200);
    expect(await jsonOf(res)).toEqual({ theme: "dark" });
    expect(await storedPreferences(student.id)).toEqual({ theme: "light" });
    expect(await jsonOf(await get(student.session))).toEqual({ theme: "light" });
    expect(await storedPreferences(student.id)).toEqual({ theme: "light" });
  });

  test("malformed and non-object stored columns behave as empty", async () => {
    const student = await signup(`prefs-shape-${crypto.randomUUID()}@socrates.tw`);
    for (const blob of ['{"theme":"dark"', "[1,2]", "null", "42", '"str"']) {
      await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", { id: student.id, p: blob });
      expect((await get(student.session)).status).toBe(200);
      expect(await jsonOf(await get(student.session))).toEqual({});
    }
    expect(await patch(student.session, { theme: "dark" }).then(jsonOf)).toEqual({ theme: "dark" });
  });
});

describe("PATCH /api/me/preferences (#678)", () => {
  test("merges per field and returns the canonical view", async () => {
    const student = await signup(`prefs-merge-${crypto.randomUUID()}@socrates.tw`);
    expect(await patch(student.session, { tourSeen: true }).then(jsonOf)).toEqual({ tourSeen: true });
    expect(await patch(student.session, { theme: "dark" }).then(jsonOf)).toEqual({
      theme: "dark",
      tourSeen: true,
    });
    expect(await storedPreferences(student.id)).toEqual({ theme: "dark", tourSeen: true });
  });

  test("rejects an empty patch, undefined-only patch, unknown keys, and out-of-range values", async () => {
    const student = await signup(`prefs-validation-${crypto.randomUUID()}@socrates.tw`);
    expect((await patch(student.session, {})).status).toBe(422);
    expect((await patch(student.session, { theme: undefined })).status).toBe(422);
    expect((await patch(student.session, { futureKey: 1 })).status).toBe(422);
    expect((await patch(student.session, { voiceVolume: 7 })).status).toBe(422);
    expect(
      (await patch(student.session, { termHistory: [{ term: "x", at: "2026-12-01T00:00:00.000Z", extra: 1 }] })).status,
    ).toBe(422);
    const after = await get(student.session);
    expect(await jsonOf(after)).toEqual({});
  });

  test("accepts clean termHistory and heals per-entry on stored blobs", async () => {
    const student = await signup(`prefs-terms-${crypto.randomUUID()}@socrates.tw`);
    const good = [
      { term: "正義", at: "2026-12-01T00:00:00.000Z" },
      { term: "德行", at: "2026-12-02T00:00:00.000Z" },
    ];
    await patch(student.session, { theme: "dark", termHistory: good });
    expect((await jsonOf(await get(student.session))).termHistory).toEqual(good);
    await run(env.DB, "UPDATE users SET preferences = $p WHERE id = $id", {
      id: student.id,
      p: JSON.stringify({
        theme: "dark",
        termHistory: [...good, { term: "bad", at: "not-a-date" }],
      }),
    });
    expect((await jsonOf(await get(student.session))).termHistory).toEqual(good);
    expect((await storedPreferences(student.id)).termHistory).toEqual(good);
    expect((await patch(student.session, { termHistory: [{ term: "bad", at: "not-a-date" }] })).status).toBe(422);
  });

  test("stamps preferences_updated_at on every write and leaves it alone on reads", async () => {
    const student = await signup(`prefs-stamp-${crypto.randomUUID()}@socrates.tw`);
    await patch(student.session, { theme: "dark" });
    const afterWrite = await one<{ preferences_updated_at: string | null }>(
      env.DB,
      "SELECT preferences_updated_at FROM users WHERE id = $id",
      { id: student.id },
    );
    expect(afterWrite?.preferences_updated_at).not.toBeNull();
    await get(student.session);
    const afterRead = await one<{ preferences_updated_at: string | null }>(
      env.DB,
      "SELECT preferences_updated_at FROM users WHERE id = $id",
      { id: student.id },
    );
    expect(afterRead?.preferences_updated_at).toBe(afterWrite?.preferences_updated_at);
  });

  test("is rate limited per user, not per IP (#721)", async () => {
    const a = await signup(`prefs-limit-a-${crypto.randomUUID()}@socrates.tw`);
    const b = await signup(`prefs-limit-b-${crypto.randomUUID()}@socrates.tw`);
    const statuses: number[] = [];
    for (let i = 0; i < 16; i += 1) statuses.push((await patch(a.session, { tourSeen: true }, "203.0.113.77")).status);
    expect(statuses[14]).toBe(200);
    expect(statuses[15]).toBe(429);
    expect((await patch(b.session, { tourSeen: true }, "203.0.113.77")).status).toBe(200);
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

  test("does not leak preferences across accounts", async () => {
    const a = await signup(`prefs-a-${crypto.randomUUID()}@socrates.tw`);
    const b = await signup(`prefs-b-${crypto.randomUUID()}@socrates.tw`);
    await patch(a.session, { theme: "dark" });
    expect(await jsonOf(await get(b.session))).toEqual({});
  });
});
