import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { all, one, run } from "@socrates/lib/d1";

const migrations = inject("d1Migrations");
const before044 = migrations.filter((migration) => migration.name < "044");
const migration044 = migrations.filter((migration) => migration.name.startsWith("044"));

const AT = "2026-12-01T00:00:00.000Z";

beforeAll(async () => {
  expect(migration044).toHaveLength(1);
  await applyD1Migrations(env.DB, before044);
  await run(
    env.DB,
    `INSERT INTO users (id, name, email, password_hash, lang, created_at)
     VALUES ('u_t41', '林老師', 't41@example.com', 'x', 'zh', $at)`,
    { at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO users (id, name, email, password_hash, lang, created_at)
     VALUES ('u_s41', '王小明', 's41@example.com', 'x', 'zh', $at)`,
    { at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO classrooms (id, name, teacher_id, join_code, current_activity_id, created_at)
     VALUES ('c41', '班', 'u_t41', 'code-41', 'a41_live', $at)`,
    { at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO topics (id, owner_id, title, statement, prompts, created_at)
     VALUES ('t41', NULL, '題目', '陳述', '["問"]', $at)`,
    { at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO activities (id, classroom_id, topic_id, created_at) VALUES ('a41_live', 'c41', 't41', $at)`,
    { at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO activities (id, classroom_id, topic_id, created_at, finished_at) VALUES ('a41_done', 'c41', 't41', $at, $at)`,
    { at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
     VALUES ('c41', 'u_s41', '王小明', $at, $at)`,
    { at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
     VALUES ('c41', 'u_t41', '林老師', $at, $at)`,
    { at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
     VALUES ('a41_live', 'p41_live_student', 'u_s41', 'member', '王小明', $at, $at)`,
    { at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
     VALUES ('a41_live', 'p41_live_teacher', 'u_t41', 'member', '林老師', $at, $at)`,
    { at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
     VALUES ('a41_done', 'p41_done_teacher', 'u_t41', 'member', '林老師', $at, $at)`,
    { at: AT },
  );

  await applyD1Migrations(env.DB, migration044);
});

describe("migration 044: members exclude the classroom teacher (#772)", () => {
  it("deletes legacy teacher membership rows and keeps student rows", async () => {
    const members = await all<{ user_id: string; name: string }>(
      env.DB,
      "SELECT user_id, name FROM members WHERE classroom_id = 'c41'",
    );
    expect(members).toEqual([{ user_id: "u_s41", name: "王小明" }]);
  });

  it("removes the teacher's member-kind participant from live activities but keeps finished history", async () => {
    const participants = await all<{ activity_id: string; id: string }>(
      env.DB,
      "SELECT activity_id, id FROM activity_participants WHERE activity_id IN ('a41_live', 'a41_done') ORDER BY id",
    );
    expect(participants).toEqual([
      { activity_id: "a41_done", id: "p41_done_teacher" },
      { activity_id: "a41_live", id: "p41_live_student" },
    ]);
    expect(await all(env.DB, "PRAGMA foreign_key_check")).toEqual([]);
  });

  it("installs a storage guard that aborts teacher membership writes", async () => {
    await expect(
      run(
        env.DB,
        `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
         VALUES ('c41', 'u_t41', '林老師', $at, $at)`,
        { at: AT },
      ),
    ).rejects.toThrow(/members\.classroom_teacher_not_allowed/);

    await expect(
      run(env.DB, `UPDATE members SET user_id = 'u_t41' WHERE classroom_id = 'c41' AND user_id = 'u_s41'`),
    ).rejects.toThrow(/members\.classroom_teacher_not_allowed/);

    const members = await all<{ user_id: string }>(env.DB, "SELECT user_id FROM members WHERE classroom_id = 'c41'");
    expect(members).toEqual([{ user_id: "u_s41" }]);
  });

  it("counts only students even when a foreign classroom is involved", async () => {
    const counted = await one<{ n: number }>(
      env.DB,
      `SELECT (SELECT COUNT(*) FROM members mm WHERE mm.classroom_id = c.id AND mm.user_id <> c.teacher_id) AS n
       FROM classrooms c WHERE c.id = 'c41'`,
    );
    expect(counted?.n).toBe(1);
  });
});
