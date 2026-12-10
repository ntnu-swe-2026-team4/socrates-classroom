import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { UsageBreakdownSchema, UsageDetailPageSchema, UsageSeriesSchema, UsageTotalsSchema } from "@socrates/contract";
import { beforeAll, describe, expect, test } from "vitest";
import { inject } from "vitest";
import { run } from "@socrates/lib/d1";
import { FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import { call, cookieOf } from "./helpers";

const migrations = inject("d1Migrations");

const A = "u_fx_lin";
const B = "u_fx_chen";

async function seedUsage(): Promise<void> {
  await run(
    env.DB,
    "INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at) VALUES ('ak_obs', 'openrouter', 'enc', 'adm1', 0, '2026-02-01T00:00:00.000Z')",
  );
  const rows: Array<[string, string, string, number, number, number, number]> = [
    [A, "2026-02-10T09:30:00.000Z", "z-ai/glm-5.3-flash", 10, 5, 15, 0.5],
    [A, "2026-02-10T15:00:00.000Z", "z-ai/glm-4.7-flash", 20, 10, 30, 0.25],
    [A, "2026-02-11T09:00:00.000Z", "z-ai/glm-5.3-flash", 100, 50, 150, 0.125],
    [B, "2026-02-10T10:00:00.000Z", "z-ai/glm-5.3-flash", 999, 999, 1998, 2],
  ];
  for (const [uid, at, model, input, output, total, cost] of rows) {
    await run(
      env.DB,
      "INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, created_at) VALUES ($uid, 'openrouter', $model, $input, $output, $total, $cost, $at)",
      { uid, model, input, output, total, cost, at },
    );
  }
  await run(
    env.DB,
    "INSERT INTO admin_key_usage (admin_key_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, created_at) VALUES ('ak_obs', 'openrouter', 'z-ai/glm-5.3-flash', 5, 5, 10, 1, '2026-02-10T12:00:00.000Z')",
  );
  await run(
    env.DB,
    "INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, created_at) VALUES ($uid, 'openrouter', 'z-ai/glm-5.3-flash', 3, 4, 7, 0.125, '2026-04-06T08:00:00.000Z')",
    { uid: A },
  );
  await run(
    env.DB,
    "INSERT INTO admin_key_usage (admin_key_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, created_at) VALUES ('ak_obs', 'openrouter', 'z-ai/glm-5.3-flash', 5, 4, 9, 1, '2026-04-06T08:00:00.000Z')",
  );
  await run(
    env.DB,
    "INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, created_at) VALUES ($uid, 'openrouter', 'z-ai/glm-5.3-flash', 2, 1, 3, 0.125, '2026-04-07T09:00:00.000Z')",
    { uid: A },
  );
  await run(
    env.DB,
    "INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, created_at) VALUES ($uid, 'openrouter', 'z-ai/glm-5.3-flash', 4, 2, 6, 0.25, '2026-04-07T10:00:00.000Z')",
    { uid: A },
  );
}

async function login(email: string): Promise<string> {
  const res = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: FIXTURE_PASSWORD }),
  });
  expect(res.status).toBe(200);
  return cookieOf(res);
}

const jsonOf = (res: Response): Promise<unknown> => res.json();

const RANGE = { from: "2026-02-01T00:00:00.000Z", to: "2026-03-01T00:00:00.000Z" };
const searchOf = (endpoint: string, query: Record<string, string>): string =>
  `${endpoint}?${new URLSearchParams(query)}`;

let lin: string;
let chen: string;
let admin: string;
let student: string;

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  await seedUsage();
  lin = await login("demo@socrates.tw");
  chen = await login("chen@socrates.tw");
  admin = await login("admin@socrates.tw");
  student = await login("student-a@socrates.tw");
});

const TEACHER_ENDPOINTS = [
  "/api/settings/usage/series",
  "/api/settings/usage/breakdown",
  "/api/settings/usage/totals",
  "/api/settings/usage/detail",
] as const;

const ADMIN_ENDPOINTS = [
  "/api/admin/usage/series",
  "/api/admin/usage/breakdown",
  "/api/admin/usage/totals",
  "/api/admin/usage/detail",
] as const;

describe("teacher usage observation (#627)", () => {
  test("every endpoint answers 401 to an anonymous caller", async () => {
    for (const endpoint of TEACHER_ENDPOINTS) {
      expect((await call(searchOf(endpoint, RANGE))).status).toBe(401);
    }
  });

  test("teacher A reads only teacher A's usage — never B's, never the platform pool", async () => {
    const headers = { Cookie: lin };
    const seriesRes = await call(searchOf("/api/settings/usage/series", { ...RANGE, bucket: "day" }), { headers });
    expect(seriesRes.status).toBe(200);
    const series = UsageSeriesSchema.parse(await jsonOf(seriesRes));
    expect(series.points).toEqual([
      {
        bucketStart: "2026-02-10T00:00:00.000Z",
        requests: 2,
        inputTokens: 30,
        outputTokens: 15,
        totalTokens: 45,
        costUsd: 0.75,
      },
      {
        bucketStart: "2026-02-11T00:00:00.000Z",
        requests: 1,
        inputTokens: 100,
        outputTokens: 50,
        totalTokens: 150,
        costUsd: 0.125,
      },
    ]);

    const leaked = await call(searchOf("/api/settings/usage/series", { ...RANGE, bucket: "day", source: "platform" }), {
      headers,
    });
    expect(UsageSeriesSchema.parse(await jsonOf(leaked)).points).toEqual(series.points);

    const totals = UsageTotalsSchema.parse(
      await jsonOf(await call(searchOf("/api/settings/usage/totals", RANGE), { headers })),
    );
    expect(totals).toEqual({ requests: 3, inputTokens: 130, outputTokens: 65, totalTokens: 195, costUsd: 0.875 });

    const breakdown = UsageBreakdownSchema.parse(
      await jsonOf(
        await call(searchOf("/api/settings/usage/breakdown", { ...RANGE, dimension: "model" }), { headers }),
      ),
    );
    expect(breakdown.items).toEqual([
      { key: "z-ai/glm-5.3-flash", requests: 2, inputTokens: 110, outputTokens: 55, totalTokens: 165, costUsd: 0.625 },
      { key: "z-ai/glm-4.7-flash", requests: 1, inputTokens: 20, outputTokens: 10, totalTokens: 30, costUsd: 0.25 },
    ]);
  });

  test("teacher B likewise reads only teacher B's usage", async () => {
    const endpoint = "/api/settings/usage/totals";
    const own = UsageTotalsSchema.parse(
      await jsonOf(await call(searchOf(endpoint, RANGE), { headers: { Cookie: chen } })),
    );
    expect(own).toEqual({ requests: 1, inputTokens: 999, outputTokens: 999, totalTokens: 1998, costUsd: 2 });
  });

  test("bucket boundaries are half-open UTC instants, weeks Monday-anchored", async () => {
    const headers = { Cookie: lin };
    const day = UsageSeriesSchema.parse(
      await jsonOf(
        await call(
          searchOf("/api/settings/usage/series", {
            from: "2026-02-10T15:00:00.000Z",
            to: "2026-02-11T00:00:00.000Z",
            bucket: "day",
          }),
          { headers },
        ),
      ),
    );
    expect(day.points).toEqual([
      {
        bucketStart: "2026-02-10T00:00:00.000Z",
        requests: 1,
        inputTokens: 20,
        outputTokens: 10,
        totalTokens: 30,
        costUsd: 0.25,
      },
    ]);

    const hour = UsageSeriesSchema.parse(
      await jsonOf(
        await call(
          searchOf("/api/settings/usage/series", {
            from: "2026-02-10T00:00:00.000Z",
            to: "2026-02-11T00:00:00.000Z",
            bucket: "hour",
          }),
          { headers },
        ),
      ),
    );
    expect(hour.points.map((point) => point.bucketStart)).toEqual([
      "2026-02-10T09:00:00.000Z",
      "2026-02-10T15:00:00.000Z",
    ]);

    const week = UsageSeriesSchema.parse(
      await jsonOf(
        await call(
          searchOf("/api/settings/usage/series", {
            from: "2026-02-01T00:00:00.000Z",
            to: "2026-03-01T00:00:00.000Z",
            bucket: "week",
          }),
          { headers },
        ),
      ),
    );
    expect(week.points.map((point) => point.bucketStart)).toEqual(["2026-02-09T00:00:00.000Z"]);
  });

  test("detail is keyset-paginated, capped, and cursor-tamper-proof", async () => {
    const headers = { Cookie: lin };
    const endpoint = "/api/settings/usage/detail";
    const query = { bucket: "day", at: "2026-02-10T00:00:00.000Z" };

    const first = UsageDetailPageSchema.parse(
      await jsonOf(await call(searchOf(endpoint, { ...query, limit: "1" }), { headers })),
    );
    expect(first.items.map((item) => item.createdAt)).toEqual(["2026-02-10T15:00:00.000Z"]);
    expect(first.nextCursor).not.toBeNull();

    const cursor = first.nextCursor;
    expect(typeof cursor).toBe("string");
    const second = UsageDetailPageSchema.parse(
      await jsonOf(await call(searchOf(endpoint, { ...query, limit: "1", cursor: cursor ?? "" }), { headers })),
    );
    expect(second.items.map((item) => item.createdAt)).toEqual(["2026-02-10T09:30:00.000Z"]);

    expect((await call(searchOf(endpoint, { ...query, limit: "101" }), { headers })).status).toBe(422);
    expect((await call(searchOf(endpoint, { ...query, limit: "1", cursor: "not-a-cursor" }), { headers })).status).toBe(
      422,
    );

    const forged = btoa(JSON.stringify(["2026-02-10T00:00:00.000Z", "garbage"]));
    expect((await call(searchOf(endpoint, { ...query, limit: "1", cursor: forged }), { headers })).status).toBe(422);
    const forgedPool = btoa(JSON.stringify(["2026-02-10T00:00:00.000Z", "evil:1"]));
    expect((await call(searchOf(endpoint, { ...query, limit: "1", cursor: forgedPool }), { headers })).status).toBe(
      422,
    );
    const forgedAdminPool = btoa(JSON.stringify(["2026-02-10T00:00:00.000Z", "admin:1"]));
    expect(
      (await call(searchOf(endpoint, { ...query, limit: "1", cursor: forgedAdminPool }), { headers })).status,
    ).toBe(422);
  });

  test("range validation: inverted bounds and over-cap spans are 422", async () => {
    const headers = { Cookie: lin };
    const endpoint = "/api/settings/usage/series";
    const inverted = await call(
      searchOf(endpoint, { from: "2026-03-01T00:00:00.000Z", to: "2026-02-01T00:00:00.000Z" }),
      { headers },
    );
    expect(inverted.status).toBe(422);
    const overCap = await call(
      searchOf(endpoint, { from: "2024-01-01T00:00:00.000Z", to: "2026-03-01T00:00:00.000Z" }),
      { headers },
    );
    expect(overCap.status).toBe(422);

    const noMs = UsageSeriesSchema.parse(
      await jsonOf(
        await call(searchOf(endpoint, { from: "2026-04-07T09:00:00Z", to: "2026-04-07T10:00:00Z", bucket: "hour" }), {
          headers,
        }),
      ),
    );
    expect(noMs.points).toEqual([
      {
        bucketStart: "2026-04-07T09:00:00.000Z",
        requests: 1,
        inputTokens: 2,
        outputTokens: 1,
        totalTokens: 3,
        costUsd: 0.125,
      },
    ]);
  });

  test("a no-millisecond cursor instant cannot replay its boundary row", async () => {
    const headers = { Cookie: lin };
    const endpoint = "/api/settings/usage/detail";
    const query = { bucket: "day", at: "2026-04-07T00:00:00.000Z", limit: "1" };

    const first = UsageDetailPageSchema.parse(await jsonOf(await call(searchOf(endpoint, query), { headers })));
    expect(first.items[0]?.createdAt).toBe("2026-04-07T10:00:00.000Z");

    const forged = btoa(JSON.stringify(["2026-04-07T10:00:00Z", "teacher:1"]));
    const replay = UsageDetailPageSchema.parse(
      await jsonOf(await call(searchOf(endpoint, { ...query, cursor: forged }), { headers })),
    );
    expect(replay.items.map((item) => item.createdAt)).toEqual(["2026-04-07T09:00:00.000Z"]);
  });
});

describe("admin usage observation (#627, #358)", () => {
  test("guards are a full three-way matrix on every endpoint", async () => {
    const queryOf = (endpoint: string): Record<string, string> =>
      endpoint.includes("/detail") ? { bucket: "day", at: "2026-02-10T00:00:00.000Z" } : RANGE;
    for (const endpoint of ADMIN_ENDPOINTS) {
      const query = queryOf(endpoint);
      expect((await call(searchOf(endpoint, query))).status).toBe(401);
      expect((await call(searchOf(endpoint, query), { headers: { Cookie: student } })).status).toBe(403);
      expect((await call(searchOf(endpoint, query), { headers: { Cookie: admin } })).status).toBe(200);
    }
  });

  test("source pool filter unions both keyed members or narrows to one", async () => {
    const headers = { Cookie: admin };
    const totalsOf = async (source?: string) =>
      UsageTotalsSchema.parse(
        await jsonOf(
          await call(searchOf("/api/admin/usage/totals", source ? { ...RANGE, source } : RANGE), { headers }),
        ),
      );

    const all = await totalsOf();
    expect(all).toEqual({ requests: 5, inputTokens: 1134, outputTokens: 1069, totalTokens: 2203, costUsd: 3.875 });
    expect(await totalsOf("platform")).toEqual({
      requests: 1,
      inputTokens: 5,
      outputTokens: 5,
      totalTokens: 10,
      costUsd: 1,
    });
    expect(await totalsOf("teacher")).toEqual({
      requests: 4,
      inputTokens: 1129,
      outputTokens: 1064,
      totalTokens: 2193,
      costUsd: 2.875,
    });
  });

  test("admin detail walks a cross-arm created_at tie without repeating or skipping", async () => {
    const headers = { Cookie: admin };
    const endpoint = "/api/admin/usage/detail";
    const query = { bucket: "day", at: "2026-04-06T00:00:00.000Z", limit: "1" };

    const page1 = UsageDetailPageSchema.parse(await jsonOf(await call(searchOf(endpoint, query), { headers })));
    expect(page1.items.map((item) => `${item.source}:${item.id}`)).toHaveLength(1);
    expect(page1.items[0]?.source).toBe("teacher");
    expect(page1.nextCursor).not.toBeNull();

    const page2 = UsageDetailPageSchema.parse(
      await jsonOf(await call(searchOf(endpoint, { ...query, cursor: page1.nextCursor ?? "" }), { headers })),
    );
    expect(page2.items.map((item) => item.source)).toEqual(["admin"]);
    expect(page2.nextCursor).toBeNull();
    expect([...page1.items, ...page2.items].map((item) => item.totalTokens)).toEqual([7, 9]);
  });

  test("admin detail rejects cursor pool tokens outside its source scope", async () => {
    const headers = { Cookie: admin };
    const platform = { source: "platform", bucket: "day", at: "2026-04-06T00:00:00.000Z", limit: "1" };
    const page = UsageDetailPageSchema.parse(
      await jsonOf(await call(searchOf("/api/admin/usage/detail", platform), { headers })),
    );
    expect(page.items.map((item) => item.source)).toEqual(["admin"]);

    const forgedTeacher = btoa(JSON.stringify(["2026-04-06T08:00:00.000Z", "teacher:1"]));
    const replay = await call(searchOf("/api/admin/usage/detail", { ...platform, cursor: forgedTeacher }), { headers });
    expect(replay.status).toBe(422);

    const forgedAdmin = btoa(JSON.stringify(["2026-04-06T08:00:00.000Z", "admin:1"]));
    const teacherScoped = { source: "teacher", bucket: "day", at: "2026-04-06T00:00:00.000Z", limit: "1" };
    expect(
      (await call(searchOf("/api/admin/usage/detail", { ...teacherScoped, cursor: forgedAdmin }), { headers })).status,
    ).toBe(422);
  });

  test("credential breakdown names the decided credential on both pools", async () => {
    const credential = UsageBreakdownSchema.parse(
      await jsonOf(
        await call(searchOf("/api/admin/usage/breakdown", { ...RANGE, dimension: "credential" }), {
          headers: { Cookie: admin },
        }),
      ),
    );
    expect(credential.items.map((item) => item.key)).toEqual(["teacher:u_fx_chen", "teacher:u_fx_lin", "admin:ak_obs"]);
  });

  test("admin credential breakdown and detail carry owner labels; teacher views never do (#626)", async () => {
    const names = await env.DB.prepare("SELECT id, name FROM users WHERE id IN (?, ?)")
      .bind(A, B)
      .all<{ id: string; name: string }>();
    const nameOf = new Map(names.results.map((row) => [row.id, row.name]));
    expect(nameOf.size).toBe(2);
    const credential = UsageBreakdownSchema.parse(
      await jsonOf(
        await call(searchOf("/api/admin/usage/breakdown", { ...RANGE, dimension: "credential" }), {
          headers: { Cookie: admin },
        }),
      ),
    );
    expect(credential.items.map((item) => item.ownerName)).toEqual([
      nameOf.get(B),
      nameOf.get(A),
      "openrouter ····adm1",
    ]);
    const byProvider = UsageBreakdownSchema.parse(
      await jsonOf(
        await call(searchOf("/api/admin/usage/breakdown", { ...RANGE, dimension: "provider" }), {
          headers: { Cookie: admin },
        }),
      ),
    );
    expect(byProvider.items.every((item) => item.ownerName === undefined)).toBe(true);

    const day = { bucket: "day", at: "2026-02-10T00:00:00.000Z" };
    const detail = UsageDetailPageSchema.parse(
      await jsonOf(await call(searchOf("/api/admin/usage/detail", day), { headers: { Cookie: admin } })),
    );
    expect(detail.items.find((item) => item.source === "admin")?.ownerName).toBe("openrouter ····adm1");
    const teacherRows = detail.items.filter((item) => item.source === "teacher");
    expect(teacherRows.length).toBe(3);
    for (const item of teacherRows) expect([nameOf.get(A), nameOf.get(B)]).toContain(item.ownerName);

    const own = UsageDetailPageSchema.parse(
      await jsonOf(await call(searchOf("/api/settings/usage/detail", day), { headers: { Cookie: lin } })),
    );
    expect(own.items.length).toBe(2);
    expect(own.items.every((item) => item.ownerName === undefined)).toBe(true);
  });

  test("detail exposes cache/reasoning splits and marks unpriced rows without charging them as zero (#474)", async () => {
    await run(
      env.DB,
      "INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, cache_read, cache_write, reasoning, created_at) VALUES ($uid, 'openrouter', 'anthropic/claude-opus-4.7', 100, 40, 1340, 0.0071, 0, 900, 300, 12, '2026-02-10T11:00:00.000Z')",
      { uid: A },
    );
    await run(
      env.DB,
      "INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, cache_read, cache_write, reasoning, created_at) VALUES ($uid, 'openrouter', 'z-ai/glm-5.3-flash', 10, 5, 15, NULL, 0, 0, 0, NULL, '2026-02-10T12:00:00.000Z')",
      { uid: A },
    );
    await run(
      env.DB,
      "INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, created_at) VALUES ($uid, 'openrouter', 'z-ai/glm-5.3-flash', 10, 5, 15, 0.004, 0, '2026-02-10T13:00:00.000Z')",
      { uid: A },
    );

    const day = { bucket: "day", at: "2026-02-10T00:00:00.000Z" };
    const page = UsageDetailPageSchema.parse(
      await jsonOf(await call(searchOf("/api/settings/usage/detail", day), { headers: { Cookie: lin } })),
    );
    const priced = page.items.find((item) => item.costUsd === 0.0071);
    expect(priced?.cacheReadTokens).toBe(900);
    expect(priced?.cacheWriteTokens).toBe(300);
    expect(priced?.reasoningTokens).toBe(12);
    expect(priced?.unpriced).toBeUndefined();
    const unpriced = page.items.find((item) => item.costUsd === 0 && item.totalTokens === 15);
    expect(unpriced?.unpriced).toBe(true);
    expect(unpriced?.cacheReadTokens).toBe(0);
    expect(unpriced?.cacheWriteTokens).toBe(0);
    expect(unpriced?.reasoningTokens).toBeUndefined();
    const legacy = page.items.find((item) => item.costUsd === 0.004);
    expect(legacy?.cacheReadTokens).toBeUndefined();
    expect(legacy?.cacheWriteTokens).toBeUndefined();
    expect(legacy?.reasoningTokens).toBeUndefined();
    expect(legacy?.unpriced).toBeUndefined();

    const totals = UsageTotalsSchema.parse(
      await jsonOf(await call(searchOf("/api/settings/usage/totals", RANGE), { headers: { Cookie: lin } })),
    );
    expect(totals.costUsd).toBeCloseTo(0.8861, 6);
    expect(totals.requests).toBe(6);
  });
});
