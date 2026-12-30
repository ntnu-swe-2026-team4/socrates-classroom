import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { SoloReportContentSchema } from "@socrates/contract";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { one, run } from "@socrates/lib/d1";
import {
  beginSoloReport,
  completeSoloReport,
  failSoloReport,
  findSoloReport,
  markSoloReportGenerating,
  saveSoloReportDraft,
} from "@socrates/classroom/solo-report/store";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";

const AT = "2026-12-29T00:00:00.000Z";
const USER_ID = "u_solo_report";

const CONTENT = { sufficient: false as const };

async function thread(id: string): Promise<string> {
  await run(
    env.DB,
    "INSERT INTO solo_threads (id, user_id, title, created_at, updated_at) VALUES ($id, $uid, '', $at, $at)",
    { id, uid: USER_ID, at: AT },
  );
  return id;
}

function later(ms: number): string {
  return new Date(Date.parse(AT) + ms).toISOString();
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, inject("d1Migrations"));
  await run(
    env.DB,
    `INSERT INTO users (id, name, email, password_hash, lang, created_at)
     VALUES ($id, '單人', 'solo-report@example.com', 'x', 'zh', $at)`,
    { id: USER_ID, at: AT },
  );
});

describe("solo report store (#1021)", () => {
  it("has no report until one is requested", async () => {
    expect(await findSoloReport(env.DB, await thread("solo_none"))).toBeNull();
  });

  it("runs from pending to ready and then refuses to regenerate", async () => {
    const id = await thread("solo_ready");
    expect(await beginSoloReport(env.DB, id, AT)).toEqual({ status: "started", episode: 1 });
    expect(await beginSoloReport(env.DB, id, AT)).toEqual({ status: "unchanged" });
    expect(await markSoloReportGenerating(env.DB, id, 1, AT)).toBe(true);
    expect(await findSoloReport(env.DB, id)).toEqual({ status: "generating" });
    expect(await completeSoloReport(env.DB, id, 1, CONTENT, AT)).toBe(true);
    expect(await findSoloReport(env.DB, id)).toEqual({ status: "ready", content: CONTENT });
    expect(await beginSoloReport(env.DB, id, later(gatewayConfig.report.runTimeoutMs * 2))).toEqual({
      status: "unchanged",
    });
  });

  it("shows the first batch while the rest is still generating", async () => {
    const id = await thread("solo_draft");
    const draft = {
      sufficient: true as const,
      question: "該不該講",
      settledTurn: 1,
      framing: null,
      journey: [],
      reasons: [],
      openQuestions: [],
    };
    await beginSoloReport(env.DB, id, AT);
    await markSoloReportGenerating(env.DB, id, 1, AT);
    await saveSoloReportDraft(env.DB, id, 1, draft);
    expect(await findSoloReport(env.DB, id)).toEqual({ status: "generating", draft });
    await failSoloReport(env.DB, id, 1, "generation_failed", AT);
    await beginSoloReport(env.DB, id, AT);
    expect(await findSoloReport(env.DB, id)).toEqual({ status: "pending" });
  });

  it("retries a failed run and ignores writes from the old episode", async () => {
    const id = await thread("solo_retry");
    await beginSoloReport(env.DB, id, AT);
    expect(await failSoloReport(env.DB, id, 1, "generation_failed", AT)).toBe(true);
    expect(await findSoloReport(env.DB, id)).toEqual({ status: "failed", failureCode: "generation_failed" });
    expect(await beginSoloReport(env.DB, id, AT)).toEqual({ status: "started", episode: 2 });
    expect(await completeSoloReport(env.DB, id, 1, CONTENT, AT)).toBe(false);
    expect(await findSoloReport(env.DB, id)).toEqual({ status: "pending" });
  });

  it("lets a run that never finished be started again after the run timeout", async () => {
    const id = await thread("solo_stale");
    await beginSoloReport(env.DB, id, AT);
    expect(await beginSoloReport(env.DB, id, later(gatewayConfig.report.runTimeoutMs))).toEqual({
      status: "started",
      episode: 2,
    });
  });

  it("keeps the indicators of a finished report and reads rows saved without an envelope", async () => {
    const id = await thread("solo_full");
    const content = SoloReportContentSchema.parse({
      sufficient: true,
      question: "該不該講",
      settledTurn: 1,
      framing: null,
      journey: [],
      reasons: [],
      openQuestions: [],
      indicators: Object.fromEntries(
        ["c1", "c2", "s1", "s2", "a1", "a2"].map((code) => [code, { level: 0, turns: [], evidence: "" }]),
      ),
    });
    await beginSoloReport(env.DB, id, AT);
    await completeSoloReport(env.DB, id, 1, content, AT);
    expect(await findSoloReport(env.DB, id)).toEqual({ status: "ready", content });
    await run(env.DB, "UPDATE solo_reports SET content = $content WHERE thread_id = $id", {
      id,
      content: JSON.stringify(content),
    });
    expect(await findSoloReport(env.DB, id)).toEqual({ status: "ready", content });
  });

  it("reports unreadable content as corrupted", async () => {
    const id = await thread("solo_corrupt");
    await beginSoloReport(env.DB, id, AT);
    await run(env.DB, "UPDATE solo_reports SET status = 'ready', content = '{' WHERE thread_id = $id", { id });
    expect(await findSoloReport(env.DB, id)).toEqual({ status: "failed", failureCode: "corrupted_report" });
  });

  it("removes the report together with its thread", async () => {
    const id = await thread("solo_delete");
    await beginSoloReport(env.DB, id, AT);
    await run(env.DB, "DELETE FROM solo_threads WHERE id = $id", { id });
    expect(await one(env.DB, "SELECT thread_id FROM solo_reports WHERE thread_id = $id", { id })).toBeNull();
  });
});
