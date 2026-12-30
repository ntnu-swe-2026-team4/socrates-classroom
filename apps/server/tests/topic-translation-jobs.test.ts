import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { fauxAssistantMessage, fauxText } from "@earendil-works/pi-ai";
import { processTopicTranslationJobs } from "@socrates/classroom/services/topic-translation-jobs";
import { TopicCreateInputSchema } from "@socrates/contract";
import { sharedEndpoint } from "@socrates/gateway/endpoint";
import { all, one, run } from "@socrates/lib/d1";
import { afterEach, beforeAll, expect, inject, it, vi } from "vitest";
import { FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import {
  call,
  cookieOf,
  createClassroom,
  must,
  rows,
  scopedEnv,
  settledTopicDrafts,
  startActivity,
  str,
  workerFetch,
} from "./helpers";

const migrations = inject("d1Migrations");
const backfillUrl = "/api/admin/topics/backfill";

async function login(email: string): Promise<string> {
  const response = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: FIXTURE_PASSWORD }),
  });
  expect(response.status).toBe(200);
  return cookieOf(response);
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
});

afterEach(async () => {
  await run(env.DB, "DELETE FROM topics WHERE id LIKE 'zz_translation_test_%'");
});

it("requires an administrator for translation backfill", async () => {
  expect((await call(backfillUrl, { method: "POST" })).status).toBe(401);
  const teacher = await login("demo@socrates.tw");
  expect((await call(backfillUrl, { method: "POST", headers: { Cookie: teacher } })).status).toBe(403);
});

async function insertTopic(id: string, source: "zh" | null) {
  await run(
    env.DB,
    `INSERT INTO topics (id, owner_id, title, statement, summary, prompts, created_at, source_lang)
     VALUES ($id, 'u_fx_lin', '中文標題', '中文陳述', '中文摘要', '["中文提問？"]', '2026-01-01', $source)`,
    { id, source },
  );
}

function mockJobEnvironment(responses: object[]) {
  const testEnv = scopedEnv({ FAUX_TOKENS_PER_SECOND: "10000" });
  const faux = must(sharedEndpoint(testEnv).faux, "mock model");
  faux.setResponses(responses.map((response) => fauxAssistantMessage([fauxText(JSON.stringify(response))])));
  return testEnv;
}

function translationReader(cookie: string, responses: object[]) {
  const testEnv = mockJobEnvironment(responses);
  const work: Promise<unknown>[] = [];
  return {
    async get(path: string, lang: string) {
      const headers = { Cookie: cookie, "Accept-Language": lang };
      const response = await workerFetch(testEnv, new Request(`http://worker.test${path}`, { headers }), (job) =>
        work.push(job),
      );
      expect(response.status).toBe(200);
      return response.json();
    },
    finish: () => Promise.all(work),
  };
}

it("#791: reading a legacy topic detects its source and translates the requested language once without cron", async () => {
  const teacher = await login("demo@socrates.tw");
  const { classroomId } = await createClassroom(teacher, "舊題");
  const path = `/api/classrooms/${classroomId}/topics`;
  const id = "zz_translation_test_legacy_read";
  await insertTopic(id, null);
  await run(env.DB, "UPDATE topics SET classroom_id = $classroomId WHERE id = $id", { classroomId, id });
  const spanish = { title: "Tema español", statement: "Un argumento", summary: "Resumen", prompts: ["¿Por qué?"] };
  const reader = translationReader(teacher, [{ sourceLang: "zh", axesSourceLang: null }, spanish]);
  const [first] = await Promise.all([reader.get(path, "es"), reader.get(path, "es")]);
  await reader.finish();
  expect(first).toMatchObject([{ id, title: "中文標題", statement: "中文陳述", translationStatus: "pending" }]);
  expect(await reader.get(path, "es")).toMatchObject([{ ...spanish, translationStatus: "ready" }]);
  expect(await reader.get(path, "zh")).toMatchObject([
    { title: "中文標題", statement: "中文陳述", translationStatus: "ready" },
  ]);
  expect(
    await all(env.DB, "SELECT target, attempts FROM topic_translation_jobs WHERE topic_id = $id ORDER BY target", {
      id,
    }),
  ).toEqual([
    { target: "de", attempts: 0 },
    { target: "en", attempts: 0 },
    { target: "es", attempts: 1 },
    { target: "fr", attempts: 0 },
    { target: "ja", attempts: 0 },
    { target: "ko", attempts: 0 },
    { target: "pt", attempts: 0 },
    { target: "source", attempts: 1 },
    { target: "th", attempts: 0 },
  ]);
});

it("#791: a saved AI candidate changes from original text to both translations on the same activity", async () => {
  const teacher = await login("demo@socrates.tw");
  const { classroomId } = await createClassroom(teacher, "多語課堂");
  const post = (path: string, body: object) =>
    call(path, {
      method: "POST",
      headers: { Cookie: teacher, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const generated = await post("/api/topics/generate", { direction: "校園手機" });
  const rawDraft = (await settledTopicDrafts(teacher, generated))[0];
  if (!rawDraft) throw new Error("generated draft missing");
  const draft = TopicCreateInputSchema.parse({
    ...rawDraft,
    axesLang: rawDraft.axesSourceLang ?? rawDraft.sourceLang ?? undefined,
  });
  const path = `/api/classrooms/${classroomId}/topics`;
  const created = await post(path, draft);
  expect(created.status).toBe(201);
  const id = str(await created.json(), "id");
  const { activityId } = await startActivity(teacher, classroomId, id);
  const check = async (lang: string, expected: { title: string; statement: string }, translationStatus: string) => {
    const headers = { Cookie: teacher, "Accept-Language": lang };
    const { title, statement } = expected;
    expect(await (await call(path, { headers })).json()).toMatchObject([{ id, title, statement, translationStatus }]);
    const rooms = rows(await (await call("/api/classrooms", { headers })).json());
    expect(rooms.find((room) => str(room, "id") === classroomId)).toMatchObject({
      currentActivities: [{ activityId, topicTitle: title, topicStatement: statement, translationStatus }],
    });
  };
  const englishAxes = draft.axes.map((_, index) => ({
    name: `Value axis ${index + 1}`,
    left: `Left end ${index + 1}`,
    right: `Right end ${index + 1}`,
  }));
  const spanishAxes = draft.axes.map((_, index) => ({
    name: `Eje de valor ${index + 1}`,
    left: `Extremo izquierdo ${index + 1}`,
    right: `Extremo derecho ${index + 1}`,
  }));
  const english = {
    title: "Phones",
    statement: "Ban phones?",
    summary: null,
    prompts: ["Why?", "When?"],
    axes: englishAxes,
  };
  const spanish = {
    title: "Móviles",
    statement: "¿Prohibirlos?",
    summary: null,
    prompts: ["¿Por qué?", "¿Cuándo?"],
    axes: spanishAxes,
  };
  const reader = translationReader(teacher, [english, spanish]);
  const rooms = rows(await reader.get("/api/classrooms", "en"));
  expect(rooms.find((room) => str(room, "id") === classroomId)).toMatchObject({
    currentActivities: [{ topicTitle: draft.title, topicStatement: draft.statement, translationStatus: "pending" }],
  });
  await reader.finish();
  await check("zh-TW", draft, "ready");
  await check("en", english, "ready");
  expect(await reader.get(path, "es")).toMatchObject([{ id, translationStatus: "pending" }]);
  await reader.finish();
  await check("es", spanish, "ready");
  expect(await one(env.DB, "SELECT axes FROM topic_translations WHERE topic_id = $id AND lang = 'en'", { id })).toEqual(
    { axes: JSON.stringify(englishAxes) },
  );
  expect(await one(env.DB, "SELECT axes FROM topic_translations WHERE topic_id = $id AND lang = 'es'", { id })).toEqual(
    { axes: JSON.stringify(spanishAxes) },
  );
  await run(env.DB, "DELETE FROM activities WHERE id = $activityId", { activityId });
  await run(env.DB, "DELETE FROM topics WHERE id = $id", { id });
});

it("#791: a manual topic retries after cooldown and the translated title reaches history and reports", async () => {
  const teacher = await login("demo@socrates.tw");
  const { classroomId } = await createClassroom(teacher, "既有活動");
  const path = `/api/classrooms/${classroomId}`;
  const created = await call(`${path}/topics`, {
    method: "POST",
    headers: { Cookie: teacher, "Content-Type": "application/json" },
    body: JSON.stringify({ title: "校園手機", statement: "應該禁用手機嗎？", sourceLang: "zh", prompts: [] }),
  });
  const id = str(await created.json(), "id");
  const { activityId } = await startActivity(teacher, classroomId, id);
  const activity = `/api/activities/${activityId}`;
  const english = { title: "School phones", statement: "Ban phones?", summary: null, prompts: [] };
  const spanish = { title: "Móviles", statement: "¿Prohibirlos?", summary: null, prompts: [] };
  const reader = translationReader(teacher, [english, spanish]);
  await run(
    env.DB,
    "UPDATE topic_translation_jobs SET status = 'failed', attempts = 3, available_at = $retryAt WHERE topic_id = $id AND target = 'en'",
    {
      id,
      retryAt: Date.now() + 60_000,
    },
  );
  expect(await reader.get(activity, "en")).toMatchObject({ topic: { translationStatus: "failed" } });
  await run(env.DB, "UPDATE topic_translation_jobs SET available_at = NULL WHERE topic_id = $id AND target = 'en'", {
    id,
  });
  expect(await reader.get(`${path}/activities`, "en")).toMatchObject({ items: [{ translationStatus: "pending" }] });
  await reader.finish();
  expect(await reader.get(activity, "en")).toMatchObject({
    topic: { title: english.title, statement: english.statement, translationStatus: "ready" },
  });
  await run(
    env.DB,
    "INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at) VALUES ($activityId, 'partial', $report, '{}', $at, $at)",
    {
      activityId,
      report: JSON.stringify({ topicTitle: "校園手機", classReport: null }),
      at: new Date().toISOString(),
    },
  );
  expect(await reader.get(`${activity}/report`, "en")).toMatchObject({
    report: { topicTitle: english.title, translationStatus: "ready" },
  });
  expect(await reader.get(`${activity}/report`, "zh")).toMatchObject({ report: { topicTitle: "校園手機" } });
  await run(env.DB, "DELETE FROM topic_translation_jobs WHERE topic_id = $id AND target = 'es'", { id });
  expect(await reader.get(`${activity}/report`, "es")).toMatchObject({
    report: { topicTitle: "校園手機", translationStatus: "pending" },
  });
  await reader.finish();
  expect(await reader.get(activity, "es")).toMatchObject({
    topic: { title: spanish.title, statement: spanish.statement, translationStatus: "ready" },
  });
  await run(env.DB, "DELETE FROM activities WHERE id = $activityId", { activityId });
  await run(env.DB, "DELETE FROM topics WHERE id = $id", { id });
});

it("queues a memberacy topic once when the administrator repeats the backfill", async () => {
  await insertTopic("zz_translation_test_legacy", null);
  const admin = await login("admin@socrates.tw");
  const options = { method: "POST", headers: { Cookie: admin } };
  const url = `${backfillUrl}?after=zz_translation_test_`;
  const first = await call(url, options);
  expect(first.status).toBe(202);
  expect(await first.json()).toEqual({ scanned: 1, queued: 1, retried: 0, nextCursor: null });
  const repeated = await call(url, options);
  expect(repeated.status).toBe(202);
  expect(await repeated.json()).toEqual({ scanned: 1, queued: 0, retried: 0, nextCursor: null });
});

it("detects a memberacy source language and publishes validated translations by locale", async () => {
  const id = "zz_translation_test_detect";
  await insertTopic(id, null);
  await run(
    env.DB,
    "INSERT INTO topic_translation_jobs (topic_id, target, status, attempts, available_at) VALUES ($id, 'source', 'pending', 0, 0)",
    { id },
  );
  const german = {
    title: "Deutsches Thema",
    statement: "Ein Argument",
    summary: "Zusammenfassung",
    prompts: ["Warum?"],
  };
  const english = {
    title: "English topic",
    statement: "English statement",
    summary: "English summary",
    prompts: ["Why?"],
  };
  const spanish = { title: "Tema español", statement: "Un argumento", summary: "Resumen", prompts: ["¿Por qué?"] };
  const french = { title: "Sujet français", statement: "Un argument", summary: "Résumé", prompts: ["Pourquoi ?"] };
  const japanese = { title: "日本語の題材", statement: "日本語の陳述", summary: "日本語の概要", prompts: ["なぜ？"] };
  const korean = { title: "한국어 주제", statement: "논증", summary: "요약", prompts: ["왜?"] };
  const portuguese = {
    title: "Tema em português",
    statement: "Um argumento",
    summary: "Resumo",
    prompts: ["Por quê?"],
  };
  const thai = { title: "หัวข้อภาษาไทย", statement: "ข้อโต้แย้ง", summary: "สรุป", prompts: ["ทำไม?"] };
  const testEnv = mockJobEnvironment([
    { sourceLang: "zh", axesSourceLang: null },
    german,
    english,
    spanish,
    french,
    japanese,
    korean,
    portuguese,
    thai,
  ]);
  const gatewayGroup = vi.spyOn(sharedEndpoint(testEnv), "groupOf");
  await processTopicTranslationJobs(testEnv);
  await processTopicTranslationJobs(testEnv);
  await processTopicTranslationJobs(testEnv);
  expect(gatewayGroup).toHaveBeenCalledTimes(9);
  for (let call = 1; call <= 9; call += 1) {
    expect(gatewayGroup).toHaveBeenNthCalledWith(call, "u_fx_lin", "batch");
  }
  expect(await one(env.DB, "SELECT source_lang FROM topics WHERE id = $id", { id })).toEqual({ source_lang: "zh" });
  expect(
    await all(env.DB, "SELECT target, status FROM topic_translation_jobs WHERE topic_id = $id ORDER BY target", { id }),
  ).toEqual([
    { target: "de", status: "ready" },
    { target: "en", status: "ready" },
    { target: "es", status: "ready" },
    { target: "fr", status: "ready" },
    { target: "ja", status: "ready" },
    { target: "ko", status: "ready" },
    { target: "pt", status: "ready" },
    { target: "source", status: "ready" },
    { target: "th", status: "ready" },
  ]);
  expect(
    await all(
      env.DB,
      "SELECT lang, title, statement, summary, prompts FROM topic_translations WHERE topic_id = $id ORDER BY lang",
      { id },
    ),
  ).toEqual([
    { lang: "de", ...german, prompts: '["Warum?"]' },
    { lang: "en", ...english, prompts: '["Why?"]' },
    { lang: "es", ...spanish, prompts: '["¿Por qué?"]' },
    { lang: "fr", ...french, prompts: '["Pourquoi ?"]' },
    { lang: "ja", ...japanese, prompts: '["なぜ？"]' },
    { lang: "ko", ...korean, prompts: '["왜?"]' },
    { lang: "pt", ...portuguese, prompts: '["Por quê?"]' },
    { lang: "th", ...thai, prompts: '["ทำไม?"]' },
  ]);
});

it("backoff preserves a successful locale and an administrator can requeue only failed locales", async () => {
  const id = "zz_translation_test_retry";
  await insertTopic(id, "zh");
  await run(
    env.DB,
    `INSERT INTO topic_translation_jobs (topic_id, target, status, attempts, available_at)
                     VALUES ($id, 'en', 'ready', 1, NULL), ($id, 'es', 'pending', 1, 0)`,
    { id },
  );
  await run(
    env.DB,
    "INSERT INTO topic_translations (topic_id, lang, title, statement, prompts) VALUES ($id, 'en', 'English topic', 'A statement', '[]')",
    { id },
  );

  await processTopicTranslationJobs(mockJobEnvironment([{}]));
  const pending = await one<{ status: string; attempts: number; available_at: number; last_error: string }>(
    env.DB,
    "SELECT status, attempts, available_at, last_error FROM topic_translation_jobs WHERE topic_id = $id AND target = 'es'",
    { id },
  );
  expect(pending).toMatchObject({ status: "pending", attempts: 2, last_error: "invalid_output" });
  expect(pending?.available_at).toBeGreaterThan(Date.now());

  await run(env.DB, "UPDATE topic_translation_jobs SET available_at = 0 WHERE topic_id = $id AND target = 'es'", {
    id,
  });
  await processTopicTranslationJobs(mockJobEnvironment([{}]));
  expect(
    await one(env.DB, "SELECT status, attempts FROM topic_translation_jobs WHERE topic_id = $id AND target = 'es'", {
      id,
    }),
  ).toEqual({ status: "failed", attempts: 3 });

  const admin = await login("admin@socrates.tw");
  const retried = await call(`${backfillUrl}?after=zz_translation_test_&retryFailed=true`, {
    method: "POST",
    headers: { Cookie: admin },
  });
  expect(retried.status).toBe(202);
  expect(await retried.json()).toMatchObject({ retried: 1 });
  expect(
    await all(
      env.DB,
      "SELECT target, status, attempts FROM topic_translation_jobs WHERE topic_id = $id ORDER BY target",
      { id },
    ),
  ).toEqual([
    { target: "de", status: "pending", attempts: 0 },
    { target: "en", status: "ready", attempts: 1 },
    { target: "es", status: "pending", attempts: 0 },
    { target: "fr", status: "pending", attempts: 0 },
    { target: "ja", status: "pending", attempts: 0 },
    { target: "ko", status: "pending", attempts: 0 },
    { target: "pt", status: "pending", attempts: 0 },
    { target: "th", status: "pending", attempts: 0 },
  ]);
});

it("reclaims an expired lease and translates only missing axes", async () => {
  const id = "zz_translation_test_axes";
  const axes = [{ name: "A value conflict", left: "Efficiency", right: "Fairness" }];
  await insertTopic(id, "zh");
  await run(env.DB, "UPDATE topics SET axes_source_lang = 'en', axes = $axes WHERE id = $id", {
    id,
    axes: JSON.stringify(axes),
  });
  await run(
    env.DB,
    `INSERT INTO topic_translation_jobs (topic_id, target, status, attempts, lease_token, lease_until)
    VALUES ($id, 'es', 'running', 1, 'expired', 0)`,
    { id },
  );
  await run(
    env.DB,
    `INSERT INTO topic_translations (topic_id, lang, title, statement, prompts)
    VALUES ($id, 'es', 'Título original', 'Una pregunta', '["¿Qué piensas?"]')`,
    { id },
  );
  const translated = [{ name: "Conflicto de valores", left: "Eficiencia", right: "Equidad" }];
  await processTopicTranslationJobs(mockJobEnvironment([{ axes: translated }]));

  expect(
    await one(env.DB, "SELECT title, axes FROM topic_translations WHERE topic_id = $id AND lang = 'es'", { id }),
  ).toEqual({
    title: "Título original",
    axes: JSON.stringify(translated),
  });
  expect(
    await one(
      env.DB,
      "SELECT status, attempts, lease_token FROM topic_translation_jobs WHERE topic_id = $id AND target = 'es'",
      { id },
    ),
  ).toEqual({ status: "ready", attempts: 2, lease_token: null });
});
