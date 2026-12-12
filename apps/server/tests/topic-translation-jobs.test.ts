import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { fauxAssistantMessage, fauxText } from "@earendil-works/pi-ai";
import { processTopicTranslationJobs } from "@socrates/classroom/services/topic-translation-jobs";
import { sharedEndpoint } from "@socrates/gateway/endpoint";
import { all, one, run } from "@socrates/lib/d1";
import { afterEach, beforeAll, expect, inject, it, vi } from "vitest";
import { FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import { call, cookieOf, must, scopedEnv } from "./helpers";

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
  const english = {
    title: "English topic",
    statement: "English statement",
    summary: "English summary",
    prompts: ["Why?"],
  };
  const spanish = { title: "Tema español", statement: "Un argumento", summary: "Resumen", prompts: ["¿Por qué?"] };
  const testEnv = mockJobEnvironment([{ sourceLang: "zh", axesSourceLang: null }, english, spanish]);
  const gatewayGroup = vi.spyOn(sharedEndpoint(testEnv), "groupOf");
  await processTopicTranslationJobs(testEnv);
  expect(gatewayGroup).toHaveBeenCalledTimes(3);
  expect(gatewayGroup).toHaveBeenNthCalledWith(1, "u_fx_lin", "batch");
  expect(gatewayGroup).toHaveBeenNthCalledWith(2, "u_fx_lin", "batch");
  expect(gatewayGroup).toHaveBeenNthCalledWith(3, "u_fx_lin", "batch");
  expect(await one(env.DB, "SELECT source_lang FROM topics WHERE id = $id", { id })).toEqual({ source_lang: "zh" });
  expect(
    await all(env.DB, "SELECT target, status FROM topic_translation_jobs WHERE topic_id = $id ORDER BY target", { id }),
  ).toEqual([
    { target: "en", status: "ready" },
    { target: "es", status: "ready" },
    { target: "source", status: "ready" },
  ]);
  expect(
    await all(
      env.DB,
      "SELECT lang, title, statement, summary, prompts FROM topic_translations WHERE topic_id = $id ORDER BY lang",
      { id },
    ),
  ).toEqual([
    { lang: "en", ...english, prompts: '["Why?"]' },
    { lang: "es", ...spanish, prompts: '["¿Por qué?"]' },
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
    { target: "en", status: "ready", attempts: 1 },
    { target: "es", status: "pending", attempts: 0 },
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
