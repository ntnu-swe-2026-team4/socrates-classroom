import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, it, inject } from "vitest";
import { all, one, run } from "@socrates/lib/d1";
import type { Env } from "../src/env";
import { recordAdminUsage, recordTeacherUsage, type UsageSample } from "@socrates/gateway/gateway/usage";
import { quotaWindowOf } from "@socrates/gateway/gateway/quota-window";
import { pinnedClock } from "./helpers";

interface SentEmail {
  to: string | { email: string; name: string } | (string | { email: string; name: string })[];
  from: string | { email: string; name: string };
  subject: string;
  text: string;
}

const THRESHOLDS = [60, 80, 100];

async function seedTeacher(id: string, quota: number | null, email: string | null): Promise<void> {
  await run(
    env.DB,
    `INSERT INTO users (id, name, email, password_hash, lang, created_at)
     VALUES ($id, $name, $email, 'x', 'zh', '2026-11-21T00:00:00.000Z')`,
    { id, name: `額度${id}`, email },
  );
  await run(
    env.DB,
    `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd)
     VALUES ($id, 'openrouter', 'enc', 'zzzz', 0, '2026-11-21T00:00:00.000Z', $quota)`,
    { id, quota },
  );
}

async function monthSpend(id: string): Promise<number> {
  const rows = await all<{ spend: number }>(
    env.DB,
    `SELECT COALESCE(SUM(cost_usd), 0) AS spend FROM teacher_key_usage WHERE user_id = $id`,
    { id },
  );
  return rows[0]?.spend ?? 0;
}

async function alertedThresholds(id: string): Promise<number[]> {
  const rows = await all<{ threshold: number }>(
    env.DB,
    "SELECT threshold FROM teacher_quota_alerts WHERE user_id = $id ORDER BY threshold",
    { id },
  );
  return rows.map((row) => row.threshold);
}

async function pendingThresholds(id: string): Promise<number[]> {
  const rows = await all<{ threshold: number }>(
    env.DB,
    "SELECT threshold FROM teacher_quota_alerts WHERE user_id = $id AND sent_at IS NULL ORDER BY threshold",
    { id },
  );
  return rows.map((row) => row.threshold);
}

const currentWindow = () => new Date().toISOString().slice(0, 7);

function sample(provider: string, costUsd: number) {
  return {
    provider,
    model: "z-ai/glm-5.3-flash",
    usage: {
      input: 10,
      output: 5,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 15,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: costUsd },
    },
  };
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, inject("d1Migrations"));
});

function mailEnv(sent: SentEmail[]): Env {
  return {
    ...env,
    SEND_EMAIL: {
      send: async (message: SentEmail) => {
        sent.push(message);
        return { messageId: "m1" };
      },
    },
    ALERT_FROM_EMAIL: "noreply@socrates.g36maid.dev",
    ADMIN_ALERT_EMAIL: "admin@socrates.g36maid.dev",
  };
}

describe("teacher usage recording and quota alerts", () => {
  it("records usage for a teacher's keyed provider and ignores everything else", async () => {
    await seedTeacher("u_qa1", null, "qa1@example.com");
    const bare = env;
    await recordTeacherUsage(bare, "u_qa1", sample("openrouter", 0.004));
    await recordTeacherUsage(bare, "u_qa1", sample("workers-ai", 9));

    const rows = await all<{ provider_id: string; model: string; input_tokens: number; cost_usd: number }>(
      env.DB,
      "SELECT provider_id, model, input_tokens, cost_usd FROM teacher_key_usage WHERE user_id = 'u_qa1'",
    );
    expect(rows).toEqual([
      { provider_id: "openrouter", model: "z-ai/glm-5.3-flash", input_tokens: 10, cost_usd: 0.004 },
    ]);
    expect(await monthSpend("u_qa1")).toBeCloseTo(0.004, 6);
    expect(await alertedThresholds("u_qa1")).toEqual([]);
  });

  it("crossing thresholds claims each alert once per window and emails teacher and admin", async () => {
    const sent: SentEmail[] = [];
    await seedTeacher("u_qa2", 0.1, "qa2@example.com");

    await recordTeacherUsage(mailEnv(sent), "u_qa2", sample("openrouter", 0.06));
    expect(await alertedThresholds("u_qa2")).toEqual([60]);
    expect(sent).toHaveLength(2);
    expect(sent.map((message) => message.to)).toEqual(["qa2@example.com", "admin@socrates.g36maid.dev"]);

    await recordTeacherUsage(mailEnv(sent), "u_qa2", sample("openrouter", 0.02));
    expect(await alertedThresholds("u_qa2")).toEqual([60, 80]);
    expect(sent).toHaveLength(4);

    await recordTeacherUsage(mailEnv(sent), "u_qa2", sample("openrouter", 0.02));
    expect(await alertedThresholds("u_qa2")).toEqual(THRESHOLDS);
    expect(sent).toHaveLength(6);

    await recordTeacherUsage(mailEnv(sent), "u_qa2", sample("openrouter", 0.02));
    expect(await alertedThresholds("u_qa2")).toEqual(THRESHOLDS);
    expect(sent).toHaveLength(6);
  });

  it("a single sample that jumps past several thresholds claims each crossed one", async () => {
    const sent: SentEmail[] = [];
    await seedTeacher("u_qa3", 0.1, "qa3@example.com");

    await recordTeacherUsage(mailEnv(sent), "u_qa3", sample("openrouter", 0.085));
    expect(await alertedThresholds("u_qa3")).toEqual([60, 80]);
    expect(sent).toHaveLength(4);
  });

  it("binding absence parks the claim as unsent undeliverable; a later configured send completes it (#591)", async () => {
    await seedTeacher("u_qa4", 0.1, "qa4@example.com");
    const { SEND_EMAIL: _omitted, ...withoutBinding } = env;

    await expect(recordTeacherUsage(withoutBinding, "u_qa4", sample("openrouter", 0.06))).resolves.toBeUndefined();
    expect(await alertedThresholds("u_qa4")).toEqual([60]);
    expect(await pendingThresholds("u_qa4")).toEqual([60]);

    await run(
      env.DB,
      "UPDATE teacher_quota_alerts SET claimed_at = '2026-11-01T00:00:00.000Z' WHERE user_id = 'u_qa4'",
    );
    const sent: SentEmail[] = [];
    await recordTeacherUsage(mailEnv(sent), "u_qa4", sample("openrouter", 0.01));
    expect(await alertedThresholds("u_qa4")).toEqual([60]);
    expect(await pendingThresholds("u_qa4")).toEqual([]);
    expect(sent.map((message) => message.to)).toEqual(["qa4@example.com", "admin@socrates.g36maid.dev"]);
  });

  it("re-arms the threshold when the send fails", async () => {
    await seedTeacher("u_qa5", 0.1, "qa5@example.com");
    const failing = mailEnv([]);
    failing.SEND_EMAIL = {
      send: async () => {
        throw new Error("E_RATE_LIMIT_EXCEEDED");
      },
    };

    await expect(recordTeacherUsage(failing, "u_qa5", sample("openrouter", 0.06))).resolves.toBeUndefined();
    expect(await alertedThresholds("u_qa5")).toEqual([]);

    const sent: SentEmail[] = [];
    await recordTeacherUsage(mailEnv(sent), "u_qa5", sample("openrouter", 0.01));
    expect(await alertedThresholds("u_qa5")).toEqual([60]);
    expect(sent).toHaveLength(2);
  });

  it("re-arms the threshold when the recipient lookup fails", async () => {
    await seedTeacher("u_qa6", 0.1, "qa6@example.com");
    const sent: SentEmail[] = [];
    const brokenUsersDb = new Proxy(env.DB, {
      get(target, prop) {
        if (prop === "prepare") {
          return (sql: string) => {
            if (sql.includes("FROM users")) throw new Error("D1_ERROR");
            return target.prepare(sql);
          };
        }
        const value = Reflect.get(target, prop, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    const broken: Env = { ...mailEnv(sent), DB: brokenUsersDb };

    await expect(recordTeacherUsage(broken, "u_qa6", sample("openrouter", 0.06))).resolves.toBeUndefined();
    expect(await alertedThresholds("u_qa6")).toEqual([]);
    expect(sent).toHaveLength(0);

    await recordTeacherUsage(mailEnv(sent), "u_qa6", sample("openrouter", 0.01));
    expect(await alertedThresholds("u_qa6")).toEqual([60]);
    expect(sent).toHaveLength(2);
  });

  it("retries an orphaned pending claim once its lease expires", async () => {
    const sent: SentEmail[] = [];
    await seedTeacher("u_qa7", 0.1, "qa7@example.com");
    await run(
      env.DB,
      `INSERT INTO teacher_quota_alerts (user_id, provider_id, window, threshold, claimed_at)
       VALUES ($uid, 'openrouter', $win, 60, $stale)`,
      { uid: "u_qa7", win: currentWindow(), stale: "2026-11-01T00:00:00.000Z" },
    );

    await recordTeacherUsage(mailEnv(sent), "u_qa7", sample("openrouter", 0.06));
    expect(sent).toHaveLength(2);
    expect(await pendingThresholds("u_qa7")).toEqual([]);

    await recordTeacherUsage(mailEnv(sent), "u_qa7", sample("openrouter", 0.01));
    expect(sent).toHaveLength(2);
    expect(await alertedThresholds("u_qa7")).toEqual([60]);
  });

  it("leaves a pending claim alone while its lease is live", async () => {
    const sent: SentEmail[] = [];
    await seedTeacher("u_qa8", 0.1, "qa8@example.com");
    await run(
      env.DB,
      `INSERT INTO teacher_quota_alerts (user_id, provider_id, window, threshold, claimed_at)
       VALUES ($uid, 'openrouter', $win, 60, $now)`,
      { uid: "u_qa8", win: currentWindow(), now: new Date().toISOString() },
    );

    await recordTeacherUsage(mailEnv(sent), "u_qa8", sample("openrouter", 0.06));
    expect(sent).toHaveLength(0);
    expect(await pendingThresholds("u_qa8")).toEqual([60]);
  });

  it("a fresh pending claim costs zero quota-alert writes per request", async () => {
    await seedTeacher("u_qa15", 0.1, "qa15@example.com");
    const { SEND_EMAIL: _omitted, ...withoutBinding } = env;
    await recordTeacherUsage(withoutBinding, "u_qa15", sample("openrouter", 0.06));
    expect(await pendingThresholds("u_qa15")).toEqual([60]);

    let quotaWrites = 0;
    const countingDb = new Proxy(env.DB, {
      get(target, prop) {
        if (prop === "prepare") {
          return (sql: string) => {
            if (/^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(sql) && sql.includes("quota_alerts")) quotaWrites += 1;
            return target.prepare(sql);
          };
        }
        const value = Reflect.get(target, prop, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });

    await recordTeacherUsage({ ...env, DB: countingDb }, "u_qa15", sample("openrouter", 0.01));
    expect(quotaWrites).toBe(0);
    expect(await pendingThresholds("u_qa15")).toEqual([60]);
  });

  it("re-arms an orphaned claim when the retry announce fails", async () => {
    await seedTeacher("u_qa9", 0.1, "qa9@example.com");
    await run(
      env.DB,
      `INSERT INTO teacher_quota_alerts (user_id, provider_id, window, threshold, claimed_at)
       VALUES ($uid, 'openrouter', $win, 60, $stale)`,
      { uid: "u_qa9", win: currentWindow(), stale: "2026-11-01T00:00:00.000Z" },
    );
    const failing = mailEnv([]);
    failing.SEND_EMAIL = {
      send: async () => {
        throw new Error("E_RATE_LIMIT_EXCEEDED");
      },
    };

    await expect(recordTeacherUsage(failing, "u_qa9", sample("openrouter", 0.06))).resolves.toBeUndefined();
    expect(await alertedThresholds("u_qa9")).toEqual([]);

    const sent: SentEmail[] = [];
    await recordTeacherUsage(mailEnv(sent), "u_qa9", sample("openrouter", 0.01));
    expect(await alertedThresholds("u_qa9")).toEqual([60]);
    expect(sent).toHaveLength(2);
  });

  it("a teacher with no email and no admin alert address parks the claim as undeliverable, not sent (#591)", async () => {
    await seedTeacher("u_qa10", 0.1, null);
    const noRecipientEnv: Env = { ...mailEnv([]), ADMIN_ALERT_EMAIL: undefined };

    await expect(recordTeacherUsage(noRecipientEnv, "u_qa10", sample("openrouter", 0.06))).resolves.toBeUndefined();
    expect(await pendingThresholds("u_qa10")).toEqual([60]);
  });

  it("concurrent recorders cross every threshold but announce each one exactly once", async () => {
    await seedTeacher("u_qa11", 0.1, "qa11@example.com");
    const sent: SentEmail[] = [];
    await Promise.all([
      recordTeacherUsage(mailEnv(sent), "u_qa11", sample("openrouter", 0.06)),
      recordTeacherUsage(mailEnv(sent), "u_qa11", sample("openrouter", 0.06)),
    ]);

    expect(await alertedThresholds("u_qa11")).toEqual(THRESHOLDS);
    expect(sent.filter((message) => message.subject.includes("60%"))).toHaveLength(2);
    expect(sent.filter((message) => message.subject.includes("80%"))).toHaveLength(2);
    expect(sent.filter((message) => message.subject.includes("100%"))).toHaveLength(2);
  });

  it("concurrent spends may briefly overshoot the quota window (documented loose cap): usage rows are never lost", async () => {
    await seedTeacher("u_qa12", 0.1, "qa12@example.com");
    await Promise.all([
      recordTeacherUsage(mailEnv([]), "u_qa12", sample("openrouter", 0.06)),
      recordTeacherUsage(mailEnv([]), "u_qa12", sample("openrouter", 0.06)),
    ]);

    expect(await monthSpend("u_qa12")).toBeCloseTo(0.12, 6);
  });

  it("a late failed announce cannot delete a claim stolen mid-send; the new owner's sent state survives", async () => {
    await seedTeacher("u_qa13", 0.1, "qa13@example.com");
    let stolen = false;
    const racing: Env = {
      ...mailEnv([]),
      SEND_EMAIL: {
        send: async () => {
          if (!stolen) {
            stolen = true;
            await run(
              env.DB,
              "UPDATE teacher_quota_alerts SET claimed_at = '2026-11-01T00:00:00.000Z' WHERE user_id = 'u_qa13'",
            );
            await run(
              env.DB,
              "UPDATE teacher_quota_alerts SET sent_at = '2026-11-01T00:00:00.000Z' WHERE user_id = 'u_qa13'",
            );
          }
          throw new Error("send failed after losing the claim");
        },
      },
    };

    await expect(recordTeacherUsage(racing, "u_qa13", sample("openrouter", 0.06))).resolves.toBeUndefined();
    expect(await alertedThresholds("u_qa13")).toEqual([60]);

    const sent: SentEmail[] = [];
    await recordTeacherUsage(mailEnv(sent), "u_qa13", sample("openrouter", 0.01));
    expect(sent).toHaveLength(0);
  });

  it("a late sent announce cannot overwrite a claim stolen mid-send; the new owner's sent_at wins", async () => {
    await seedTeacher("u_qa14", 0.1, "qa14@example.com");
    let stolen = false;
    const racing: Env = {
      ...mailEnv([]),
      SEND_EMAIL: {
        send: async () => {
          if (!stolen) {
            stolen = true;
            await run(
              env.DB,
              "UPDATE teacher_quota_alerts SET claimed_at = '2026-11-01T00:00:00.000Z' WHERE user_id = 'u_qa14'",
            );
            await run(
              env.DB,
              "UPDATE teacher_quota_alerts SET sent_at = '2026-11-01T00:00:00.000Z' WHERE user_id = 'u_qa14'",
            );
          }
          return { messageId: "m1" };
        },
      },
    };

    await expect(recordTeacherUsage(racing, "u_qa14", sample("openrouter", 0.06))).resolves.toBeUndefined();
    const row = await one<{ sent_at: string; claimed_at: string }>(
      env.DB,
      "SELECT sent_at, claimed_at FROM teacher_quota_alerts WHERE user_id = 'u_qa14' AND threshold = 60",
    );
    expect(row?.sent_at).toEqual("2026-11-01T00:00:00.000Z");
    expect(row?.claimed_at).toEqual("2026-11-01T00:00:00.000Z");

    const sent: SentEmail[] = [];
    await recordTeacherUsage(mailEnv(sent), "u_qa14", sample("openrouter", 0.01));
    expect(sent).toHaveLength(0);
  });
});

describe("admin usage recording and quota alerts (#354)", () => {
  async function seedAdminKey(id: string, provider: string, quota: number | null): Promise<void> {
    await run(
      env.DB,
      `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd)
       VALUES ($id, $provider, 'enc', 'zzzz', 0, '2026-11-21T00:00:00.000Z', $quota)`,
      { id, provider, quota },
    );
  }

  async function adminAlertedThresholds(id: string): Promise<number[]> {
    const rows = await all<{ threshold: number }>(
      env.DB,
      "SELECT threshold FROM admin_quota_alerts WHERE admin_key_id = $id ORDER BY threshold",
      { id },
    );
    return rows.map((row) => row.threshold);
  }

  it("records usage for the admin key's provider and ignores unknown keys", async () => {
    await seedAdminKey("ak_rec", "openrouter", null);
    await recordAdminUsage(env, "ak_rec", sample("openrouter", 0.004));
    await recordAdminUsage(env, "ak_missing", sample("openrouter", 9));

    const rows = await all<{ provider_id: string; model: string; input_tokens: number; cost_usd: number }>(
      env.DB,
      "SELECT provider_id, model, input_tokens, cost_usd FROM admin_key_usage WHERE admin_key_id = 'ak_rec'",
    );
    expect(rows).toEqual([
      { provider_id: "openrouter", model: "z-ai/glm-5.3-flash", input_tokens: 10, cost_usd: 0.004 },
    ]);
    expect(await adminAlertedThresholds("ak_rec")).toEqual([]);
  });

  it("crossing thresholds emails only the admin alert address, once per window", async () => {
    const sent: SentEmail[] = [];
    await seedAdminKey("ak_q1", "zhipu", 0.1);

    await recordAdminUsage(mailEnv(sent), "ak_q1", sample("zhipu", 0.06));
    expect(await adminAlertedThresholds("ak_q1")).toEqual([60]);
    expect(sent).toHaveLength(1);
    expect(sent.map((message) => message.to)).toEqual(["admin@socrates.g36maid.dev"]);

    await recordAdminUsage(mailEnv(sent), "ak_q1", sample("zhipu", 0.02));
    expect(await adminAlertedThresholds("ak_q1")).toEqual([60, 80]);
    expect(sent).toHaveLength(2);

    await recordAdminUsage(mailEnv(sent), "ak_q1", sample("zhipu", 0.02));
    expect(await adminAlertedThresholds("ak_q1")).toEqual(THRESHOLDS);
    expect(sent).toHaveLength(3);

    await recordAdminUsage(mailEnv(sent), "ak_q1", sample("zhipu", 0.02));
    expect(sent).toHaveLength(3);
  });

  it("binding absence parks the admin claim as unsent undeliverable; a later configured send completes it (#591)", async () => {
    await seedAdminKey("ak_q2", "deepseek", 0.1);
    const { SEND_EMAIL: _omitted, ...withoutBinding } = env;

    await expect(recordAdminUsage(withoutBinding, "ak_q2", sample("deepseek", 0.06))).resolves.toBeUndefined();
    expect(await adminAlertedThresholds("ak_q2")).toEqual([60]);
    const pending = await all<{ threshold: number }>(
      env.DB,
      "SELECT threshold FROM admin_quota_alerts WHERE admin_key_id = 'ak_q2' AND sent_at IS NULL ORDER BY threshold",
    );
    expect(pending.map((row) => row.threshold)).toEqual([60]);

    await run(
      env.DB,
      "UPDATE admin_quota_alerts SET claimed_at = '2026-11-01T00:00:00.000Z' WHERE admin_key_id = 'ak_q2'",
    );
    const sent: SentEmail[] = [];
    await recordAdminUsage(mailEnv(sent), "ak_q2", sample("deepseek", 0.01));
    expect(await adminAlertedThresholds("ak_q2")).toEqual([60]);
    expect(sent).toHaveLength(1);
  });

  it("re-arms the threshold when the send fails", async () => {
    await seedAdminKey("ak_q3", "groq", 0.1);
    const failing = mailEnv([]);
    failing.SEND_EMAIL = {
      send: async () => {
        throw new Error("E_RATE_LIMIT_EXCEEDED");
      },
    };

    await expect(recordAdminUsage(failing, "ak_q3", sample("groq", 0.06))).resolves.toBeUndefined();
    expect(await adminAlertedThresholds("ak_q3")).toEqual([]);

    const sent: SentEmail[] = [];
    await recordAdminUsage(mailEnv(sent), "ak_q3", sample("groq", 0.01));
    expect(await adminAlertedThresholds("ak_q3")).toEqual([60]);
    expect(sent).toHaveLength(1);
  });

  it("retries an orphaned pending claim once its lease expires", async () => {
    const sent: SentEmail[] = [];
    await seedAdminKey("ak_q4", "mistral", 0.1);
    await run(
      env.DB,
      `INSERT INTO admin_quota_alerts (admin_key_id, window, threshold, claimed_at)
       VALUES ($id, $win, 60, $stale)`,
      { id: "ak_q4", win: currentWindow(), stale: "2026-11-01T00:00:00.000Z" },
    );

    await recordAdminUsage(mailEnv(sent), "ak_q4", sample("mistral", 0.06));
    expect(sent).toHaveLength(1);
    expect(await adminAlertedThresholds("ak_q4")).toEqual([60]);
  });

  it("persists cache read/write and reasoning token splits from the pi usage sample (#474)", async () => {
    await seedTeacher("u_qa16", null, "qa16@example.com");
    await recordTeacherUsage(env, "u_qa16", {
      provider: "openrouter",
      model: "anthropic/claude-opus-4.7",
      usage: {
        input: 100,
        output: 40,
        cacheRead: 900,
        cacheWrite: 300,
        cacheWrite1h: 100,
        reasoning: 12,
        totalTokens: 1340,
        cost: { input: 0.003, output: 0.002, cacheRead: 0.0009, cacheWrite: 0.0012, total: 0.0071 },
      },
    });

    const row = await one<{
      input_tokens: number;
      output_tokens: number;
      total_tokens: number;
      cost_usd: number;
      cache_read: number;
      cache_write: number;
      reasoning: number;
    }>(
      env.DB,
      "SELECT input_tokens, output_tokens, total_tokens, cost_usd, cache_read, cache_write, reasoning FROM teacher_key_usage WHERE user_id = 'u_qa16'",
    );
    expect(row).toEqual({
      input_tokens: 100,
      output_tokens: 40,
      total_tokens: 1340,
      cost_usd: 0.0071,
      cache_read: 900,
      cache_write: 300,
      reasoning: 12,
    });
  });

  it("persists the same splits for admin keys and leaves reasoning nullable when the provider omits it (#474)", async () => {
    await seedAdminKey("ak_cache", "openrouter-cache", null);
    await recordAdminUsage(env, "ak_cache", {
      provider: "openrouter",
      model: "anthropic/claude-opus-4.7",
      usage: {
        input: 50,
        output: 20,
        cacheRead: 600,
        cacheWrite: 0,
        totalTokens: 670,
        cost: { input: 0.001, output: 0.001, cacheRead: 0.0006, cacheWrite: 0, total: 0.0026 },
      },
    });

    const row = await one<{
      cache_read: number;
      cache_write: number;
      reasoning: number | null;
    }>(env.DB, "SELECT cache_read, cache_write, reasoning FROM admin_key_usage WHERE admin_key_id = 'ak_cache'");
    expect(row).toEqual({ cache_read: 600, cache_write: 0, reasoning: null });
  });

  it("records a sample without a pi cost object as cost NULL, not zero (#474)", async () => {
    await seedTeacher("u_qa17", null, "qa17@example.com");
    const unpricedUsage: UsageSample["usage"] = {
      input: 10,
      output: 5,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 15,
    };
    await recordTeacherUsage(env, "u_qa17", {
      provider: "openrouter",
      model: "@cf/zai-org/glm-5.3",
      usage: unpricedUsage,
    });

    const row = await one<{ cost_usd: number | null }>(
      env.DB,
      "SELECT cost_usd FROM teacher_key_usage WHERE user_id = 'u_qa17'",
    );
    expect(row).toEqual({ cost_usd: null });
    expect(await monthSpend("u_qa17")).toBe(0);
  });
});

describe("#476 quota alerts follow the configured window", () => {
  const PINNED_NOW = "2026-11-18T12:00:00.000Z";
  const daysBeforePinned = (days: number): string => new Date(Date.parse(PINNED_NOW) - days * 86_400_000).toISOString();

  async function seedWindowedAdminKey(id: string, provider: string, quota: number, window: string): Promise<void> {
    await run(
      env.DB,
      `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd, quota_window)
       VALUES ($id, $provider, 'enc', 'zzzz', 0, '2026-11-21T00:00:00.000Z', $quota, $win)`,
      { id, provider, quota, win: window },
    );
  }

  async function alertedWindows(id: string): Promise<Array<{ window: string; threshold: number }>> {
    const rows = await all<{ window: string; threshold: number }>(
      env.DB,
      "SELECT window, threshold FROM admin_quota_alerts WHERE admin_key_id = $id ORDER BY window, threshold",
      { id },
    );
    return rows;
  }

  it("a rolling 7d meter only sums the last 7 days and claims under the rolling label", async () => {
    pinnedClock(PINNED_NOW);
    await seedWindowedAdminKey("ak_476_roll", "prov-476r", 0.3, "rolling7d");
    const inMonthOutOfWindow = daysBeforePinned(8);
    const inRollingOutOfWeek = daysBeforePinned(6);
    await run(
      env.DB,
      `INSERT INTO admin_key_usage (admin_key_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, created_at)
       VALUES ('ak_476_roll', 'prov-476r', 'z-ai/glm-5.3-flash', 1, 1, 2, 0.11, 0, $old),
              ('ak_476_roll', 'prov-476r', 'z-ai/glm-5.3-flash', 1, 1, 2, 0.11, 0, $mid)`,
      { old: inMonthOutOfWindow, mid: inRollingOutOfWeek },
    );

    const sent: SentEmail[] = [];
    await recordAdminUsage(mailEnv(sent), "ak_476_roll", sample("prov-476r", 0.11));

    const label = quotaWindowOf("rolling7d").label;
    expect(await alertedWindows("ak_476_roll")).toEqual([{ threshold: 60, window: label }]);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.text).toContain("約 $0.22");
    expect(sent[0]?.text).toContain("近 7 天");
    expect(sent[0]?.text).not.toContain("本月");
  });

  it("a weekly meter only sums the current ISO week and claims under the week label", async () => {
    pinnedClock(PINNED_NOW);
    await seedWindowedAdminKey("ak_476_week", "prov-476w", 0.15, "weekly");
    const outsideWeek = new Date(Date.parse(quotaWindowOf("weekly").start) - 2 * 86_400_000).toISOString();
    await run(
      env.DB,
      `INSERT INTO admin_key_usage (admin_key_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, created_at)
       VALUES ('ak_476_week', 'prov-476w', 'z-ai/glm-5.3-flash', 1, 1, 2, 0.11, 0, $at)`,
      { at: outsideWeek },
    );

    const sent: SentEmail[] = [];
    await recordAdminUsage(mailEnv(sent), "ak_476_week", sample("prov-476w", 0.11));

    const label = quotaWindowOf("weekly").label;
    expect(await alertedWindows("ak_476_week")).toEqual([{ threshold: 60, window: label }]);
    expect(sent[0]?.text).toContain("約 $0.11");
    expect(sent[0]?.text).toContain("本週");
    expect(sent[0]?.text).not.toContain("本月");
  });

  it("teacher alerts follow the teacher key's window too", async () => {
    pinnedClock(PINNED_NOW);
    await seedTeacher("u_476w", 0.3, null);
    await run(env.DB, "UPDATE teacher_keys SET quota_window = 'rolling7d' WHERE user_id = 'u_476w'");
    const inMonthOutOfWindow = daysBeforePinned(9);
    const inRollingOutOfWeek = daysBeforePinned(6);
    await run(
      env.DB,
      `INSERT INTO teacher_key_usage (user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, created_at)
       VALUES ('u_476w', 'openrouter', 'z-ai/glm-5.3-flash', 1, 1, 2, 0.11, 0, $old),
              ('u_476w', 'openrouter', 'z-ai/glm-5.3-flash', 1, 1, 2, 0.11, 0, $mid)`,
      { old: inMonthOutOfWindow, mid: inRollingOutOfWeek },
    );

    const sent: SentEmail[] = [];
    await recordTeacherUsage(mailEnv(sent), "u_476w", sample("openrouter", 0.11));

    const rows = await all<{ window: string; threshold: number }>(
      env.DB,
      "SELECT window, threshold FROM teacher_quota_alerts WHERE user_id = 'u_476w'",
    );
    expect(rows).toEqual([{ threshold: 60, window: quotaWindowOf("rolling7d").label }]);
    expect(sent[0]?.text).toContain("約 $0.22");
    expect(sent[0]?.text).toContain("近 7 天");
    expect(sent[0]?.text).not.toContain("本月");
  });
});
