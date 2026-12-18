import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { DevAccountsSchema, UserSchema } from "@socrates/contract";
import { beforeAll, describe, expect, test } from "vitest";
import { inject } from "vitest";
import { FIXTURE_ACCOUNTS, FIXTURE_CLASSROOMS, FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import { call, callWith, cookieOf, must, str } from "./helpers";

const migrations = inject("d1Migrations");

function jsonInit(body: unknown): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

async function counts(): Promise<{ users: number; classrooms: number; members: number }> {
  const row = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM classrooms) AS classrooms,
      (SELECT COUNT(*) FROM members) AS members`,
  ).first<{ users: number; classrooms: number; members: number }>();
  return must(row, "seed counts row");
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
});

describe("dev fixtures", () => {
  test("concurrent seeding from two Playwright workers is race-safe and idempotent", async () => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM members"),
      env.DB.prepare("DELETE FROM activities"),
      env.DB.prepare("DELETE FROM classrooms"),
      env.DB.prepare("DELETE FROM users"),
    ]);
    await Promise.all([seedFixture(env.DB), seedFixture(env.DB)]);
    expect(await counts()).toEqual({
      users: FIXTURE_ACCOUNTS.length,
      classrooms: FIXTURE_CLASSROOMS.length,
      members: FIXTURE_CLASSROOMS.reduce((sum, spec) => sum + spec.members.length, 0),
    });
    await seedFixture(env.DB);
    expect(await counts()).toEqual({
      users: FIXTURE_ACCOUNTS.length,
      classrooms: FIXTURE_CLASSROOMS.length,
      members: FIXTURE_CLASSROOMS.reduce((sum, spec) => sum + spec.members.length, 0),
    });
  });

  test("re-seeding keeps the same rows and fixed ids", async () => {
    const before = await counts();
    await seedFixture(env.DB);
    expect(await counts()).toEqual(before);
    expect(before.classrooms).toBe(FIXTURE_CLASSROOMS.length);

    const lin = await env.DB.prepare("SELECT id FROM users WHERE email = ?")
      .bind("demo@socrates.tw")
      .first<{ id: string }>();
    expect(lin?.id).toBe("u_fx_lin");
    const philosophy = await env.DB.prepare("SELECT id, join_code FROM classrooms WHERE name = ?")
      .bind("高二哲學選修 A")
      .first<{ id: string; join_code: string }>();
    expect(philosophy).toEqual({ id: "c_fx_philosophy", join_code: "demo-phil" });
  });

  test("GET /api/dev/accounts lists every fixture with its classrooms", async () => {
    const res = await call("/api/dev/accounts");
    expect(res.status).toBe(200);
    const body = DevAccountsSchema.parse(await res.json());
    expect(body.password).toBe(FIXTURE_PASSWORD);
    expect(body.accounts.map((account) => account.email)).toEqual(FIXTURE_ACCOUNTS.map((account) => account.email));

    const lin = must(
      body.accounts.find((account) => account.email === "demo@socrates.tw"),
      "lin account row",
    );
    expect(lin.fixtureRole).toBe("teacher");
    expect(lin.classrooms).toHaveLength(2);
    expect(lin.classrooms.every((room) => room.role === "teacher" && room.code !== null)).toBe(true);

    const chen = must(
      body.accounts.find((account) => account.email === "chen@socrates.tw"),
      "chen account row",
    );
    expect("canManageClasses" in chen).toBe(false);
    expect(chen.isAdmin).toBe(false);
    expect(chen.classrooms.map((room) => room.role)).toEqual(["student"]);
    expect(must(chen.classrooms[0], "chen classroom").code).toBeNull();

    const member = must(
      body.accounts.find((account) => account.email === "student-b@socrates.tw"),
      "member account row",
    );
    expect(member.classrooms.map((room) => room.id)).toEqual(["c_fx_philosophy"]);
    expect(must(member.classrooms[0], "member classroom").role).toBe("student");

    const admin = must(
      body.accounts.find((account) => account.fixtureRole === "admin"),
      "admin account row",
    );
    expect(admin.email).toBe("admin@socrates.tw");
    expect(admin.isAdmin).toBe(true);

    const philosophy = must(
      lin.classrooms.find((room) => room.id === "c_fx_philosophy"),
      "philosophy classroom row",
    );
    expect(philosophy.activityId).toBe("a_fx_philosophy");
    expect(philosophy.url).toContain("/join/demo-phil");
  });

  test("POST /api/dev/login signs in without a password", async () => {
    const res = await call("/api/dev/login", jsonInit({ email: "student-b@socrates.tw" }));
    expect(res.status).toBe(200);
    const user = UserSchema.parse(await res.json());
    expect(user.name).toBe("李美玲");
    expect("canManageClasses" in user).toBe(false);

    const me = await call("/api/me", { headers: { Cookie: cookieOf(res) } });
    expect(UserSchema.parse(await me.json()).id).toBe(user.id);
  });

  test("POST /api/dev/login heals is_admin drift left by an older seed", async () => {
    await env.DB.prepare("UPDATE users SET is_admin = 0 WHERE id = 'u_fx_admin'").run();
    const res = await call("/api/dev/login", jsonInit({ email: "admin@socrates.tw" }));
    expect(res.status).toBe(200);
    const user = UserSchema.parse(await res.json());
    expect(user.isAdmin).toBe(true);

    const me = await call("/api/me", { headers: { Cookie: cookieOf(res) } });
    expect(UserSchema.parse(await me.json()).isAdmin).toBe(true);
    const listed = await call("/api/admin/users", { headers: { Cookie: cookieOf(res) } });
    expect(listed.status).toBe(200);
  });

  test("POST /api/dev/login rejects emails outside the fixture list", async () => {
    const res = await call("/api/dev/login", jsonInit({ email: "nobody@example.com" }));
    expect(res.status).toBe(404);
    expect(str(await res.json(), "code")).toBe("not_found");
  });

  test("POST /api/dev/seed works against a production environment with a valid token", async () => {
    const production = { ENVIRONMENT: "production" };
    const seeded = await callWith(production, "/api/dev/seed", {
      method: "POST",
      headers: { "x-seed-token": env.SEED_TOKEN ?? "" },
    });
    expect(seeded.status).toBe(200);
    expect(await seeded.json()).toEqual({ seeded: true });
    expect((await callWith(production, "/api/dev/accounts")).status).toBe(404);
    expect((await callWith(production, "/api/dev/login", jsonInit({ email: "demo@socrates.tw" }))).status).toBe(404);
  });

  test("production seeding parks the admin fixture with no usable credential", async () => {
    const production = { ENVIRONMENT: "production" };
    const seeded = await callWith(production, "/api/dev/seed", {
      method: "POST",
      headers: { "x-seed-token": env.SEED_TOKEN ?? "" },
    });
    expect(seeded.status).toBe(200);
    const admin = await env.DB.prepare("SELECT disabled_at, password_hash FROM users WHERE id = 'u_fx_admin'").first<{
      disabled_at: string | null;
      password_hash: string | null;
    }>();
    expect(admin?.disabled_at).not.toBeNull();
    expect(admin?.password_hash).not.toBeNull();
    const student = await env.DB.prepare("SELECT password_hash FROM users WHERE id = 'u_fx_student_a'").first<{
      password_hash: string | null;
    }>();
    expect(admin?.password_hash).not.toBe(student?.password_hash);
    const res = await call("/api/auth/login", jsonInit({ email: "admin@socrates.tw", password: FIXTURE_PASSWORD }));
    expect(res.status).toBe(401);
    expect(str(await res.json(), "code")).toBe("unauthorized");
  });

  test("POST /api/dev/seed is 404 without a matching token in any environment", async () => {
    for (const environment of [{}, { ENVIRONMENT: "production" }]) {
      const untokened = await callWith(environment, "/api/dev/seed", { method: "POST" });
      expect(untokened.status).toBe(404);
      const wrong = await callWith(environment, "/api/dev/seed", {
        method: "POST",
        headers: { "x-seed-token": "wrong-token" },
      });
      expect(wrong.status).toBe(404);
    }
  });
});
