import { z } from "zod";
import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { AdminUserSchema, StoredAdminJsonCodec } from "@socrates/contract";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { all, one } from "@socrates/lib/d1";
import { FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import { agentUpgrade, call, closeCodeOf, cookieOf, frames, str, upgradedWebSocket } from "./helpers";

const migrations = inject("d1Migrations");
const STRONG_PASSWORD = "Pw7qx9Kz2Vt!mQe";

function jsonInit(body: unknown, cookie?: string, method = "POST"): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  };
}

function patchAdminInit(body: unknown, cookie: string): RequestInit {
  return jsonInit(body, cookie, "PATCH");
}

async function login(email: string, password = FIXTURE_PASSWORD): Promise<string> {
  const res = await call("/api/auth/login", jsonInit({ email, password }));
  expect(res.status).toBe(200);
  return cookieOf(res);
}

async function createUser(admin: string, name: string): Promise<{ id: string; email: string }> {
  const email = `role-${crypto.randomUUID()}@socrates.tw`;
  const res = await call("/api/admin/users", jsonInit({ name, email, password: STRONG_PASSWORD }, admin));
  expect(res.status).toBe(201);
  return { id: str(await res.json(), "id"), email };
}

async function setAdmin(cookie: string, id: string, isAdmin: boolean): Promise<Response> {
  return call(`/api/admin/users/${id}/admin`, patchAdminInit({ isAdmin }, cookie));
}

async function searchUsers(cookie: string, search?: string): Promise<z.infer<typeof AdminUserSchema>[]> {
  const path = search === undefined ? "/api/admin/users" : `/api/admin/users?search=${encodeURIComponent(search)}`;
  const res = await call(path, { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  return z.array(AdminUserSchema).parse(await res.json());
}

async function auditRowsFor(userId: string): Promise<
  Array<{
    action: string;
    target: string;
    before_json: string | null;
    after_json: string | null;
  }>
> {
  return await all(
    env.DB,
    `SELECT action, target, before_json, after_json
     FROM admin_actions
     WHERE target = $target
     ORDER BY id`,
    { target: `user:${userId}` },
  );
}

function decodeAudit(column: string | null): unknown {
  return column === null ? null : StoredAdminJsonCodec.decode(JSON.parse(column));
}

async function deleteWithReauth(session: string, password: string): Promise<Response> {
  const reauth = await call("/api/auth/reauth/password", jsonInit({ password }, session));
  expect(reauth.status).toBe(200);
  return call("/api/me", { method: "DELETE", headers: { Cookie: `${session}; ${cookieOf(reauth)}` } });
}

let admin: string;

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  admin = await login("admin@socrates.tw");
});

describe("admin role management (#798)", () => {
  test("search and role changes are admin-only", async () => {
    expect((await call("/api/admin/users?search=lin")).status).toBe(401);
    expect((await setAdmin("", "u_fx_student_a", true)).status).toBe(401);

    const student = await login("student-a@socrates.tw");
    const listed = await call("/api/admin/users?search=lin", { headers: { Cookie: student } });
    expect(listed.status).toBe(403);
    expect(str(await listed.json(), "code")).toBe("forbidden");

    const promoted = await setAdmin(student, "u_fx_student_a", true);
    expect(promoted.status).toBe(403);
    expect(str(await promoted.json(), "code")).toBe("forbidden");
    const row = await one<{ is_admin: number }>(env.DB, "SELECT is_admin FROM users WHERE id = $id", {
      id: "u_fx_student_a",
    });
    expect(row?.is_admin).toBe(0);
  });

  test("admin searches users by name or email with literal wildcard matching", async () => {
    const allUsers = await searchUsers(admin);
    expect(allUsers.length).toBeGreaterThanOrEqual(8);
    expect(allUsers.some((user) => user.id === "u_fx_lin")).toBe(true);

    const byEmail = await searchUsers(admin, "student-a@");
    expect(byEmail.map((user) => user.id)).toEqual(["u_fx_student_a"]);

    const byName = await searchUsers(admin, "林老師");
    expect(byName.map((user) => user.id)).toEqual(["u_fx_lin"]);

    const byPartialEmail = await searchUsers(admin, "STUDENT-B");
    expect(byPartialEmail.map((user) => user.id)).toEqual(["u_fx_student_b"]);

    const wildcard = await searchUsers(admin, "%");
    expect(wildcard).toEqual([]);

    const missing = await searchUsers(admin, "no-such-account");
    expect(missing).toEqual([]);
  });

  test("promote and demote are audited, update live admin access, and demotion invalidates sessions", async () => {
    const target = await createUser(admin, "提權對象");
    const targetSession = await login(target.email, STRONG_PASSWORD);

    const beforePromote = await call("/api/admin/overview", { headers: { Cookie: targetSession } });
    expect(beforePromote.status).toBe(403);
    expect(str(await beforePromote.json(), "code")).toBe("forbidden");

    const promoted = await setAdmin(admin, target.id, true);
    expect(promoted.status).toBe(200);
    expect(AdminUserSchema.parse(await promoted.json()).isAdmin).toBe(true);

    const afterPromote = await call("/api/admin/overview", { headers: { Cookie: targetSession } });
    expect(afterPromote.status).toBe(200);

    const promoteAudit = await auditRowsFor(target.id);
    expect(promoteAudit.map((row) => row.action)).toEqual(["admin_user.create", "admin_user.promote"]);
    const promoteRow = promoteAudit.at(-1);
    expect(promoteRow).toMatchObject({ action: "admin_user.promote", target: `user:${target.id}` });
    expect(decodeAudit(promoteRow?.before_json ?? null)).toEqual({ isAdmin: false });
    expect(decodeAudit(promoteRow?.after_json ?? null)).toEqual({ isAdmin: true });

    const demoted = await setAdmin(admin, target.id, false);
    expect(demoted.status).toBe(200);
    expect(AdminUserSchema.parse(await demoted.json()).isAdmin).toBe(false);

    const afterDemote = await auditRowsFor(target.id);
    expect(afterDemote.map((row) => row.action)).toEqual([
      "admin_user.create",
      "admin_user.promote",
      "admin_user.demote",
    ]);
    const demoteRow = afterDemote.at(-1);
    expect(decodeAudit(demoteRow?.before_json ?? null)).toEqual({ isAdmin: true });
    expect(decodeAudit(demoteRow?.after_json ?? null)).toEqual({ isAdmin: false });

    expect(await (await call("/api/me", { headers: { Cookie: targetSession } })).json()).toBeNull();
    expect((await call("/api/admin/overview", { headers: { Cookie: targetSession } })).status).toBe(401);

    const relogin = await login(target.email, STRONG_PASSWORD);
    const denied = await call("/api/admin/overview", { headers: { Cookie: relogin } });
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("forbidden");
  });

  test("demotion disconnects the target's open solo socket immediately", async () => {
    const target = await createUser(admin, "降權斷線");
    const targetSession = await login(target.email, STRONG_PASSWORD);
    const thread = await call("/api/solo/threads", jsonInit({ title: "降權對話" }, targetSession));
    expect(thread.status).toBe(201);
    const threadId = str(await thread.json(), "id");

    const socket = await upgradedWebSocket(
      await agentUpgrade(`/agents/solo-chat/${target.id}:${threadId}`, targetSession),
      "solo ws",
    );
    const closed = closeCodeOf(socket);
    const rx = frames(socket);
    await rx.until((frames) => frames.some((frame) => frame.type === "event" && frame.event === "hello"));

    expect((await setAdmin(admin, target.id, true)).status).toBe(200);
    const demoted = await setAdmin(admin, target.id, false);
    expect(demoted.status).toBe(200);

    expect(await closed).toBe(1008);
  });

  test("the last active admin cannot be demoted or deleted", async () => {
    const selfDemote = await setAdmin(admin, "u_fx_admin", false);
    expect(selfDemote.status).toBe(409);
    expect(str(await selfDemote.json(), "code")).toBe("last_admin");
    const stillAdmin = await one<{ is_admin: number; disabled_at: string | null }>(
      env.DB,
      "SELECT is_admin, disabled_at FROM users WHERE id = $id",
      { id: "u_fx_admin" },
    );
    expect(stillAdmin).toEqual({ is_admin: 1, disabled_at: null });
    expect((await auditRowsFor("u_fx_admin")).filter((row) => row.action === "admin_user.demote")).toEqual([]);

    const deleted = await deleteWithReauth(admin, FIXTURE_PASSWORD);
    expect(deleted.status).toBe(409);
    expect(str(await deleted.json(), "code")).toBe("last_admin");
    const stillThere = await one<{ id: string }>(env.DB, "SELECT id FROM users WHERE id = $id", {
      id: "u_fx_admin",
    });
    expect(stillThere?.id).toBe("u_fx_admin");
  });

  test("a disabled admin can be demoted while another active admin remains", async () => {
    const target = await createUser(admin, "停用管理員");
    expect((await setAdmin(admin, target.id, true)).status).toBe(200);
    const disabled = await call(`/api/admin/users/${target.id}`, patchAdminInit({ disabled: true }, admin));
    expect(disabled.status).toBe(200);

    const demoted = await setAdmin(admin, target.id, false);
    expect(demoted.status).toBe(200);
    expect(AdminUserSchema.parse(await demoted.json()).isAdmin).toBe(false);
    const actions = (await auditRowsFor(target.id)).map((row) => row.action);
    expect(actions).toContain("admin_user.demote");
  });
});
