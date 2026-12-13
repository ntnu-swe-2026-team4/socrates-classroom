import { env } from "cloudflare:workers";
import { applyD1Migrations, reset } from "cloudflare:test";
import { SignupResultSchema } from "@socrates/contract";
import { beforeEach, expect, inject, test } from "vitest";
import { one } from "@socrates/lib/d1";
import { seedFixture } from "../src/seed";
import { call, cookieOf, must, rows, str, verifyUserEmail } from "./helpers";

const migrations = inject("d1Migrations");

beforeEach(reset);

const ETHICS = "c_fx_ethics";
const ACTIVITY = "a_fx_philosophy";
const PHILOSOPHY = "c_fx_philosophy";
const ETHICS_ACTIVITY = "a_fx_ethics";

async function fresh(): Promise<void> {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
}

async function signup(name: string): Promise<{ cookie: string; userId: string; classroomId: string | null }> {
  const res = await call("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      email: `${crypto.randomUUID()}@socrates.tw`,
      password: "Pw7qx9Kz2Vt!mQe",
      tosAccepted: true,
    }),
  });
  expect(res.status).toBe(200);
  const body = SignupResultSchema.parse(await res.json());
  return { cookie: cookieOf(res), userId: body.id, classroomId: body.classroomId };
}

async function memberCount(classroomId: string): Promise<number> {
  const row = await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM members WHERE classroom_id = $id", {
    id: classroomId,
  });
  return must(row, "member count").n;
}

test("signup lands the new account in a default classroom with a live activity", async () => {
  await fresh();
  expect(await memberCount(ETHICS)).toBe(0);
  const { cookie, userId, classroomId } = await signup("試用生甲");
  expect(classroomId).toBe(ETHICS);

  const member = await one<{ name: string }>(
    env.DB,
    "SELECT name FROM members WHERE classroom_id = $cid AND user_id = $uid",
    {
      cid: ETHICS,
      uid: userId,
    },
  );
  expect(str(member, "name")).toBe("試用生甲");

  const participant = await one<{ kind: string; display_name: string }>(
    env.DB,
    "SELECT kind, display_name FROM activity_participants WHERE activity_id = $aid AND user_id = $uid",
    { aid: ETHICS_ACTIVITY, uid: userId },
  );
  expect(str(participant, "kind")).toBe("member");
  expect(str(participant, "display_name")).toBe("試用生甲");

  await verifyUserEmail(userId);
  const list = rows(await (await call("/api/classrooms", { headers: { Cookie: cookie } })).json());
  expect(list.map((room) => str(room, "id"))).toEqual([ETHICS]);
  expect(str(list[0], "role")).toBe("student");
});

test("signup spreads across default classrooms by roster size", async () => {
  await fresh();
  const landed: Array<string | null> = [];
  for (let index = 0; index < 5; index += 1) {
    landed.push((await signup(`試用生${index}`)).classroomId);
  }
  expect(landed).toEqual([ETHICS, ETHICS, ETHICS, ETHICS, PHILOSOPHY]);
  expect(await memberCount(ETHICS)).toBe(4);
  expect(await memberCount(PHILOSOPHY)).toBe(4);
});

test("signup falls back to no classroom when no classroom is designated", async () => {
  await fresh();
  await env.DB.prepare("UPDATE classrooms SET is_default = 0").run();
  const { cookie, userId, classroomId } = await signup("試用生乙");
  expect(classroomId).toBeNull();
  const member = await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM members WHERE user_id = $uid", {
    uid: userId,
  });
  expect(must(member, "membership count").n).toBe(0);
  await verifyUserEmail(userId);
  const list = rows(await (await call("/api/classrooms", { headers: { Cookie: cookie } })).json());
  expect(list).toEqual([]);
});

test("signup falls back to no classroom when every designated activity has finished", async () => {
  await fresh();
  await env.DB.prepare("UPDATE activities SET finished_at = '2026-01-01T00:00:00Z'").run();
  const { userId, classroomId } = await signup("試用生丙");
  expect(classroomId).toBeNull();
  const participant = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM activity_participants WHERE user_id = $uid",
    { uid: userId },
  );
  expect(must(participant, "participant count").n).toBe(0);
});

test("roster name collisions inside the default classroom resolve by suffixing", async () => {
  await fresh();
  await env.DB.prepare("UPDATE classrooms SET is_default = 0 WHERE id = $id").bind(ETHICS).run();
  const first = await signup("王小明");
  expect(first.classroomId).toBe(PHILOSOPHY);
  const firstName = await one<{ name: string }>(
    env.DB,
    "SELECT name FROM members WHERE classroom_id = $cid AND user_id = $uid",
    { cid: PHILOSOPHY, uid: first.userId },
  );
  expect(str(firstName, "name")).toBe("王小明 2");

  const second = await signup("王小明");
  const secondName = await one<{ name: string }>(
    env.DB,
    "SELECT name FROM members WHERE classroom_id = $cid AND user_id = $uid",
    { cid: PHILOSOPHY, uid: second.userId },
  );
  expect(str(secondName, "name")).toBe("王小明 3");
});

test("a forced enrollment failure leaves signup clean with no enrollment rows", async () => {
  await fresh();
  await env.DB.prepare("UPDATE classrooms SET is_default = 0 WHERE id = $id").bind(ETHICS).run();
  const holder = await one<{ id: string }>(env.DB, "SELECT id FROM users WHERE email = $email", {
    email: "student-a@socrates.tw",
  });
  const holderId = str(holder, "id");
  const blocked = ["王小明 2"];
  for (let attempt = 2; attempt <= 8; attempt += 1) blocked.push(`王小明 2 ${attempt}`);
  for (const name of blocked) {
    await env.DB.prepare(
      "INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at) VALUES (?, ?, ?, 'member', ?, ?, ?)",
    )
      .bind(ACTIVITY, `p_blocked_${name}`, holderId, name, "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z")
      .run();
  }
  const res = await call("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "王小明",
      email: "blocked@socrates.tw",
      password: "Pw7qx9Kz2Vt!mQe",
      tosAccepted: true,
    }),
  });
  expect(res.status).toBe(200);
  const body = SignupResultSchema.parse(await res.json());
  expect(body.classroomId).toBeNull();
  const member = await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM members WHERE user_id = $uid", {
    uid: body.id,
  });
  expect(must(member, "membership count").n).toBe(0);
  const participant = await one<{ n: number }>(
    env.DB,
    "SELECT COUNT(*) AS n FROM activity_participants WHERE user_id = $uid",
    { uid: body.id },
  );
  expect(must(participant, "participant count").n).toBe(0);
  const session = cookieOf(res);
  expect((await call("/api/me", { headers: { Cookie: session } })).status).toBe(200);
  const retry = await call("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "王小明",
      email: "blocked@socrates.tw",
      password: "Pw7qx9Kz2Vt!mQe",
      tosAccepted: true,
    }),
  });
  expect(retry.status).toBe(409);
  expect(str(await retry.json(), "code")).toBe("email_taken");
});
