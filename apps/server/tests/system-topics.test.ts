import { env } from "cloudflare:workers";
import { applyD1Migrations, reset } from "cloudflare:test";
import { ClassroomSummarySchema, type Topic, TopicSchema } from "@socrates/contract";
import { beforeEach, describe, expect, inject, it } from "vitest";
import { call, cookieOf, createClassroom, field, must, rows, str } from "./helpers";

const migrations = inject("d1Migrations");
const trolleyId = "t_fx_trolley";
const philosophyClassroomId = "c_fx_philosophy";
const catalog = [
  ["t_fx_ai_homework", "作業與考試的 AI 使用", "AI Use in Homework and Exams", "El uso de la IA en tareas y exámenes"],
  ["t_fx_ai_rights", "AI 應該有權利嗎？", "Should AI Have Rights?", "¿Debería la IA tener derechos?"],
  ["t_fx_surrogate", "代理孕母的承諾", "The Surrogate's Promise", "El compromiso de la gestante subrogada"],
  [
    "t_fx_trolley",
    "電車難題：你會拉桿嗎？",
    "The Trolley Problem: Would You Pull the Lever?",
    "El dilema del tranvía: ¿tirarías de la palanca?",
  ],
] as const;
const locales = ["zh-TW", "en", "es"] as const;
const trolleyEntry = must(
  catalog.find((entry) => entry[0] === trolleyId),
  "trolley catalog entry",
);

beforeEach(reset);

function seedDemo() {
  return call("/api/dev/seed", { method: "POST", headers: { "x-seed-token": env.SEED_TOKEN ?? "" } });
}

async function login(email: string) {
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "demo-demo" }),
  });
  expect(login.status).toBe(200);
  return cookieOf(login);
}

async function topics(path: string, cookie: string, language: string) {
  const response = await call(path, { headers: { Cookie: cookie, "Accept-Language": language } });
  expect(response.status).toBe(200);
  return rows(await response.json()).map((row) => TopicSchema.parse(row));
}

function localizedContent(topic: Topic) {
  const { title, statement, prompts, axes, translationStatus } = topic;
  return { title, statement, prompts, axes, translationStatus };
}

it("migrations install the system catalog independently of demo fixtures", async () => {
  await applyD1Migrations(env.DB, migrations);
  const systemTopics = await env.DB.prepare(
    "SELECT id, source_lang, axes_source_lang FROM topics WHERE owner_id IS NULL AND classroom_id IS NULL ORDER BY id",
  ).all();
  expect(systemTopics.results).toEqual(catalog.map(([id]) => ({ id, source_lang: "zh", axes_source_lang: "zh" })));
  expect(await env.DB.prepare("SELECT id FROM users LIMIT 1").first()).toBeNull();
  expect(await env.DB.prepare("SELECT id FROM classrooms LIMIT 1").first()).toBeNull();
  expect(await env.DB.prepare("SELECT topic_id FROM topic_translation_jobs LIMIT 1").first()).toBeNull();
});

it("replaying the catalog migration preserves legacy topics, translations, and activity references", async () => {
  const catalogMigration = must(
    migrations.find(({ name }) => name === "037_seed_system_topics.sql"),
    "system catalog migration",
  );
  await applyD1Migrations(
    env.DB,
    migrations.filter(({ name }) => name < catalogMigration.name),
  );
  const legacyTopic = {
    id: trolleyId,
    title: "舊版電車難題",
    statement: "舊版題目敘述",
    prompts: '["舊版提問"]',
    axes: '[{"name":"舊版價值軸","left":"左","right":"右"}]',
    created_at: "2026-11-16T00:00:00.000Z",
  };
  const englishAxes = '[{"name":"Legacy axis","left":"Left","right":"Right"}]';
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO users (id, name, email, created_at) VALUES ('u_legacy', 'Teacher', 'teacher@example.test', ?)",
    ).bind(legacyTopic.created_at),
    env.DB.prepare(
      "INSERT INTO classrooms (id, name, teacher_id, join_code, created_at) VALUES ('c_legacy', 'Class', 'u_legacy', 'legacy', ?)",
    ).bind(legacyTopic.created_at),
    env.DB.prepare(
      "INSERT INTO topics (id, title, statement, prompts, axes, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(
      legacyTopic.id,
      legacyTopic.title,
      legacyTopic.statement,
      legacyTopic.prompts,
      legacyTopic.axes,
      legacyTopic.created_at,
    ),
    env.DB.prepare(
      "INSERT INTO activities (id, classroom_id, topic_id, created_at) VALUES ('a_legacy', 'c_legacy', ?, ?)",
    ).bind(trolleyId, legacyTopic.created_at),
    env.DB.prepare(
      `INSERT INTO topics (id, owner_id, classroom_id, copied_from, title, statement, prompts, axes, created_at)
       SELECT 't_legacy_copy', 'u_legacy', 'c_legacy', id, title, statement, prompts, axes, created_at
       FROM topics WHERE id = ?`,
    ).bind(trolleyId),
    env.DB.prepare(
      `INSERT INTO topics (id, owner_id, classroom_id, copied_from, title, statement, prompts, axes, created_at)
       SELECT 't_legacy_custom', 'u_legacy', 'c_legacy', id, title, statement, prompts, ?, created_at
       FROM topics WHERE id = ?`,
    ).bind('[{"name":"班級自訂軸","left":"左","right":"右"}]', trolleyId),
    env.DB.prepare("INSERT INTO topic_translations (topic_id, lang, axes) VALUES (?, 'en', ?)").bind(
      trolleyId,
      englishAxes,
    ),
  ]);

  await applyD1Migrations(env.DB, [catalogMigration]);
  await env.DB.batch(catalogMigration.queries.map((query) => env.DB.prepare(query)));

  const migrationResult = await env.DB.prepare(
    "SELECT id, title, statement, prompts, axes, created_at, source_lang, axes_source_lang FROM topics WHERE id = ?",
  )
    .bind(trolleyId)
    .first();
  expect(migrationResult).toEqual({ ...legacyTopic, source_lang: "zh", axes_source_lang: "zh" });
  expect(await env.DB.prepare("SELECT topic_id FROM activities WHERE id = 'a_legacy'").first()).toEqual({
    topic_id: trolleyId,
  });
  const translations = await env.DB.prepare(
    "SELECT lang, title, axes FROM topic_translations WHERE topic_id = ? ORDER BY lang",
  )
    .bind(trolleyId)
    .all();
  expect(translations.results).toEqual([
    { lang: "en", title: trolleyEntry[2], axes: englishAxes },
    { lang: "es", title: trolleyEntry[3], axes: expect.any(String) },
  ]);
  const previousCopy = await env.DB.prepare(
    "SELECT id, copied_from, source_lang, axes_source_lang FROM topics WHERE id = 't_legacy_copy'",
  ).first();
  expect(previousCopy).toEqual({
    id: "t_legacy_copy",
    copied_from: trolleyId,
    source_lang: "zh",
    axes_source_lang: "zh",
  });
  const previousCopyTranslations = await env.DB.prepare(
    "SELECT lang, title, axes FROM topic_translations WHERE topic_id = 't_legacy_copy' ORDER BY lang",
  ).all();
  expect(previousCopyTranslations.results).toEqual(translations.results);
  expect(
    await env.DB.prepare("SELECT topic_id FROM topic_translations WHERE topic_id = 't_legacy_custom'").first(),
  ).toBeNull();
  expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM topics").first()).toEqual({ count: 5 });
  expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM topic_translations").first()).toEqual({ count: 8 });
});

it("replaying the AI homework seed migration repairs gaps without clobbering content", async () => {
  await applyD1Migrations(env.DB, migrations);
  const snapshot = async () => ({
    topic: await env.DB.prepare(
      "SELECT id, title, statement, prompts, axes, source_lang, axes_source_lang FROM topics WHERE id = 't_fx_ai_homework'",
    ).first(),
    translations: (
      await env.DB.prepare("SELECT * FROM topic_translations WHERE topic_id = 't_fx_ai_homework' ORDER BY lang").all()
    ).results,
  });
  const before = await snapshot();
  expect(before.topic).toMatchObject({
    title: "作業與考試的 AI 使用",
    statement: "當今業界已逐漸整合 AI 共同協作。是否應該允許學生運用 AI 工具來完成作業與考試？",
    source_lang: "zh",
    axes_source_lang: "zh",
  });

  await env.DB.prepare(
    "UPDATE topic_translations SET axes = NULL WHERE topic_id = 't_fx_ai_homework' AND lang = 'es'",
  ).run();
  const seedMigration = must(
    migrations.find(({ name }) => name === "042_seed_topic_ai_homework.sql"),
    "AI homework seed migration",
  );
  await env.DB.batch(seedMigration.queries.map((query) => env.DB.prepare(query)));

  expect(await snapshot()).toEqual(before);
});

describe("deployed system topics", () => {
  beforeEach(async () => {
    await applyD1Migrations(env.DB, migrations);
    expect((await seedDemo()).status).toBe(200);
  });

  it("leaves catalog ownership with the migration when demo seed is repeated", async () => {
    const snapshot = async () => ({
      topics: (await env.DB.prepare("SELECT * FROM topics ORDER BY id").all()).results,
      translations: (await env.DB.prepare("SELECT * FROM topic_translations ORDER BY topic_id, lang").all()).results,
      activities: (await env.DB.prepare("SELECT id, topic_id FROM activities ORDER BY id").all()).results,
    });
    const before = await snapshot();
    expect(before.activities).toEqual([
      { id: "a_fx_ethics", topic_id: "t_fx_surrogate" },
      { id: "a_fx_philosophy", topic_id: trolleyId },
    ]);
    expect((await seedDemo()).status).toBe(200);
    expect(await snapshot()).toEqual(before);

    await env.DB.prepare("DELETE FROM topics WHERE id = 't_fx_ai_rights'").run();
    expect((await seedDemo()).status).toBe(200);
    expect(await env.DB.prepare("SELECT id FROM topics WHERE id = 't_fx_ai_rights'").first()).toBeNull();
  });

  it("returns complete localized system topics to a signed-in student", async () => {
    const cookie = await login("student-a@socrates.tw");
    const pools = await Promise.all(locales.map((lang) => topics("/api/topics", cookie, lang)));
    for (const [id, ...titles] of catalog) {
      const versions = pools.map((pool) =>
        must(
          pool.find((topic) => topic.id === id),
          id,
        ),
      );
      expect(versions.map((topic) => topic.title)).toEqual(titles);
      for (const topic of versions) {
        expect(topic).toMatchObject({ classroomId: null, translationStatus: "ready" });
        expect(topic.statement.length).toBeGreaterThan(0);
        expect(topic.prompts).toHaveLength(3);
        expect(topic.axes).toHaveLength(1);
      }
      for (const field of ["statement", "prompts", "axes"] as const) {
        expect(new Set(versions.map((topic) => JSON.stringify(topic[field]))).size).toBe(locales.length);
      }
    }
  });

  it("returns one localized classroom copy across repeated requests", async () => {
    const Cookie = await login("demo@socrates.tw");
    const { classroomId } = await createClassroom(Cookie, "Copy target");
    let copyId: string | undefined;
    for (const language of ["en", "es", "zh-TW"]) {
      const source = must(
        (await topics("/api/topics", Cookie, language)).find((topic) => topic.id === trolleyId),
        trolleyId,
      );
      const copy = await call(`/api/topics/${trolleyId}/copy`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie, "Accept-Language": language },
        body: JSON.stringify({ classroomId }),
      });
      expect(copy.status).toBe(copyId ? 200 : 201);
      const topic = TopicSchema.parse(await copy.json());
      expect(topic.classroomId).toBe(classroomId);
      expect(topic.id).not.toBe(trolleyId);
      copyId ??= topic.id;
      expect(topic.id).toBe(copyId);
      expect(localizedContent(topic)).toEqual(localizedContent(source));
      expect(await topics(`/api/classrooms/${classroomId}/topics`, Cookie, language)).toEqual([topic]);
    }
  });

  it("starts activities directly with the system topic ID and localizes their details", async () => {
    const Cookie = await login("demo@socrates.tw");
    const { classroomId } = await createClassroom(Cookie, "Activity classroom");
    for (const language of locales) {
      const source = must(
        (await topics("/api/topics", Cookie, language)).find((topic) => topic.id === trolleyId),
        trolleyId,
      );
      const start = await call(`/api/classrooms/${classroomId}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie, "Accept-Language": language },
        body: JSON.stringify({ topicId: trolleyId, reportAxes: "teacher" }),
      });
      expect(start.status).toBe(201);
      const activityId = str(await start.json(), "activityId");
      const detail = await call(`/api/activities/${activityId}`, { headers: { Cookie, "Accept-Language": language } });
      expect(detail.status).toBe(200);
      const topic = TopicSchema.parse(field(await detail.json(), "topic"));
      expect(topic.id).toBe(trolleyId);
      expect(localizedContent(topic)).toEqual(localizedContent(source));
    }
  });

  it("localizes the current system topic in the classroom summary", async () => {
    const Cookie = await login("demo@socrates.tw");
    for (const language of locales) {
      const source = must(
        (await topics("/api/topics", Cookie, language)).find((topic) => topic.id === trolleyId),
        trolleyId,
      );
      const response = await call("/api/classrooms", { headers: { Cookie, "Accept-Language": language } });
      expect(response.status).toBe(200);
      const classroom = ClassroomSummarySchema.parse(
        rows(await response.json()).find((row) => str(row, "id") === philosophyClassroomId),
      );
      expect(classroom.currentActivities).toContainEqual(
        expect.objectContaining({
          topicId: trolleyId,
          topicTitle: source.title,
          topicStatement: source.statement,
        }),
      );
    }
  });

  it("localizes system topic titles in classroom activity history", async () => {
    const Cookie = await login("student-a@socrates.tw");
    for (const [index, language] of locales.entries()) {
      const response = await call(`/api/classrooms/${philosophyClassroomId}/activities`, {
        headers: { Cookie, "Accept-Language": language },
      });
      expect(response.status).toBe(200);
      const activity = rows(field(await response.json(), "items")).find((row) => str(row, "id") === "a_fx_philosophy");
      expect(activity).toMatchObject({ topicTitle: trolleyEntry[index + 1] });
    }
  });
});
