import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it, vi } from "vitest";
import { portsOf } from "@socrates/gateway/endpoint";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import { all, run } from "@socrates/lib/d1";
import { fakeAiOf } from "./helpers";

const migrations = inject("d1Migrations");

describe("binding usage in D1 (#211)", () => {
  beforeAll(async () => {
    await applyD1Migrations(env.DB, migrations);
    await run(
      env.DB,
      `INSERT INTO users (id, name, email, lang, created_at)
      VALUES ('u_meter', 'Teacher', 'meter@example.test', 'en', '2026-11-01')`,
    );
  });

  it("records reported counts for live binding calls separately from teacher and admin keys", async () => {
    const ai = fakeAiOf({
      run: vi.fn(async () =>
        Response.json({
          id: "local",
          model: "@cf/zai-org/glm-5.3",
          choices: [{ index: 0, message: { role: "assistant", content: "ok" }, finish_reason: "stop" }],
          usage: {
            prompt_tokens: 11,
            completion_tokens: 7,
            total_tokens: 18,
            prompt_tokens_details: { cached_tokens: 3 },
          },
        }),
      ),
    });
    const endpoint = createEndpoint(portsOf({ DB: env.DB, AI: ai }));
    const transcript = { messages: [{ role: "user" as const, content: "local test", timestamp: Date.now() }] };
    for (const model of [
      endpoint.groupOf("u_meter", "batch"),
      endpoint.groupOf("u_meter", "interactive", { platformOnly: true }),
      endpoint.groupOf("u_deleted", "judgment"),
    ]) {
      expect((await endpoint.models.completeSimple(model, transcript)).stopReason).toBe("stop");
    }
    const counts = {
      provider_id: "workers-ai",
      model: "@cf/zai-org/glm-5.3",
      input_tokens: 8,
      output_tokens: 7,
      total_tokens: 18,
      cache_read: 3,
    };
    expect(
      await all(
        env.DB,
        `SELECT teacher_id, traffic_class, provider_id, model, input_tokens, output_tokens, total_tokens, cache_read
      FROM platform_usage ORDER BY id`,
      ),
    ).toEqual([
      { ...counts, teacher_id: "u_meter", traffic_class: "batch" },
      { ...counts, teacher_id: null, traffic_class: "interactive" },
      { ...counts, teacher_id: null, traffic_class: "judgment" },
    ]);
    expect(await all(env.DB, "SELECT id FROM teacher_key_usage UNION ALL SELECT id FROM admin_key_usage")).toEqual([]);
    const countsOnly = { input_tokens: 24, output_tokens: 3 };
    const classifier = fakeAiOf({
      run: vi.fn(async () => ({ model: "clef-flash", answers: {}, usage: countsOnly })),
    });
    const { oneShot } = createEndpoint(portsOf({ DB: env.DB, AI: classifier }, async () => "u_meter"));
    if (!oneShot) throw new Error("No classifier binding");
    await oneShot.run(oneShot.models.classifiers.violation, { state: "fixture", questions: {} });
    await oneShot.run(oneShot.models.voice.stt, { audio: [] });
    expect(
      await all(
        env.DB,
        "SELECT teacher_id, traffic_class, input_tokens, output_tokens, total_tokens FROM platform_usage WHERE model = $model",
        { model: oneShot.models.classifiers.violation },
      ),
    ).toEqual([{ teacher_id: "u_meter", traffic_class: "judgment", ...countsOnly, total_tokens: 27 }]);
    await run(env.DB, "DELETE FROM users WHERE id = 'u_meter'");
    expect(await all(env.DB, "SELECT COUNT(*) AS n FROM platform_usage WHERE teacher_id IS NULL")).toEqual([{ n: 4 }]);
  });
});
