import { z } from "zod";
import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import {
  AdminUserBulkCreateResultSchema,
  AdminOverviewSchema,
  AdminUserSchema,
  ClassroomSummarySchema,
} from "@socrates/contract";
import { beforeAll, describe, expect, test } from "vitest";
import { inject } from "vitest";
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

async function classroomsOf(cookie: string): Promise<z.infer<typeof ClassroomSummarySchema>[]> {
  const res = await call("/api/classrooms", { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  return z.array(ClassroomSummarySchema).parse(await res.json());
}

let admin: string;

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  admin = await login("admin@socrates.tw");
});

describe("admin account management (no-mode, #210)", () => {
  test("admin endpoints are denied to anonymous and to non-admin sessions", async () => {
    expect((await call("/api/admin/users")).status).toBe(401);

    const student = await login("student-a@socrates.tw");
    const listed = await call("/api/admin/users", { headers: { Cookie: student } });
    expect(listed.status).toBe(403);
    expect(str(await listed.json(), "code")).toBe("forbidden");

    const created = await call(
      "/api/admin/users",
      jsonInit({ name: "越權", email: "nope@socrates.tw", password: "abcdefgh" }, student),
    );
    expect(created.status).toBe(403);
  });

  test("admin lists every account with admin flag and disabled state, no capability column", async () => {
    const res = await call("/api/admin/users", { headers: { Cookie: admin } });
    expect(res.status).toBe(200);
    const users = z.array(AdminUserSchema).parse(await res.json());
    const byId = new Map(users.map((user) => [user.id, user]));
    expect(byId.get("u_fx_admin")).toMatchObject({ isAdmin: true, disabled: false });
    expect(byId.get("u_fx_lin")).toMatchObject({ isAdmin: false, disabled: false });
    expect(byId.get("u_fx_student_a")).toMatchObject({ isAdmin: false, disabled: false });
    for (const user of users) expect("canManageClasses" in user).toBe(false);
  });

  test("any logged-in account can create classrooms without a grant (#210)", async () => {
    const student = await login("student-c@socrates.tw");
    const me = await call("/api/me", { headers: { Cookie: student } });
    const meBody = await me.json();
    expect("canManageClasses" in (typeof meBody === "object" && meBody !== null ? meBody : {})).toBe(false);

    const created = await call("/api/classrooms", jsonInit({ name: "學生自建班" }, student));
    expect(created.status).toBe(201);

    const topics = await call("/api/topics", { headers: { Cookie: student } });
    expect(topics.status).toBe(200);

    const legacyGrant = await patchUser(admin, "u_fx_student_c", { canManageClasses: true });
    expect(legacyGrant.status).toBe(422);
    expect(str(await legacyGrant.json(), "code")).toBe("validation");
  });

  test("disable revokes the live session immediately, blocks login, and re-enable needs a fresh login", async () => {
    const student = await login("student-c@socrates.tw");
    expect((await call("/api/classrooms", { headers: { Cookie: student } })).status).toBe(200);

    const disabled = await patchUser(admin, "u_fx_student_c", { disabled: true });
    expect(disabled.status).toBe(200);
    expect(AdminUserSchema.parse(await disabled.json()).disabled).toBe(true);

    const afterDisable = await call("/api/classrooms", { headers: { Cookie: student } });
    expect(afterDisable.status).toBe(403);
    expect(str(await afterDisable.json(), "code")).toBe("account_disabled");
    expect(await (await call("/api/me", { headers: { Cookie: student } })).json()).toBeNull();

    const relogin = await call(
      "/api/auth/login",
      jsonInit({ email: "student-c@socrates.tw", password: FIXTURE_PASSWORD }),
    );
    expect(relogin.status).toBe(403);
    expect(str(await relogin.json(), "code")).toBe("account_disabled");

    const enabled = await patchUser(admin, "u_fx_student_c", { disabled: false });
    expect(enabled.status).toBe(200);
    expect(AdminUserSchema.parse(await enabled.json()).disabled).toBe(false);

    expect((await call("/api/classrooms", { headers: { Cookie: student } })).status).toBe(401);
    await login("student-c@socrates.tw");
  });

  test("one account can teach one classroom and be a student in another", async () => {
    const lin = await login("demo@socrates.tw");
    const chen = await login("chen@socrates.tw");

    const created = await call("/api/classrooms", jsonInit({ name: "陳老師的班" }, chen));
    expect(created.status).toBe(201);

    const joined = await call("/api/join", jsonInit({ code: "demo-eths", tosAccepted: true }, chen));
    expect(joined.status).toBe(200);

    const chenRooms = await classroomsOf(chen);
    const roles = new Set(chenRooms.map((room) => room.role));
    expect(roles.has("teacher")).toBe(true);
    expect(roles.has("student")).toBe(true);
    expect(chenRooms.find((room) => room.id === "c_fx_philosophy")?.role).toBe("student");
    expect(chenRooms.find((room) => room.id === "c_fx_ethics")?.role).toBe("student");

    const linRooms = await classroomsOf(lin);
    expect(linRooms.every((room) => room.role === "teacher")).toBe(true);
  });

  test("admin creates an account with a password; duplicate email conflicts", async () => {
    const email = `made-${Date.now()}@socrates.tw`;
    const created = await call(
      "/api/admin/users",
      jsonInit({ name: "供應帳號", email, password: "Pw7qx9Kz2Vt!mQe" }, admin),
    );
    expect(created.status).toBe(201);
    const payload = AdminUserSchema.parse(await created.json());
    expect("canManageClasses" in payload).toBe(false);
    expect(payload.isAdmin).toBe(false);

    const fresh = await login(email, "Pw7qx9Kz2Vt!mQe");
    expect((await call("/api/topics", { headers: { Cookie: fresh } })).status).toBe(200);

    const duplicate = await call(
      "/api/admin/users",
      jsonInit({ name: "重複", email, password: "Pw7qx9Kz2Vt!mQe" }, admin),
    );
    expect(duplicate.status).toBe(409);
    expect(str(await duplicate.json(), "code")).toBe("conflict");
  });

  test("admin bulk-creates accounts (#800): generated temporary passwords let students log in at once", async () => {
    const stamp = Date.now();
    const res = await call(
      "/api/admin/users/bulk",
      jsonInit(
        {
          rows: [
            { name: "批量一", email: `bulk-a-${stamp}@socrates.tw` },
            { name: "批量二", email: `bulk-b-${stamp}@socrates.tw`, password: "Pw7qx9Kz2Vt!mQe" },
          ],
        },
        admin,
      ),
    );
    expect(res.status).toBe(200);
    const result = AdminUserBulkCreateResultSchema.parse(await res.json());
    expect(result.failed).toEqual([]);
    expect(result.created).toHaveLength(2);
    const [generated, chosen] = result.created;
    expect(generated?.user.name).toBe("批量一");
    expect(generated?.user.isAdmin).toBe(false);
    expect(generated?.user.disabled).toBe(false);
    expect(generated?.temporaryPassword).toMatch(/^[abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/);
    expect(chosen?.user.name).toBe("批量二");
    expect(chosen?.temporaryPassword).toBeNull();

    const withGenerated = await login(`bulk-a-${stamp}@socrates.tw`, generated?.temporaryPassword ?? "");
    expect((await call("/api/topics", { headers: { Cookie: withGenerated } })).status).toBe(200);
    const withChosen = await login(`bulk-b-${stamp}@socrates.tw`, "Pw7qx9Kz2Vt!mQe");
    expect((await call("/api/topics", { headers: { Cookie: withChosen } })).status).toBe(200);
  });

  test("bulk create reports conflicts per row and keeps creating the rest", async () => {
    const stamp = Date.now();
    const email = `bulk-dup-${stamp}@socrates.tw`;
    const first = await call("/api/admin/users", jsonInit({ name: "先建", email, password: "Pw7qx9Kz2Vt!mQe" }, admin));
    expect(first.status).toBe(201);

    const res = await call(
      "/api/admin/users/bulk",
      jsonInit(
        {
          rows: [
            { name: "重複信箱", email },
            { name: "批次內重複", email: `bulk-twice-${stamp}@socrates.tw` },
            { name: "批次內重複", email: `bulk-twice-${stamp}@socrates.tw` },
            { name: "會成功", email: `bulk-ok-${stamp}@socrates.tw` },
          ],
        },
        admin,
      ),
    );
    expect(res.status).toBe(200);
    const result = AdminUserBulkCreateResultSchema.parse(await res.json());
    expect(result.created.map((row) => row.user.email).sort()).toEqual([
      `bulk-ok-${stamp}@socrates.tw`,
      `bulk-twice-${stamp}@socrates.tw`,
    ]);
    expect(result.failed).toEqual([
      { line: 1, name: "重複信箱", email, code: "conflict" },
      { line: 3, name: "批次內重複", email: `bulk-twice-${stamp}@socrates.tw`, code: "conflict" },
    ]);
  });

  test("bulk create is admin-only and validates the payload", async () => {
    const anon = await call("/api/admin/users/bulk", jsonInit({ rows: [{ name: "x", email: "x@socrates.tw" }] }));
    expect(anon.status).toBe(401);
    const student = await login("student-a@socrates.tw");
    const denied = await call(
      "/api/admin/users/bulk",
      jsonInit({ rows: [{ name: "x", email: "x@socrates.tw" }] }, student),
    );
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("forbidden");

    const empty = await call("/api/admin/users/bulk", jsonInit({ rows: [] }, admin));
    expect(empty.status).toBe(422);
    const badEmail = await call(
      "/api/admin/users/bulk",
      jsonInit({ rows: [{ name: "x", email: "not-an-email" }] }, admin),
    );
    expect(badEmail.status).toBe(422);
    const shortPassword = await call(
      "/api/admin/users/bulk",
      jsonInit({ rows: [{ name: "x", email: "x@socrates.tw", password: "short" }] }, admin),
    );
    expect(shortPassword.status).toBe(422);
    const weakEmail = `bulk-weak-${Date.now()}@socrates.tw`;
    const weakPassword = await call(
      "/api/admin/users/bulk",
      jsonInit({ rows: [{ name: "x", email: weakEmail, password: "passwordpassword" }] }, admin),
    );
    expect(weakPassword.status).toBe(422);
    expect(str(await weakPassword.json(), "code")).toBe("weak_password");
    const createdAfterWeak = await call("/api/admin/users", { headers: { Cookie: admin } });
    const usersAfterWeak = z.array(AdminUserSchema).parse(await createdAfterWeak.json());
    expect(usersAfterWeak.some((user) => user.email === weakEmail)).toBe(false);
    const tooMany = await call(
      "/api/admin/users/bulk",
      jsonInit(
        { rows: Array.from({ length: 201 }, (_, i) => ({ name: `u${i}`, email: `u${i}-${Date.now()}@socrates.tw` })) },
        admin,
      ),
    );
    expect(tooMany.status).toBe(422);
  });

  test("each bulk-created account is audited as admin_user.create", async () => {
    const stamp = Date.now();
    const res = await call(
      "/api/admin/users/bulk",
      jsonInit(
        {
          rows: [
            { name: "稽核一", email: `bulk-audit-a-${stamp}@socrates.tw` },
            { name: "稽核二", email: `bulk-audit-b-${stamp}@socrates.tw` },
          ],
        },
        admin,
      ),
    );
    expect(res.status).toBe(200);
    const result = AdminUserBulkCreateResultSchema.parse(await res.json());
    expect(result.created).toHaveLength(2);

    const targets = new Set(result.created.map((row) => `user:${row.user.id}`));
    const actions = await all<{ action: string; target: string }>(
      env.DB,
      `SELECT action, target FROM admin_actions WHERE target LIKE 'user:%' ORDER BY id DESC LIMIT 4`,
    );
    const created = actions.filter((row) => targets.has(row.target));
    expect(created).toHaveLength(2);
    for (const row of created) expect(row.action).toBe("admin_user.create");
  });

  test("admin cannot disable itself and each update carries exactly one change", async () => {
    const self = await patchUser(admin, "u_fx_admin", { disabled: true });
    expect(self.status).toBe(409);

    const mixed = await patchUser(admin, "u_fx_student_a", { isAdmin: true, disabled: false });
    expect(mixed.status).toBe(422);
    expect(str(await mixed.json(), "code")).toBe("validation");

    const legacy = await patchUser(admin, "u_fx_student_a", { canManageClasses: true });
    expect(legacy.status).toBe(422);
    expect(str(await legacy.json(), "code")).toBe("validation");
  });
});

describe("admin overview (#185)", () => {
  test("overview is admin-only and counts accounts, classrooms and running activities", async () => {
    expect((await call("/api/admin/overview")).status).toBe(401);

    const student = await login("student-a@socrates.tw");
    const denied = await call("/api/admin/overview", { headers: { Cookie: student } });
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("forbidden");

    const res = await call("/api/admin/overview", { headers: { Cookie: admin } });
    expect(res.status).toBe(200);
    const overview = AdminOverviewSchema.parse(await res.json());

    const counts = await one<{ users: number; classrooms: number; running: number }>(
      env.DB,
      `SELECT (SELECT COUNT(*) FROM users) AS users,
              (SELECT COUNT(*) FROM classrooms) AS classrooms,
              (SELECT COUNT(*) FROM activities WHERE finished_at IS NULL) AS running`,
    );
    expect(overview).toEqual({
      users: counts?.users ?? 0,
      classrooms: counts?.classrooms ?? 0,
      runningActivities: counts?.running ?? 0,
    });
  });
});

describe("who decides the report axes (#159): the backend locks one or lets the teacher choose, after deploy", () => {
  const putSettings = (cookie: string, body: unknown) =>
    call("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(body),
    });
  const configNow = async () => str(await (await call("/api/config")).json(), "reportAxes");

  test("only an admin reads or changes it", async () => {
    expect((await call("/api/admin/settings")).status).toBe(401);
    expect((await call("/api/admin/settings", { method: "PUT" })).status).toBe(401);
    const teacher = await login("demo@socrates.tw");
    expect((await call("/api/admin/settings", { headers: { Cookie: teacher } })).status).toBe(403);
    expect((await putSettings(teacher, { reportAxes: "ai" })).status).toBe(403);
    const invalid = await putSettings(admin, { reportAxes: "nobody" });
    expect(invalid.status).toBe(422);
    expect(str(await invalid.json(), "code")).toBe("validation");
    const read = await call("/api/admin/settings", { headers: { Cookie: admin } });
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual({ reportAxes: "both" });
  });

  test("both: the teacher chooses per activity; locked: only that one starts; each change applies at once", async () => {
    const teacher = await login("demo@socrates.tw");
    const room = await call("/api/classrooms", jsonInit({ name: "決定權班" }, teacher));
    expect(room.status).toBe(201);
    const classroomId = str(await room.json(), "classroomId");
    const bare = await call(
      `/api/classrooms/${classroomId}/topics`,
      jsonInit({ title: "沒軸的題", statement: "要不要軸？", prompts: [] }, teacher),
    );
    expect(bare.status).toBe(201);
    const bareTopicId = str(await bare.json(), "id");
    const withAxes = await call(
      `/api/classrooms/${classroomId}/topics`,
      jsonInit(
        {
          title: "有軸的題",
          statement: "要有軸嗎？",
          prompts: [],
          axes: [{ name: "軸一", left: "左", right: "右" }],
        },
        teacher,
      ),
    );
    expect(withAxes.status).toBe(201);
    const withAxesTopicId = str(await withAxes.json(), "id");
    const start = (topicId: string, reportAxes?: string) =>
      call(
        `/api/classrooms/${classroomId}/activities`,
        jsonInit({ topicId, mode: "test", ...(reportAxes ? { reportAxes } : {}) }, teacher),
      );
    const codeOf = async (res: Response) => str(await res.json(), "code");
    const storedAxesOf = async (res: Response) => {
      const activityId = str(await res.json(), "activityId");
      const row = await one<{ report_axes: string | null }>(
        env.DB,
        "SELECT report_axes FROM activities WHERE id = $id",
        { id: activityId },
      );
      return row?.report_axes ?? null;
    };
    try {
      expect(await configNow()).toBe("both");
      const aiStarted = await start(bareTopicId, "ai");
      expect(aiStarted.status).toBe(201);
      expect(await storedAxesOf(aiStarted)).toBe("ai");

      const teacherSet = await start(bareTopicId, "teacher");
      expect(teacherSet.status).toBe(422);
      expect(await codeOf(teacherSet)).toBe("topic_axes_required");

      const defaultOmitted = await start(bareTopicId);
      expect(defaultOmitted.status).toBe(201);
      expect(await storedAxesOf(defaultOmitted)).toBe("ai");

      const teacherWithAxes = await start(withAxesTopicId, "teacher");
      expect(teacherWithAxes.status).toBe(201);
      expect(await storedAxesOf(teacherWithAxes)).toBe("teacher");

      const lockedAi = await putSettings(admin, { reportAxes: "ai" });
      expect(lockedAi.status).toBe(200);
      expect(await lockedAi.json()).toEqual({ reportAxes: "ai" });
      expect(await configNow()).toBe("ai");
      const aiLockedStarted = await start(bareTopicId);
      expect(aiLockedStarted.status).toBe(201);
      expect(await storedAxesOf(aiLockedStarted)).toBe("ai");
      const refusedTeacher = await start(withAxesTopicId, "teacher");
      expect(refusedTeacher.status).toBe(422);
      expect(await codeOf(refusedTeacher)).toBe("report_axes_not_allowed");

      const lockedTeacher = await putSettings(admin, { reportAxes: "teacher" });
      expect(lockedTeacher.status).toBe(200);
      expect(await lockedTeacher.json()).toEqual({ reportAxes: "teacher" });
      expect(await configNow()).toBe("teacher");
      const refusedAi = await start(withAxesTopicId, "ai");
      expect(refusedAi.status).toBe(422);
      expect(await codeOf(refusedAi)).toBe("report_axes_not_allowed");
      const teacherLockedStarted = await start(withAxesTopicId);
      expect(teacherLockedStarted.status).toBe(201);
      expect(await storedAxesOf(teacherLockedStarted)).toBe("teacher");
    } finally {
      await putSettings(admin, { reportAxes: "both" });
    }
  });
});
