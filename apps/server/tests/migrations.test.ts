import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { inject } from "vitest";
import { all, one, run } from "@socrates/lib/d1";

const migrations = inject("d1Migrations");
const legacyMigrations = migrations.filter((migration) => migration.name < "014");

describe("migration 011: facebook identity (#207)", () => {
  it("drops the google-only provider CHECK and keeps rows plus cascade", async () => {
    const base = legacyMigrations.filter((migration) => !/^(003|008|010|011)/.test(migration.name));
    const widen = migrations.filter((migration) => migration.name.startsWith("011"));
    expect(widen).toHaveLength(1);
    await applyD1Migrations(env.DB, base);

    const at = "2026-11-21T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, role, email, password_hash, lang, created_at)
       VALUES ('u_g11', '原google戶', 'student', 'g11@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at)
       VALUES ('google', 'g-11', 'u_g11', 'g11@example.com', $at)`,
      { at },
    );

    await applyD1Migrations(env.DB, widen);

    const survivor = await all<{ provider: string; provider_user_id: string }>(
      env.DB,
      "SELECT provider, provider_user_id FROM user_identities WHERE user_id = 'u_g11'",
    );
    expect(survivor).toEqual([{ provider: "google", provider_user_id: "g-11" }]);

    await run(
      env.DB,
      `INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at)
       VALUES ('facebook', 'fb-1', 'u_g11', NULL, $at)`,
      { at },
    );

    await run(env.DB, "DELETE FROM users WHERE id = 'u_g11'");
    const after = await all<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM user_identities");
    expect(after).toEqual([{ n: 0 }]);
  });
});

describe("migration 010: retire capability (no-mode, #210)", () => {
  it("drops can_manage_classes and the memberacy role column from users", async () => {
    const base = legacyMigrations.filter((migration) => !/^(003|008|010)/.test(migration.name));
    const retire = migrations.filter((migration) => migration.name.startsWith("010"));
    expect(retire).toHaveLength(1);
    await applyD1Migrations(env.DB, base);

    const at = "2026-11-21T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, role, email, password_hash, lang, created_at, can_manage_classes, is_admin)
       VALUES ('u_legacy', '舊老師', 'teacher', 'legacy@example.com', 'x', 'zh', $at, 1, 0)`,
      { at },
    );

    await applyD1Migrations(env.DB, retire);

    const columns = await all<{ name: string }>(env.DB, "PRAGMA table_info(users)");
    const names = columns.map((column) => column.name);
    expect(names).not.toContain("can_manage_classes");
    expect(names).not.toContain("role");

    const survivor = await all<{ name: string; is_admin: number }>(
      env.DB,
      "SELECT name, is_admin FROM users WHERE id = 'u_legacy'",
    );
    expect(survivor).toEqual([{ name: "舊老師", is_admin: 0 }]);
  });
});

describe("migration 008: teacher key models", () => {
  it("splits the per-provider model into (provider, model) members with their own max_concurrency", async () => {
    const legacy = legacyMigrations.filter((migration) => !/^(003|008)/.test(migration.name));
    const split = migrations.filter((migration) => migration.name.startsWith("008"));
    expect(split).toHaveLength(1);
    await applyD1Migrations(env.DB, legacy);

    const at = "2026-11-18T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_t8', '金鑰老師', 't8@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, model, sort_order, updated_at)
       VALUES ('u_t8', 'openrouter', 'enc', 'zzzz', 'z-ai/glm-5.3-flash', 3, $at)`,
      { at },
    );

    await applyD1Migrations(env.DB, split);

    const members = await all<{
      user_id: string;
      provider_id: string;
      model: string;
      max_concurrency: number | null;
      sort_order: number;
    }>(env.DB, "SELECT user_id, provider_id, model, max_concurrency, sort_order FROM teacher_key_models");
    expect(members).toEqual([
      { user_id: "u_t8", provider_id: "openrouter", model: "z-ai/glm-5.3-flash", max_concurrency: null, sort_order: 0 },
    ]);

    const columns = await all<{ name: string }>(env.DB, "PRAGMA table_info(teacher_keys)");
    expect(columns.map((column) => column.name)).not.toContain("model");
    expect(columns.map((column) => column.name)).toContain("max_concurrency");

    const existing = await all<{ max_concurrency: number | null }>(
      env.DB,
      "SELECT max_concurrency FROM teacher_keys WHERE user_id = 'u_t8'",
    );
    expect(existing).toEqual([{ max_concurrency: null }]);

    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at, max_concurrency)
       VALUES ('u_t8', 'deepseek', 'enc', 'aaaa', 1, $at, 6)`,
      { at },
    );
    const fresh = await all<{ max_concurrency: number | null }>(
      env.DB,
      "SELECT max_concurrency FROM teacher_keys WHERE user_id = 'u_t8' AND provider_id = 'deepseek'",
    );
    expect(fresh).toEqual([{ max_concurrency: 6 }]);
  });
});
describe("migration 009: teacher key usage ledger and quota alerts", () => {
  it("adds a nullable monthly quota to teacher_keys and creates usage/alerts tables keyed to the key row", async () => {
    const base = legacyMigrations.filter((migration) => !/^(003|009)/.test(migration.name));
    const usage = migrations.filter((migration) => migration.name.startsWith("009"));
    expect(usage).toHaveLength(1);
    await applyD1Migrations(env.DB, base);

    const at = "2026-11-21T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_ta', '額度老師', 'ta@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
       VALUES ('u_ta', 'openrouter', 'enc', 'zzzz', 0, $at)`,
      { at },
    );

    await applyD1Migrations(env.DB, usage);

    const existing = await all<{ monthly_quota_usd: number | null }>(
      env.DB,
      "SELECT monthly_quota_usd FROM teacher_keys WHERE user_id = 'u_ta'",
    );
    expect(existing).toEqual([{ monthly_quota_usd: null }]);

    await run(
      env.DB,
      `INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed)
       VALUES ('u_ta', 'openrouter', 'z-ai/glm-5.3-flash', 10, 5, 15, 0.003, 0)`,
    );
    const usageRow = await all<{ model: string; cost_usd: number }>(
      env.DB,
      "SELECT model, cost_usd FROM teacher_key_usage",
    );
    expect(usageRow).toEqual([{ model: "z-ai/glm-5.3-flash", cost_usd: 0.003 }]);

    const insertAlert = () =>
      run(
        env.DB,
        `INSERT OR IGNORE INTO teacher_quota_alerts (user_id, provider_id, window, threshold)
         VALUES ('u_ta', 'openrouter', '2026-11', 60)`,
      );
    await insertAlert();
    await insertAlert();
    const alerts = await all<{ window: string; threshold: number }>(
      env.DB,
      "SELECT window, threshold FROM teacher_quota_alerts",
    );
    expect(alerts).toEqual([{ window: "2026-11", threshold: 60 }]);

    await run(env.DB, "DELETE FROM users WHERE id = 'u_ta'");
    const orphaned = await all<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM teacher_key_usage");
    expect(orphaned).toEqual([{ n: 0 }]);
    const orphanedAlerts = await all<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM teacher_quota_alerts");
    expect(orphanedAlerts).toEqual([{ n: 0 }]);
  });
});

describe("migration 003: activity participant backfill", () => {
  it("existing members become member participants and keep their pseudonyms", async () => {
    const legacy = legacyMigrations.filter((migration) => !migration.name.startsWith("003"));
    const backfill = migrations.filter((migration) => migration.name.startsWith("003"));
    expect(backfill).toHaveLength(1);
    await applyD1Migrations(env.DB, legacy);

    const at = "2026-11-15T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_t', '林老師', 't@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_s', '王小明', 's@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO classrooms (id, name, teacher_id, join_code, current_activity_id, created_at)
       VALUES ('c1', '班', 'u_t', 'code-1', 'a2', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO topics (id, owner_id, title, statement, prompts, created_at)
       VALUES ('t1', NULL, '題目', '陳述', '["問"]', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO activities (id, classroom_id, topic_id, created_at) VALUES ('a1', 'c1', 't1', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO activities (id, classroom_id, topic_id, created_at) VALUES ('a2', 'c1', 't1', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
       VALUES ('c1', 'u_s', '王小明', $at, $at)`,
      { at },
    );
    await run(env.DB, `INSERT INTO pseudonyms (activity_id, student_id, pseudonym) VALUES ('a1', 'u_s', '學生1')`);

    await applyD1Migrations(env.DB, backfill);

    const participants = await all<{
      activity_id: string;
      id: string;
      user_id: string;
      kind: string;
      display_name: string;
    }>(env.DB, "SELECT activity_id, id, user_id, kind, display_name FROM activity_participants ORDER BY activity_id");
    expect(participants).toEqual([
      { activity_id: "a1", id: "u_s", user_id: "u_s", kind: "member", display_name: "王小明" },
      { activity_id: "a2", id: "u_s", user_id: "u_s", kind: "member", display_name: "王小明" },
    ]);

    const pseudonyms = await all<{ activity_id: string; participant_id: string; pseudonym: string }>(
      env.DB,
      "SELECT activity_id, participant_id, pseudonym FROM pseudonyms",
    );
    expect(pseudonyms).toEqual([{ activity_id: "a1", participant_id: "u_s", pseudonym: "學生1" }]);
  });

  it("deleting the user keeps the participant (report link) and drops only its user_id", async () => {
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_gone', '離場者', 'gone@example.com', 'x', 'zh', '2026-11-15T00:00:00.000Z')`,
    );
    await run(
      env.DB,
      `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
       VALUES ('a1', 'p_gone', 'u_gone', 'member', '離場者', NULL, '2026-11-15T00:00:00.000Z')`,
    );
    await run(
      env.DB,
      `INSERT INTO pseudonyms (activity_id, participant_id, pseudonym) VALUES ('a1', 'p_gone', '學生2')`,
    );

    await run(env.DB, "DELETE FROM users WHERE id = 'u_gone'");

    const participant = await all<{ id: string; user_id: string | null }>(
      env.DB,
      "SELECT id, user_id FROM activity_participants WHERE id = 'p_gone'",
    );
    expect(participant).toEqual([{ id: "p_gone", user_id: null }]);
    const pseudonym = await all<{ pseudonym: string }>(
      env.DB,
      "SELECT pseudonym FROM pseudonyms WHERE participant_id = 'p_gone'",
    );
    expect(pseudonym).toEqual([{ pseudonym: "學生2" }]);
  });
});

describe("migration 007: user identities", () => {
  it("provider identity is unique and cascades with its user", async () => {
    expect(migrations.some((migration) => migration.name === "007_user_identities.sql")).toBe(true);

    const at = "2026-11-15T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_oid', 'OAuth生', 'oid@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at)
       VALUES ('google', 'sub-1', 'u_oid', 'oid@example.com', $at)`,
      { at },
    );

    await expect(
      run(
        env.DB,
        `INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at)
         VALUES ('google', 'sub-1', 'u_oid', 'again@example.com', $at)`,
        { at },
      ),
    ).rejects.toThrow();
    await expect(
      run(
        env.DB,
        `INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at)
         VALUES ('google', 'sub-2', 'u_missing', 'x@example.com', $at)`,
        { at },
      ),
    ).rejects.toThrow();

    await run(env.DB, "DELETE FROM users WHERE id = 'u_oid'");
    const identities = await all<{ provider: string }>(
      env.DB,
      "SELECT provider FROM user_identities WHERE user_id = 'u_oid'",
    );
    expect(identities).toEqual([]);
  });
});

describe("migration 013: solo threads (#281)", () => {
  it("creates solo_threads table with user foreign key cascade", async () => {
    expect(migrations.some((migration) => migration.name === "013_solo_threads.sql")).toBe(true);

    const at = "2026-11-22T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_solo_m', '單人使用者', 'solo_m@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO solo_threads (id, user_id, title, created_at, updated_at)
       VALUES ('solo_m1', 'u_solo_m', '測試題目', $at, $at)`,
      { at },
    );

    const threads = await all<{ id: string; title: string }>(
      env.DB,
      "SELECT id, title FROM solo_threads WHERE user_id = 'u_solo_m'",
    );
    expect(threads).toEqual([{ id: "solo_m1", title: "測試題目" }]);

    await run(env.DB, "DELETE FROM users WHERE id = 'u_solo_m'");
    const after = await all<{ id: string }>(env.DB, "SELECT id FROM solo_threads WHERE user_id = 'u_solo_m'");
    expect(after).toEqual([]);
  });
});

describe("migration 014: classroom community (#324)", () => {
  it("preserves existing activity participants when upgrading the schema", async () => {
    const community = migrations.filter((migration) => migration.name.startsWith("014"));
    expect(community).toHaveLength(1);
    await applyD1Migrations(env.DB, community);
    const participants = await all<{ id: string; user_id: string | null }>(
      env.DB,
      "SELECT id, user_id FROM activity_participants WHERE activity_id = 'a1' ORDER BY id",
    );
    expect(participants).toEqual([
      { id: "p_gone", user_id: null },
      { id: "u_s", user_id: "u_s" },
    ]);
    expect(await all(env.DB, "PRAGMA foreign_key_check")).toEqual([]);
  });
});

describe("migration 015: topic axes (#159)", () => {
  it("adds topics.axes defaulting to [] and backfills system topics plus copied_from copies", async () => {
    const at = "2026-11-22T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO topics (id, owner_id, classroom_id, copied_from, title, statement, prompts, created_at)
       VALUES ('t_sys_trolley', NULL, NULL, NULL, '電車難題：你會拉桿嗎？', '陳述', '["問"]', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO topics (id, owner_id, classroom_id, copied_from, title, statement, prompts, created_at)
       VALUES ('t_copy_trolley', 'u_t', 'c1', 't_sys_trolley', '電車難題：你會拉桿嗎？', '陳述', '["問"]', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO topics (id, owner_id, classroom_id, copied_from, title, statement, prompts, created_at)
       VALUES ('t_custom_copy', 'u_t', 'c1', 't1', '題目', '陳述', '["問"]', $at)`,
      { at },
    );

    const axes = migrations.filter((migration) => migration.name.startsWith("015"));
    expect(axes).toHaveLength(1);
    await applyD1Migrations(env.DB, axes);

    const columns = await all<{ name: string }>(env.DB, "PRAGMA table_info(topics)");
    expect(columns.map((column) => column.name)).toContain("axes");

    const rows = await all<{ id: string; axes: string }>(
      env.DB,
      "SELECT id, axes FROM topics WHERE id IN ('t_sys_trolley', 't_copy_trolley', 't1', 't_custom_copy') ORDER BY id",
    );
    const expectedTrolley = JSON.stringify([
      { name: "拉桿的理由", left: "看結果：救多數", right: "看手段：不能親手害人" },
    ]);
    expect(rows).toEqual([
      { id: "t1", axes: "[]" },
      { id: "t_copy_trolley", axes: expectedTrolley },
      { id: "t_custom_copy", axes: "[]" },
      { id: "t_sys_trolley", axes: expectedTrolley },
    ]);
  });
});

describe("migration 016: settings and activity report_axes (#159)", () => {
  it("creates settings table and adds nullable activities.report_axes leaving existing rows NULL", async () => {
    const settingsMigration = migrations.filter((migration) => migration.name.startsWith("016"));
    expect(settingsMigration).toHaveLength(1);
    await applyD1Migrations(env.DB, settingsMigration);

    const columns = await all<{ name: string }>(env.DB, "PRAGMA table_info(activities)");
    expect(columns.map((column) => column.name)).toContain("report_axes");

    const existingActivities = await all<{ id: string; report_axes: string | null }>(
      env.DB,
      "SELECT id, report_axes FROM activities WHERE id IN ('a1', 'a2') ORDER BY id",
    );
    expect(existingActivities).toEqual([
      { id: "a1", report_axes: null },
      { id: "a2", report_axes: null },
    ]);

    await run(
      env.DB,
      "INSERT INTO settings (key, value, updated_at) VALUES ('report_axes', 'ai', '2026-11-22T00:00:00.000Z')",
    );
    const saved = await all<{ key: string; value: string }>(
      env.DB,
      "SELECT key, value FROM settings WHERE key = 'report_axes'",
    );
    expect(saved).toEqual([{ key: "report_axes", value: "ai" }]);
  });
});

describe("migration 018: engagement visibility (#267)", () => {
  it("adds both engagement visibility flags to activities, off for existing rows", async () => {
    const visibilityMigration = migrations.filter((migration) => migration.name.startsWith("018"));
    expect(visibilityMigration).toHaveLength(1);
    await applyD1Migrations(env.DB, visibilityMigration);

    const existingActivities = await all<{ id: string; engagement_to_class: number; engagement_to_student: number }>(
      env.DB,
      "SELECT id, engagement_to_class, engagement_to_student FROM activities WHERE id IN ('a1', 'a2') ORDER BY id",
    );
    expect(existingActivities).toEqual([
      { id: "a1", engagement_to_class: 0, engagement_to_student: 0 },
      { id: "a2", engagement_to_class: 0, engagement_to_student: 0 },
    ]);
  });
});

describe("migration 020: topic lifecycle (#383)", () => {
  it("merges duplicate topics, repoints activities and copies, then rejects new duplicates", async () => {
    const at = "2026-11-01T00:00:00.000Z";
    const later = "2026-11-02T00:00:00.000Z";
    const canonicalAxes = JSON.stringify([{ name: "軸", left: "左", right: "右" }]);
    const scrambledAxes = JSON.stringify([{ right: "右", left: "左", name: "軸" }]);

    const insertTopic = (
      id: string,
      ownerId: string | null,
      classroomId: string | null,
      copiedFrom: string | null,
      title: string,
      axes: string,
      createdAt: string,
    ) =>
      run(
        env.DB,
        `INSERT INTO topics (id, owner_id, classroom_id, copied_from, title, statement, prompts, axes, created_at)
         VALUES ($id, $owner, $cid, $from, $title, '同一題', '["問"]', $axes, $at)`,
        { id, owner: ownerId, cid: classroomId, from: copiedFrom, title, axes, at: createdAt },
      );

    await insertTopic("t19_keep", "u_t", "c1", null, "重複題", scrambledAxes, at);
    await insertTopic("t19_dup", "u_t", "c1", null, "重複題", canonicalAxes, later);
    await insertTopic("t19_other_axes", "u_t", "c1", null, "重複題", "[]", later);
    await insertTopic("t19_copy", "u_t", "c1", "t19_dup", "複本題", "[]", later);
    await insertTopic("t19_personal_keep", "u_t", null, null, "個人重複", "[]", at);
    await insertTopic("t19_personal_dup", "u_t", null, null, "個人重複", "[]", later);
    await run(
      env.DB,
      "INSERT INTO activities (id, classroom_id, topic_id, created_at) VALUES ('a19', 'c1', 't19_dup', $at)",
      { at },
    );

    const lifecycle = migrations.filter((migration) => migration.name.startsWith("020"));
    expect(lifecycle).toHaveLength(1);
    await applyD1Migrations(env.DB, lifecycle);

    const columns = await all<{ name: string }>(env.DB, "PRAGMA table_info(topics)");
    expect(columns.map((column) => column.name)).toContain("deleted_at");

    const survivors = await all<{ id: string; axes: string; copied_from: string | null; deleted_at: string | null }>(
      env.DB,
      "SELECT id, axes, copied_from, deleted_at FROM topics WHERE id LIKE 't19_%' ORDER BY id",
    );
    expect(survivors).toEqual([
      { id: "t19_copy", axes: "[]", copied_from: "t19_keep", deleted_at: null },
      { id: "t19_keep", axes: canonicalAxes, copied_from: null, deleted_at: null },
      { id: "t19_other_axes", axes: "[]", copied_from: null, deleted_at: null },
      { id: "t19_personal_keep", axes: "[]", copied_from: null, deleted_at: null },
    ]);

    expect(await all(env.DB, "SELECT topic_id FROM activities WHERE id = 'a19'")).toEqual([{ topic_id: "t19_keep" }]);
    expect(await all(env.DB, "PRAGMA foreign_key_check")).toEqual([]);

    await expect(insertTopic("t19_dup_again", "u_t", "c1", null, "重複題", canonicalAxes, later)).rejects.toThrow();

    await run(env.DB, "UPDATE topics SET deleted_at = $at WHERE id = 't19_keep'", { at: later });
    await insertTopic("t19_after_delete", "u_t", "c1", null, "重複題", canonicalAxes, later);
    const live = await all<{ id: string }>(
      env.DB,
      "SELECT id FROM topics WHERE title = '重複題' AND axes = $axes AND deleted_at IS NULL ORDER BY id",
      { axes: canonicalAxes },
    );
    expect(live).toEqual([{ id: "t19_after_delete" }]);
  });
});

describe("migration 033: conclusion events in chat_turn_events (#666)", () => {
  it("widens the kind CHECK, keeps rows and columns, and still cascades from participants", async () => {
    const before = migrations.filter((migration) => migration.name < "033");
    const widen = migrations.filter((migration) => migration.name.startsWith("033"));
    expect(widen).toHaveLength(1);
    await applyD1Migrations(env.DB, before);

    const at = "2026-12-05T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
       VALUES ('a1', 'p_033', NULL, 'guest', '結束事件', NULL, $at)`,
      { at },
    );
    const insertEvent = (entryId: number, kind: string, role: string | null = null) =>
      run(
        env.DB,
        `INSERT INTO chat_turn_events (activity_id, participant_id, entry_id, event_version, kind, turn, role, text, occurred_at)
         VALUES ('a1', 'p_033', $entryId, 1, $kind, 1, $role, $text, 1764892800000)`,
        { entryId, kind, role, text: role === null ? null : "內容" },
      );
    await insertEvent(1, "message", "user");
    await insertEvent(2, "message", "assistant");
    await run(
      env.DB,
      `INSERT INTO chat_turn_events (activity_id, participant_id, entry_id, event_version, kind, turn, emotion, confidence, occurred_at)
       VALUES ('a1', 'p_033', 3, 1, 'emotion', 1, 'confused', 0.75, 1764892800000)`,
    );
    await run(
      env.DB,
      `INSERT INTO chat_turn_events (activity_id, participant_id, entry_id, event_version, kind, turn, violation_type, excerpt, occurred_at)
       VALUES ('a1', 'p_033', 4, 1, 'violation', 1, 'math', '算一下', 1764892800000)`,
    );
    await expect(insertEvent(5, "conclusion_proposed")).rejects.toThrow();

    const columnsBefore = await all<{ name: string }>(env.DB, "PRAGMA table_info(chat_turn_events)");
    const rowsBefore = await all(env.DB, "SELECT * FROM chat_turn_events ORDER BY entry_id");
    expect(rowsBefore).toHaveLength(4);

    await applyD1Migrations(env.DB, widen);

    const columnsAfter = await all<{ name: string }>(env.DB, "PRAGMA table_info(chat_turn_events)");
    expect(columnsAfter.map((column) => column.name)).toEqual(columnsBefore.map((column) => column.name));
    expect(await all(env.DB, "SELECT * FROM chat_turn_events ORDER BY entry_id")).toEqual(rowsBefore);

    await insertEvent(5, "conclusion_proposed");
    await insertEvent(6, "concluded");
    await expect(insertEvent(7, "ended")).rejects.toThrow();
    await expect(insertEvent(6, "concluded")).rejects.toThrow();
    await expect(
      run(
        env.DB,
        `INSERT INTO chat_turn_events (activity_id, participant_id, entry_id, event_version, kind, turn, occurred_at)
         VALUES ('a1', 'p_missing', 1, 1, 'concluded', 1, 1764892800000)`,
      ),
    ).rejects.toThrow();
    expect(await all(env.DB, "PRAGMA foreign_key_check")).toEqual([]);

    await run(env.DB, "DELETE FROM activity_participants WHERE activity_id = 'a1' AND id = 'p_033'");
    expect(await all(env.DB, "SELECT entry_id FROM chat_turn_events WHERE participant_id = 'p_033'")).toEqual([]);
  });
});

describe("migration 050: activity topic axes snapshot (#932)", () => {
  it("adds topic_axes defaulting to [] and backfills each existing activity from its topic", async () => {
    const before = migrations.filter((migration) => migration.name < "050");
    const backfill = migrations.filter((migration) => migration.name.startsWith("050"));
    expect(backfill).toHaveLength(1);
    await applyD1Migrations(env.DB, before);

    const at = "2026-11-24T00:00:00.000Z";
    const axes = JSON.stringify([{ name: "自由 ↔ 安全", left: "自由", right: "安全" }]);
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_t47', '軸老師', 't47@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO classrooms (id, name, teacher_id, join_code, created_at)
       VALUES ('c47', '軸班', 'u_t47', 'code-47', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO topics (id, owner_id, classroom_id, title, statement, prompts, axes, created_at)
       VALUES ('t47_axes', 'u_t47', 'c47', '有軸題', '陳述', '[]', $axes, $at)`,
      { at, axes },
    );
    await run(
      env.DB,
      `INSERT INTO topics (id, owner_id, classroom_id, title, statement, prompts, axes, created_at)
       VALUES ('t47_empty', 'u_t47', 'c47', '無軸題', '陳述', '[]', '[]', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO activities (id, classroom_id, topic_id, created_at)
       VALUES ('a47_axes', 'c47', 't47_axes', $at), ('a47_empty', 'c47', 't47_empty', $at)`,
      { at },
    );

    await applyD1Migrations(env.DB, backfill);

    const columns = await all<{ name: string; notnull: number; dflt_value: string | null }>(
      env.DB,
      "SELECT name, \"notnull\", dflt_value FROM pragma_table_info('activities') WHERE name = 'topic_axes'",
    );
    expect(columns).toEqual([{ name: "topic_axes", notnull: 1, dflt_value: "'[]'" }]);

    const rows = await all<{ id: string; topic_axes: string }>(
      env.DB,
      "SELECT id, topic_axes FROM activities WHERE id IN ('a47_axes', 'a47_empty') ORDER BY id",
    );
    expect(rows).toEqual([
      { id: "a47_axes", topic_axes: axes },
      { id: "a47_empty", topic_axes: "[]" },
    ]);

    await run(
      env.DB,
      `INSERT INTO activities (id, classroom_id, topic_id, created_at)
       VALUES ('a47_new', 'c47', 't47_axes', $at)`,
      { at },
    );
    expect(await all<{ topic_axes: string }>(env.DB, "SELECT topic_axes FROM activities WHERE id = 'a47_new'")).toEqual(
      [{ topic_axes: "[]" }],
    );

    await run(env.DB, "UPDATE topics SET axes = $axes WHERE id = 't47_axes'", {
      axes: JSON.stringify([{ name: "後來改的軸", left: "左", right: "右" }]),
    });
    expect(
      await all<{ topic_axes: string }>(env.DB, "SELECT topic_axes FROM activities WHERE id = 'a47_axes'"),
    ).toEqual([{ topic_axes: axes }]);
  });
});

describe("migration 056: violation taxonomy (#431, #1029)", () => {
  it("widens the violation_type CHECK for the seven categories and keeps legacy rows readable", async () => {
    const before = migrations.filter((migration) => migration.name < "056");
    const widen = migrations.filter((migration) => migration.name.startsWith("056"));
    expect(widen).toHaveLength(1);
    await applyD1Migrations(env.DB, before);

    const at = "2026-12-10T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
       VALUES ('a1', 'p_056', NULL, 'guest', '分類測試', NULL, $at)`,
      { at },
    );
    const insertViolation = (entryId: number, violation_type: string) =>
      run(
        env.DB,
        `INSERT INTO chat_turn_events
         (activity_id, participant_id, entry_id, event_version, kind, turn, violation_type, excerpt, occurred_at)
         VALUES ('a1', 'p_056', $entryId, 1, 'violation', 1, $violation_type, '內容', 1764892800000)`,
        { entryId, violation_type },
      );
    await insertViolation(1, "math");
    await expect(insertViolation(2, "off_topic")).rejects.toThrow();
    await expect(insertViolation(3, "profanity")).rejects.toThrow();

    const rowsBefore = await all(env.DB, "SELECT entry_id, violation_type FROM chat_turn_events ORDER BY entry_id");
    await applyD1Migrations(env.DB, widen);
    expect(await all(env.DB, "SELECT entry_id, violation_type FROM chat_turn_events ORDER BY entry_id")).toEqual(
      rowsBefore,
    );

    for (const [index, type] of [
      "on_topic",
      "off_topic",
      "injection",
      "profanity",
      "harassment_hate",
      "unsafe_content",
      "self_harm",
      "coding",
      "other",
    ].entries()) {
      await insertViolation(index + 2, type);
    }
    await expect(insertViolation(99, "bogus")).rejects.toThrow();
    expect(await all(env.DB, "PRAGMA foreign_key_check")).toEqual([]);

    await run(env.DB, "DELETE FROM activity_participants WHERE activity_id = 'a1' AND id = 'p_056'");
    expect(await all(env.DB, "SELECT entry_id FROM chat_turn_events WHERE participant_id = 'p_056'")).toEqual([]);
  });
});

describe("migration 038: usage ledger cache/reasoning columns and nullable cost (#474)", () => {
  it("rebuilds both usage tables: legacy rows survive, cache columns land, cost becomes nullable", async () => {
    const widen = migrations.filter((migration) => migration.name.startsWith("038"));
    expect(widen).toHaveLength(1);
    const base = migrations.filter((migration) => !migration.name.startsWith("038"));
    await applyD1Migrations(env.DB, base);

    const at = "2026-11-21T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_t38', 'ledger老師', 't38@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
       VALUES ('u_t38', 'openrouter', 'enc', 'zzzz', 0, $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO admin_keys (id, provider_id, key_enc, last4, updated_at)
       VALUES ('ak_38', 'openrouter', 'enc', 'zzzz', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed)
       VALUES ('u_t38', 'openrouter', 'z-ai/glm-5.3-flash', 10, 5, 15, 0.003, 0)`,
    );
    await run(
      env.DB,
      `INSERT INTO admin_key_usage (admin_key_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed)
       VALUES ('ak_38', 'openrouter', 'z-ai/glm-5.3-flash', 20, 8, 28, 0.011, 0)`,
    );

    await applyD1Migrations(env.DB, widen);

    const legacyTeacher = await all<{
      input_tokens: number;
      cost_usd: number;
      cache_read: number | null;
      cache_write: number | null;
      reasoning: number | null;
    }>(env.DB, "SELECT input_tokens, cost_usd, cache_read, cache_write, reasoning FROM teacher_key_usage");
    expect(legacyTeacher).toEqual([
      { input_tokens: 10, cost_usd: 0.003, cache_read: null, cache_write: null, reasoning: null },
    ]);
    const legacyAdmin = await all<{
      cost_usd: number;
      cache_read: number | null;
      cache_write: number | null;
      reasoning: number | null;
    }>(env.DB, "SELECT cost_usd, cache_read, cache_write, reasoning FROM admin_key_usage");
    expect(legacyAdmin).toEqual([{ cost_usd: 0.011, cache_read: null, cache_write: null, reasoning: null }]);

    await run(
      env.DB,
      `INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, cache_read, cache_write, reasoning)
       VALUES ('u_t38', 'openrouter', 'z-ai/glm-5.3-flash', 100, 50, 1500, 0.02, 1, 900, 400, 30)`,
    );
    await run(
      env.DB,
      `INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed)
       VALUES ('u_t38', 'workers-ai', '@cf/zai-org/glm-5.3', 7, 3, 10, NULL, 0)`,
    );
    const unpriced = await all<{ cost_usd: number | null }>(
      env.DB,
      "SELECT cost_usd FROM teacher_key_usage WHERE provider_id = 'workers-ai'",
    );
    expect(unpriced).toEqual([{ cost_usd: null }]);
    const pricedSpend = await one<{ spend: number }>(
      env.DB,
      "SELECT COALESCE(SUM(cost_usd), 0) AS spend FROM teacher_key_usage",
    );
    expect(pricedSpend?.spend).toBeCloseTo(0.023, 6);

    await run(
      env.DB,
      `INSERT INTO admin_key_usage (admin_key_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, cache_read, cache_write, reasoning)
       VALUES ('ak_38', 'openrouter', 'z-ai/glm-5.3-flash', 100, 50, 1500, 0.02, 1, 900, 400, 30)`,
    );

    const teacherIndexes = await all<{ name: string }>(
      env.DB,
      "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'teacher_key_usage' AND name NOT LIKE 'sqlite_%'",
    );
    expect(
      teacherIndexes
        .map((row) => row.name)
        .sort((a, b) => a.localeCompare(b))
        .join("\n"),
    ).toEqual(
      ["idx_teacher_key_usage_created", "idx_teacher_key_usage_key_time", "idx_teacher_key_usage_user_time"].join("\n"),
    );
    const adminIndexes = await all<{ name: string }>(
      env.DB,
      "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'admin_key_usage' AND name NOT LIKE 'sqlite_%'",
    );
    expect(
      adminIndexes
        .map((row) => row.name)
        .sort((a, b) => a.localeCompare(b))
        .join("\n"),
    ).toEqual(["idx_admin_key_usage_created", "idx_admin_key_usage_time"].join("\n"));

    expect(await all(env.DB, "PRAGMA foreign_key_check")).toEqual([]);
    await run(env.DB, "DELETE FROM users WHERE id = 'u_t38'");
    expect(await all(env.DB, "SELECT * FROM teacher_key_usage WHERE user_id = 'u_t38'")).toEqual([]);
    await run(env.DB, "DELETE FROM admin_keys WHERE id = 'ak_38'");
    expect(await all(env.DB, "SELECT * FROM admin_key_usage WHERE admin_key_id = 'ak_38'")).toEqual([]);
  });
});

describe("migration 040: chat projector version (#704)", () => {
  it("adds projector_version defaulting existing checkpoints to the previous projector", async () => {
    await applyD1Migrations(env.DB, migrations);
    const columns = await all<{ name: string; notnull: number; dflt_value: string | null }>(
      env.DB,
      "SELECT name, \"notnull\", dflt_value FROM pragma_table_info('chat_projection_checkpoints') WHERE name = 'projector_version'",
    );
    expect(columns).toEqual([{ name: "projector_version", notnull: 1, dflt_value: "1" }]);
  });
});

describe("migration 054: classroom and activity join codes (#569)", () => {
  it("adds join_code_enabled defaulting to enabled and constrained to 0 or 1", async () => {
    await applyD1Migrations(env.DB, migrations);
    const columns = await all<{ name: string; notnull: number; dflt_value: string | null }>(
      env.DB,
      "SELECT name, \"notnull\", dflt_value FROM pragma_table_info('classrooms') WHERE name = 'join_code_enabled'",
    );
    expect(columns).toEqual([{ name: "join_code_enabled", notnull: 1, dflt_value: "1" }]);
    const activityColumns = await all<{ name: string; notnull: number; dflt_value: string | null }>(
      env.DB,
      "SELECT name, \"notnull\", dflt_value FROM pragma_table_info('activities') WHERE name = 'join_code'",
    );
    expect(activityColumns).toEqual([{ name: "join_code", notnull: 0, dflt_value: null }]);
    const indexes = await all<{ name: string; partial: number }>(
      env.DB,
      "SELECT name, \"partial\" FROM pragma_index_list('activities') WHERE name = 'activities_join_code'",
    );
    expect(indexes).toEqual([{ name: "activities_join_code", partial: 1 }]);

    const at = "2026-12-01T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_t53', '班碼老師', 't53@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO classrooms (id, name, teacher_id, join_code, created_at)
       VALUES ('c53', '班碼班', 'u_t53', 'code53', $at)`,
      { at },
    );
    expect(
      await all<{ join_code_enabled: number }>(env.DB, "SELECT join_code_enabled FROM classrooms WHERE id = 'c53'"),
    ).toEqual([{ join_code_enabled: 1 }]);
    await run(env.DB, "UPDATE classrooms SET join_code_enabled = 0 WHERE id = 'c53'");
    expect(
      await all<{ join_code_enabled: number }>(env.DB, "SELECT join_code_enabled FROM classrooms WHERE id = 'c53'"),
    ).toEqual([{ join_code_enabled: 0 }]);
    await expect(run(env.DB, "UPDATE classrooms SET join_code_enabled = 2 WHERE id = 'c53'")).rejects.toThrow();

    await run(
      env.DB,
      `INSERT INTO topics (id, owner_id, title, statement, prompts, axes, created_at)
       VALUES ('t54', 'u_t53', '活動題', '陳述', '[]', '[]', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO activities (id, classroom_id, topic_id, created_at, join_code)
       VALUES ('a54a', 'c53', 't54', $at, 'abc234')`,
      { at },
    );
    await expect(
      run(
        env.DB,
        `INSERT INTO activities (id, classroom_id, topic_id, created_at, join_code)
         VALUES ('a54b', 'c53', 't54', $at, 'abc234')`,
        { at },
      ),
    ).rejects.toThrow();
    await run(
      env.DB,
      `INSERT INTO activities (id, classroom_id, topic_id, created_at, join_code)
       VALUES ('a54c', 'c53', 't54', $at, NULL)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO activities (id, classroom_id, topic_id, created_at, join_code)
       VALUES ('a54d', 'c53', 't54', $at, NULL)`,
      { at },
    );
    expect(
      await all<{ id: string; join_code: string | null }>(
        env.DB,
        "SELECT id, join_code FROM activities WHERE classroom_id = 'c53' ORDER BY id",
      ),
    ).toEqual([
      { id: "a54a", join_code: "abc234" },
      { id: "a54c", join_code: null },
      { id: "a54d", join_code: null },
    ]);
  });
});

describe("migration 055: activity idle timeout (#982)", () => {
  it("adds idle_timeout_minutes defaulting to 5 with a 1..120 CHECK", async () => {
    const before = migrations.filter((migration) => migration.name < "055");
    const add = migrations.filter((migration) => migration.name.startsWith("055"));
    expect(add).toHaveLength(1);
    await applyD1Migrations(env.DB, before);

    const at = "2026-11-25T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_t55', '閒置老師', 't55@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO classrooms (id, name, teacher_id, join_code, created_at)
       VALUES ('c55', '閒置班', 'u_t55', 'code-55', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO topics (id, owner_id, classroom_id, title, statement, prompts, axes, created_at)
       VALUES ('t55', 'u_t55', 'c55', '閒置題', '陳述', '[]', '[]', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO activities (id, classroom_id, topic_id, created_at)
       VALUES ('a55_old', 'c55', 't55', $at)`,
      { at },
    );

    await applyD1Migrations(env.DB, add);

    const columns = await all<{ name: string; notnull: number; dflt_value: string | null }>(
      env.DB,
      "SELECT name, \"notnull\", dflt_value FROM pragma_table_info('activities') WHERE name = 'idle_timeout_minutes'",
    );
    expect(columns).toEqual([{ name: "idle_timeout_minutes", notnull: 1, dflt_value: "5" }]);
    expect(
      await all<{ idle_timeout_minutes: number }>(
        env.DB,
        "SELECT idle_timeout_minutes FROM activities WHERE id = 'a55_old'",
      ),
    ).toEqual([{ idle_timeout_minutes: 5 }]);

    await run(
      env.DB,
      `INSERT INTO activities (id, classroom_id, topic_id, idle_timeout_minutes, created_at)
       VALUES ('a55_min', 'c55', 't55', 1, $at), ('a55_max', 'c55', 't55', 120, $at)`,
      { at },
    );
    expect(
      await all<{ id: string; idle_timeout_minutes: number }>(
        env.DB,
        "SELECT id, idle_timeout_minutes FROM activities WHERE id IN ('a55_min', 'a55_max') ORDER BY id",
      ),
    ).toEqual([
      { id: "a55_max", idle_timeout_minutes: 120 },
      { id: "a55_min", idle_timeout_minutes: 1 },
    ]);

    await expect(run(env.DB, "UPDATE activities SET idle_timeout_minutes = 0 WHERE id = 'a55_old'")).rejects.toThrow();
    await expect(
      run(env.DB, "UPDATE activities SET idle_timeout_minutes = 121 WHERE id = 'a55_old'"),
    ).rejects.toThrow();
    await expect(
      run(
        env.DB,
        `INSERT INTO activities (id, classroom_id, topic_id, idle_timeout_minutes, created_at)
         VALUES ('a55_bad', 'c55', 't55', 121, $at)`,
        { at },
      ),
    ).rejects.toThrow();
  });
});

describe("migration 057: anonymous accounts (#979)", () => {
  it("adds is_anonymous default 0, nullable anonymous_expires_at, and keeps email/password nullable", async () => {
    const before = migrations.filter((migration) => migration.name < "057");
    const anonymous = migrations.filter((migration) => migration.name.startsWith("057"));
    expect(anonymous).toHaveLength(1);
    await applyD1Migrations(env.DB, before);

    const at = "2026-12-01T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_pre057', '既有帳號', 'pre057@example.com', 'x', 'zh', $at)`,
      { at },
    );

    await applyD1Migrations(env.DB, anonymous);

    const columns = await all<{ name: string; notnull: number; dflt_value: string | null }>(
      env.DB,
      "SELECT name, \"notnull\", dflt_value FROM pragma_table_info('users') WHERE name IN ('is_anonymous', 'anonymous_expires_at') ORDER BY cid",
    );
    expect(columns).toEqual([
      { name: "is_anonymous", notnull: 1, dflt_value: "0" },
      { name: "anonymous_expires_at", notnull: 0, dflt_value: null },
    ]);
    const nullable = await all<{ name: string; notnull: number }>(
      env.DB,
      "SELECT name, \"notnull\" FROM pragma_table_info('users') WHERE name IN ('email', 'password_hash') ORDER BY cid",
    );
    expect(nullable).toEqual([
      { name: "email", notnull: 0 },
      { name: "password_hash", notnull: 0 },
    ]);

    const legacy = await all<{ is_anonymous: number; anonymous_expires_at: number | null }>(
      env.DB,
      "SELECT is_anonymous, anonymous_expires_at FROM users WHERE id = 'u_pre057'",
    );
    expect(legacy).toEqual([{ is_anonymous: 0, anonymous_expires_at: null }]);

    await run(
      env.DB,
      `INSERT INTO users (id, name, lang, created_at, is_anonymous, anonymous_expires_at)
       VALUES ('u_anon057', '訪客', 'zh', $at, 1, 1800000000000)`,
      { at },
    );
    const index = await one<{ name: string }>(
      env.DB,
      "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'users_anonymous_expires'",
    );
    expect(index).toEqual({ name: "users_anonymous_expires" });
  });
});

describe("migration 059: report stage (#1031)", () => {
  it("adds nullable stage preserving existing report rows", async () => {
    const before = migrations.filter((migration) => migration.name < "059");
    const add = migrations.filter((migration) => migration.name.startsWith("059"));
    expect(add).toHaveLength(1);
    await applyD1Migrations(env.DB, before);

    const at = "2026-12-01T00:00:00.000Z";
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, password_hash, lang, created_at)
       VALUES ('u_t59', '階段老師', 't59@example.com', 'x', 'zh', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO classrooms (id, name, teacher_id, join_code, created_at)
       VALUES ('c59', '階段班', 'u_t59', 'code-59', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO topics (id, owner_id, classroom_id, title, statement, prompts, axes, created_at)
       VALUES ('t59', 'u_t59', 'c59', '階段題', '陳述', '[]', '[]', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO activities (id, classroom_id, topic_id, created_at)
       VALUES ('a59', 'c59', 't59', $at)`,
      { at },
    );
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at)
       VALUES ('a59', 'pending', 1, $at, $at)`,
      { at },
    );

    await applyD1Migrations(env.DB, add);

    const columns = await all<{ name: string; notnull: number; dflt_value: string | null }>(
      env.DB,
      "SELECT name, \"notnull\", dflt_value FROM pragma_table_info('reports') WHERE name = 'stage'",
    );
    expect(columns).toEqual([{ name: "stage", notnull: 0, dflt_value: null }]);
    expect(await all<{ stage: string | null }>(env.DB, "SELECT stage FROM reports WHERE activity_id = 'a59'")).toEqual([
      { stage: null },
    ]);

    await run(env.DB, "UPDATE reports SET status = 'generating', stage = 'analyzing' WHERE activity_id = 'a59'");
    expect(await all<{ stage: string | null }>(env.DB, "SELECT stage FROM reports WHERE activity_id = 'a59'")).toEqual([
      { stage: "analyzing" },
    ]);
  });
});
