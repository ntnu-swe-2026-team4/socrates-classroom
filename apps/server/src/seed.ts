import type { Db } from "@socrates/lib/d1";
import { batch, one, run } from "@socrates/lib/d1";
import { hashPassword } from "@socrates/lib/session";
import { nowIso } from "@socrates/lib/http";

export const FIXTURE_PASSWORD = "demo-demo";

export interface SeedOptions {
  readonly production?: boolean;
}

function fixturePasswordOf(account: FixtureAccount, options: SeedOptions): string {
  return account.fixtureRole === "admin" && options.production === true ? crypto.randomUUID() : FIXTURE_PASSWORD;
}

export type FixtureRole = "admin" | "teacher" | "student";

export interface FixtureAccount {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  fixtureRole: FixtureRole;
}

export const FIXTURE_ACCOUNTS: readonly FixtureAccount[] = [
  {
    id: "u_fx_admin",
    name: "系統管理員",
    email: "admin@socrates.tw",
    isAdmin: true,
    fixtureRole: "admin",
  },
  {
    id: "u_fx_lin",
    name: "林老師",
    email: "demo@socrates.tw",
    isAdmin: false,
    fixtureRole: "teacher",
  },
  {
    id: "u_fx_chen",
    name: "陳老師",
    email: "chen@socrates.tw",
    isAdmin: false,
    fixtureRole: "teacher",
  },
  {
    id: "u_fx_student_a",
    name: "王小明",
    email: "student-a@socrates.tw",
    isAdmin: false,
    fixtureRole: "student",
  },
  {
    id: "u_fx_student_b",
    name: "李美玲",
    email: "student-b@socrates.tw",
    isAdmin: false,
    fixtureRole: "student",
  },
  {
    id: "u_fx_student_c",
    name: "陳志豪",
    email: "student-c@socrates.tw",
    isAdmin: false,
    fixtureRole: "student",
  },
  {
    id: "u_fx_student_d",
    name: "林怡君",
    email: "student-d@socrates.tw",
    isAdmin: false,
    fixtureRole: "student",
  },
  {
    id: "u_fx_student_e",
    name: "張家維",
    email: "student-e@socrates.tw",
    isAdmin: false,
    fixtureRole: "student",
  },
];

export interface FixtureClassroom {
  id: string;
  name: string;
  code: string;
  activityId: string;
  activityCode: string;
  topicId: string;
  teacherEmail: string;
  members: readonly string[];
}

export const FIXTURE_CLASSROOMS: readonly FixtureClassroom[] = [
  {
    id: "c_fx_philosophy",
    name: "高二哲學選修 A",
    code: "demo-phil",
    activityId: "a_fx_philosophy",
    activityCode: "k7m2xq",
    topicId: "t_fx_trolley",
    teacherEmail: "demo@socrates.tw",
    members: ["chen@socrates.tw", "student-a@socrates.tw", "student-b@socrates.tw"],
  },
  {
    id: "c_fx_ethics",
    name: "倫理學讀書會",
    code: "demo-eths",
    activityId: "a_fx_ethics",
    activityCode: "h3p9tz",
    topicId: "t_fx_surrogate",
    teacherEmail: "demo@socrates.tw",
    members: [],
  },
];

async function ensureUser(
  db: Db,
  account: FixtureAccount,
  hash: string,
  disabled: string | null,
  at: string,
): Promise<string> {
  const inserted = await one<{ id: string }>(
    db,
    `INSERT INTO users (id, name, email, password_hash, is_admin, email_verified_at, disabled_at, created_at)
     VALUES ($id, $name, $email, $hash, $admin, $at, $disabled, $at)
     ON CONFLICT DO UPDATE SET
       name = excluded.name,
       email = excluded.email,
       password_hash = excluded.password_hash,
       is_admin = excluded.is_admin,
       disabled_at = $disabled,
       email_verified_at = excluded.email_verified_at
     RETURNING id`,
    { id: account.id, name: account.name, email: account.email, hash, admin: account.isAdmin ? 1 : 0, disabled, at },
  );
  if (!inserted) throw new Error(`seed: upserting user ${account.email} returned no row`);
  return inserted.id;
}

async function resetClassroom(db: Db, spec: FixtureClassroom, teacherId: string, at: string): Promise<string> {
  const inserted = await one<{ id: string }>(
    db,
    `INSERT INTO classrooms (id, name, teacher_id, join_code, is_default, created_at)
     VALUES ($id, $name, $tid, $code, 1, $at)
     ON CONFLICT DO UPDATE SET
       name = excluded.name,
       teacher_id = excluded.teacher_id,
       join_code = excluded.join_code,
       join_code_enabled = 1,
       is_default = 1
     RETURNING id`,
    { id: spec.id, name: spec.name, tid: teacherId, code: spec.code, at },
  );
  if (!inserted) throw new Error(`seed: upserting classroom ${spec.id} returned no row`);
  return inserted.id;
}

async function resetActivity(db: Db, spec: FixtureClassroom, classroomId: string, at: string): Promise<void> {
  await batch(db, [
    {
      sql: "DELETE FROM activities WHERE classroom_id = $cid AND id IS NOT $aid",
      params: { cid: classroomId, aid: spec.activityId },
    },
    {
      sql: "DELETE FROM activity_participants WHERE activity_id = $aid",
      params: { aid: spec.activityId },
    },
    {
      sql: "DELETE FROM pseudonyms WHERE activity_id = $aid",
      params: { aid: spec.activityId },
    },
    {
      sql: "DELETE FROM activity_invites WHERE activity_id = $aid",
      params: { aid: spec.activityId },
    },
    {
      sql: `INSERT INTO activities (id, classroom_id, topic_id, topic_axes, join_code, created_at)
            VALUES ($aid, $cid, $tid, COALESCE((SELECT axes FROM topics WHERE id = $tid), '[]'), $activityCode, $at)
            ON CONFLICT(id) DO UPDATE SET classroom_id = $cid, topic_id = $tid,
              topic_axes = COALESCE((SELECT axes FROM topics WHERE id = $tid), '[]'),
              join_code = excluded.join_code, finished_at = NULL`,
      params: { aid: spec.activityId, cid: classroomId, tid: spec.topicId, activityCode: spec.activityCode, at },
    },
    {
      sql: `INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at)
            VALUES ($aid, 'pending', 1, $at, $at)
            ON CONFLICT(activity_id) DO UPDATE SET
              run_episode = reports.run_episode + 1,
              status = 'pending',
              started_at = NULL,
              failure_code = NULL,
              progress = 0,
              stage = NULL,
              teacher_report = NULL,
              student_reports = NULL,
              updated_at = $at`,
      params: { aid: spec.activityId, at },
    },
  ]);
}

async function upsertMember(db: Db, classroomId: string, userId: string, name: string, at: string): Promise<void> {
  await run(
    db,
    `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
     VALUES ($cid, $uid, $name, $at, $at)
     ON CONFLICT(classroom_id, user_id) DO UPDATE SET name = $name
     WHERE NOT EXISTS (
       SELECT 1 FROM members AS other
       WHERE other.classroom_id = $cid AND other.name = $name AND other.user_id IS NOT $uid
     )`,
    { cid: classroomId, uid: userId, name, at },
  );
}

export async function seedFixture(db: Db, options: SeedOptions = {}): Promise<void> {
  const at = nowIso();
  const production = options.production === true;
  const sharedHash = await hashPassword(FIXTURE_PASSWORD);
  const userIds = new Map<string, string>();
  for (const account of FIXTURE_ACCOUNTS) {
    const hash =
      account.fixtureRole === "admin" && production
        ? await hashPassword(fixturePasswordOf(account, options))
        : sharedHash;
    const disabled = account.fixtureRole === "admin" && production ? at : null;
    userIds.set(account.email, await ensureUser(db, account, hash, disabled, at));
  }
  for (const spec of FIXTURE_CLASSROOMS) {
    const teacherId = userIds.get(spec.teacherEmail);
    if (!teacherId) continue;
    const classroomId = await resetClassroom(db, spec, teacherId, at);
    for (const email of spec.members) {
      const userId = userIds.get(email);
      const account = FIXTURE_ACCOUNTS.find((entry) => entry.email === email);
      if (!userId || !account) continue;
      await upsertMember(db, classroomId, userId, account.name, at);
    }
    await resetActivity(db, spec, classroomId, at);
  }
}
