import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { all, batch, run } from "@socrates/lib/d1";
import { beforeAll, expect, inject, it } from "vitest";

const migrations = inject("d1Migrations");
const step = migrations.findIndex((migration) => migration.name.endsWith("_chat_turn_mode_events.sql"));
const guard = migrations.findIndex((migration) => migration.name.endsWith("_chat_turn_mode_pairing.sql"));

beforeAll(async () => {
  expect(step).toBeGreaterThan(0);
  expect(guard).toBeGreaterThan(step);
  await applyD1Migrations(env.DB, migrations.slice(0, step));
});

it("upgrades existing mode events, preserving prior rows and the participant cascade (#914)", async () => {
  const params = { at: "2026-12-16T00:00:00.000Z" };
  await batch(env.DB, [
    { sql: "INSERT INTO users (id, name, created_at) VALUES ('u_mode', '老師', $at)", params },
    {
      sql: `INSERT INTO classrooms (id, name, teacher_id, join_code, created_at)
            VALUES ('c_mode', '班級', 'u_mode', 'mode-code', $at)`,
      params,
    },
    {
      sql: `INSERT INTO topics (id, owner_id, title, statement, prompts, created_at)
            VALUES ('t_mode', 'u_mode', '題目', '陳述', '[]', $at)`,
      params,
    },
    {
      sql: `INSERT INTO activities (id, classroom_id, topic_id, created_at)
            VALUES ('a_mode', 'c_mode', 't_mode', $at)`,
      params,
    },
    {
      sql: `INSERT INTO activity_participants (activity_id, id, kind, display_name, joined_at)
            VALUES ('a_mode', 'p_mode', 'guest', '模式測試', $at)`,
      params,
    },
  ]);
  await run(
    env.DB,
    `INSERT INTO chat_turn_events
       (activity_id, participant_id, entry_id, event_version, kind, turn, role, text, emotion, confidence, violation_type, excerpt, occurred_at)
     VALUES
       ('a_mode', 'p_mode', 1, 1, 'message', 1, 'user', '問題', NULL, NULL, NULL, NULL, 1000),
       ('a_mode', 'p_mode', 2, 1, 'emotion', 1, NULL, NULL, 'happy', 0.8, NULL, NULL, 1001),
       ('a_mode', 'p_mode', 3, 1, 'violation', 1, NULL, NULL, NULL, NULL, 'math', '算式', 1002),
       ('a_mode', 'p_mode', 4, 1, 'conclusion_proposed', 1, NULL, NULL, NULL, NULL, NULL, NULL, 1003),
       ('a_mode', 'p_mode', 5, 1, 'concluded', 1, NULL, NULL, NULL, NULL, NULL, NULL, 1004)`,
  );
  const events = () => all(env.DB, "SELECT * FROM chat_turn_events WHERE participant_id = 'p_mode' ORDER BY entry_id");
  const before = await events();
  expect(before).toHaveLength(5);
  expect(before[0]).not.toHaveProperty("mode");

  await applyD1Migrations(env.DB, migrations.slice(step, step + 1));
  expect(await events()).toEqual(before.map((row) => ({ ...row, mode: null })));

  const insert = (entryId: number, kind: string, mode: string | null) =>
    run(
      env.DB,
      `INSERT INTO chat_turn_events (activity_id, participant_id, entry_id, event_version, kind, turn, mode, occurred_at)
       VALUES ('a_mode', 'p_mode', $entryId, 1, $kind, 2, $mode, 1100)`,
      { entryId, kind, mode },
    );
  const modes = ["probing", "challenging", "confirming", "thinking", "summarizing", "lookup"];
  for (const [offset, mode] of modes.entries()) await insert(6 + offset, "mode", mode);
  const declared = await events();
  expect(declared.slice(5).map((row) => row.mode)).toEqual(modes);

  await applyD1Migrations(env.DB, migrations.slice(step + 1, guard + 1));
  expect(await events()).toEqual(declared);
  await expect(insert(6, "mode", "lookup")).rejects.toThrow();
  await expect(insert(12, "mode", null)).rejects.toThrow();
  await expect(insert(12, "mode", "invalid")).rejects.toThrow();
  await expect(insert(12, "message", "probing")).rejects.toThrow();
  await expect(
    run(env.DB, "UPDATE chat_turn_events SET mode = NULL WHERE participant_id = 'p_mode' AND entry_id = 6"),
  ).rejects.toThrow("chat_turn_events.mode_kind_mismatch");
  await expect(
    run(env.DB, "UPDATE chat_turn_events SET kind = 'message' WHERE participant_id = 'p_mode' AND entry_id = 6"),
  ).rejects.toThrow("chat_turn_events.mode_kind_mismatch");
  expect(await events()).toEqual(declared);
  await insert(12, "mode", "lookup");
  expect(await all(env.DB, "PRAGMA foreign_key_check")).toEqual([]);
  await run(env.DB, "DELETE FROM activity_participants WHERE activity_id = 'a_mode' AND id = 'p_mode'");
  expect(await events()).toEqual([]);
});
