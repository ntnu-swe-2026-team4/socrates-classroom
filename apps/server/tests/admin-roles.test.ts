import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { AdminUserSchema, StoredAdminJsonCodec } from "@socrates/contract";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { all, one } from "@socrates/lib/d1";
import { FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import { call, cookieOf, str } from "./helpers";

const migrations = inject("d1Migrations");

function jsonInit(body: unknown, cookie?: string): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  };
}

function patchInit(body: unknown, cookie: string): RequestInit {
  return {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  };
}

async function login(email: string, password = FIXTURE_PASSWORD): Promise<string> {
  const res = await call("/api/auth/login", jsonInit({ email, password }));
  expect(res.status).toBe(200);
  return cookieOf(res);
}

async function patchUser(cookie: string, id: string, body: unknown): Promise<Response> {
  return call(`/api/admin/users/${id}`, patchInit(body, cookie));
}

async function auditRows(targetId: string) {
  return await all<{ actor_id: string | null; action: string; before_json: string | null; after_json: string | null }>(
    env.DB,
    "SELECT actor_id, action, before_json, after_json FROM admin_actions WHERE target = $target ORDER BY id",
    { target: `user:${targetId}` },
  );
}

function payloadOf(raw: string | null): unknown {
  return raw === null ? null : StoredAdminJsonCodec.decode(JSON.parse(raw));
}

async function reauthCookie(session: string): Promise<string> {
  const res = await call("/api/auth/reauth/password", jsonInit({ password: FIXTURE_PASSWORD }, session));
  expect(res.status).toBe(200);
  return cookieOf(res);
}

let admin: string;

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  admin = await login("admin@socrates.tw");
});

describe("admin promote/demote (#798)", () => {
  test("promote grants admin access to the live session and writes an admin_user.promote audit row", async () => {
    const student = await login("student-a@socrates.tw");
    expect((await call("/api/admin/users", { headers: { Cookie: student } })).status).toBe(403);

    const promoted = await patchUser(admin, "u_fx_student_a", { isAdmin: true });
    expect(promoted.status).toBe(200);
    const body = AdminUserSchema.parse(await promoted.json());
    expect(body).toMatchObject({ id: "u_fx_student_a", isAdmin: true, disabled: false });

    expect((await call("/api/admin/users", { headers: { Cookie: student } })).status).toBe(200);

    const rows = await auditRows("u_fx_student_a");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actor_id: "u_fx_admin", action: "admin_user.promote" });
    expect(payloadOf(rows[0]?.before_json ?? null)).toEqual({ isAdmin: false });
    expect(payloadOf(rows[0]?.after_json ?? null)).toEqual({ isAdmin: true });

    const repeated = await patchUser(admin, "u_fx_student_a", { isAdmin: true });
    expect(repeated.status).toBe(200);
    expect(await auditRows("u_fx_student_a")).toHaveLength(1);

    const demoted = await patchUser(admin, "u_fx_student_a", { isAdmin: false });
    expect(demoted.status).toBe(200);
    expect(AdminUserSchema.parse(await demoted.json()).isAdmin).toBe(false);
  });

  test("demote revokes the target's live sessions at once and writes an admin_user.demote audit row", async () => {
    const before = await one<{ session_version: number }>(env.DB, "SELECT session_version FROM users WHERE id = $id", {
      id: "u_fx_student_b",
    });
    expect((await patchUser(admin, "u_fx_student_b", { isAdmin: true })).status).toBe(200);
    const promotedSession = await login("student-b@socrates.tw");
    expect((await call("/api/admin/users", { headers: { Cookie: promotedSession } })).status).toBe(200);

    const demoted = await patchUser(admin, "u_fx_student_b", { isAdmin: false });
    expect(demoted.status).toBe(200);
    expect(AdminUserSchema.parse(await demoted.json()).isAdmin).toBe(false);

    const after = await one<{ session_version: number; is_admin: number }>(
      env.DB,
      "SELECT session_version, is_admin FROM users WHERE id = $id",
      { id: "u_fx_student_b" },
    );
    expect(after?.is_admin).toBe(0);
    expect(after?.session_version).toBe((before?.session_version ?? 0) + 1);

    expect((await call("/api/admin/users", { headers: { Cookie: promotedSession } })).status).toBe(401);
    expect(await (await call("/api/me", { headers: { Cookie: promotedSession } })).json()).toBeNull();

    const fresh = await login("student-b@socrates.tw");
    expect((await call("/api/admin/users", { headers: { Cookie: fresh } })).status).toBe(403);

    const rows = await auditRows("u_fx_student_b");
    expect(rows.map((row) => row.action)).toEqual(["admin_user.promote", "admin_user.demote"]);
    expect(payloadOf(rows[1]?.before_json ?? null)).toEqual({ isAdmin: true });
    expect(payloadOf(rows[1]?.after_json ?? null)).toEqual({ isAdmin: false });
  });

  test("the sole active admin cannot be demoted, disabled, or deleted, and no audit row is written", async () => {
    const demoteSelf = await patchUser(admin, "u_fx_admin", { isAdmin: false });
    expect(demoteSelf.status).toBe(409);
    expect(str(await demoteSelf.json(), "code")).toBe("last_admin");

    const disableSelf = await patchUser(admin, "u_fx_admin", { disabled: true });
    expect(disableSelf.status).toBe(409);

    const reauth = await reauthCookie(admin);
    const deleted = await call("/api/me", { method: "DELETE", headers: { Cookie: `${admin}; ${reauth}` } });
    expect(deleted.status).toBe(409);
    expect(str(await deleted.json(), "code")).toBe("last_admin");

    const row = await one<{ is_admin: number; disabled_at: string | null }>(
      env.DB,
      "SELECT is_admin, disabled_at FROM users WHERE id = $id",
      { id: "u_fx_admin" },
    );
    expect(row).toEqual({ is_admin: 1, disabled_at: null });
    expect(await auditRows("u_fx_admin")).toHaveLength(0);
  });

  test("re-enabling an already active sole admin is a harmless no-op", async () => {
    const res = await patchUser(admin, "u_fx_admin", { disabled: false });
    expect(res.status).toBe(200);
    expect(AdminUserSchema.parse(await res.json())).toMatchObject({ isAdmin: true, disabled: false });
  });

  test("a second active admin lets the first hand over and the new sole admin locks again", async () => {
    expect((await patchUser(admin, "u_fx_lin", { isAdmin: true })).status).toBe(200);
    const lin = await login("demo@socrates.tw");
    expect((await call("/api/admin/users", { headers: { Cookie: lin } })).status).toBe(200);

    const handOver = await patchUser(admin, "u_fx_admin", { isAdmin: false });
    expect(handOver.status).toBe(200);
    expect(AdminUserSchema.parse(await handOver.json()).isAdmin).toBe(false);
    expect((await call("/api/admin/users", { headers: { Cookie: admin } })).status).toBe(401);

    const linDemoteSelf = await patchUser(lin, "u_fx_lin", { isAdmin: false });
    expect(linDemoteSelf.status).toBe(409);
    expect(str(await linDemoteSelf.json(), "code")).toBe("last_admin");

    expect((await patchUser(lin, "u_fx_admin", { isAdmin: true })).status).toBe(200);
    expect((await patchUser(lin, "u_fx_lin", { isAdmin: false })).status).toBe(200);

    admin = await login("admin@socrates.tw");
    const finalAdmins = await all<{ id: string }>(
      env.DB,
      "SELECT id FROM users WHERE is_admin = 1 AND disabled_at IS NULL",
    );
    expect(finalAdmins.map((row) => row.id)).toEqual(["u_fx_admin"]);
  });

  test("refuses to promote a disabled account but still demotes a disabled admin", async () => {
    expect((await patchUser(admin, "u_fx_student_c", { disabled: true })).status).toBe(200);
    const promoteDisabled = await patchUser(admin, "u_fx_student_c", { isAdmin: true });
    expect(promoteDisabled.status).toBe(409);
    expect(str(await promoteDisabled.json(), "code")).toBe("conflict");
    expect((await patchUser(admin, "u_fx_student_c", { disabled: false })).status).toBe(200);

    expect((await patchUser(admin, "u_fx_student_d", { isAdmin: true })).status).toBe(200);
    expect((await patchUser(admin, "u_fx_student_d", { disabled: true })).status).toBe(200);
    const demoteDisabled = await patchUser(admin, "u_fx_student_d", { isAdmin: false });
    expect(demoteDisabled.status).toBe(200);
    expect(AdminUserSchema.parse(await demoteDisabled.json())).toMatchObject({ isAdmin: false, disabled: true });
    expect((await patchUser(admin, "u_fx_student_d", { disabled: false })).status).toBe(200);
  });

  test("role changes are admin-only, validate one change per call, and reject legacy capability grants", async () => {
    expect((await call("/api/admin/users/u_fx_student_a", patchInit({ isAdmin: true }, ""))).status).toBe(401);

    const student = await login("student-a@socrates.tw");
    const denied = await patchUser(student, "u_fx_student_a", { isAdmin: true });
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("forbidden");

    const mixed = await patchUser(admin, "u_fx_student_a", { isAdmin: true, disabled: false });
    expect(mixed.status).toBe(422);
    expect(str(await mixed.json(), "code")).toBe("validation");

    const legacy = await patchUser(admin, "u_fx_student_a", { canManageClasses: true });
    expect(legacy.status).toBe(422);

    const missing = await patchUser(admin, "u_does_not_exist", { isAdmin: true });
    expect(missing.status).toBe(404);
  });
});
