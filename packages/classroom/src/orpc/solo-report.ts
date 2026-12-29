import type { Lang, SoloReportState } from "@socrates/contract";
import { fail, nowIso, one } from "@socrates/lib";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { beginSoloReport, failSoloReport, findSoloReport } from "../solo-report/store";
import { type ClassroomContext, type ClassroomImplementer, requireUserOf } from "./ports";

const FAILURE_CODES = ["generation_failed", "generation_timeout", "corrupted_report"] as const;

async function ownedThread(context: ClassroomContext, threadId: string): Promise<{ userId: string }> {
  const user = requireUserOf(context);
  const row = await one<{ id: string }>(
    context.classroomPorts.db,
    "SELECT id FROM solo_threads WHERE id = $id AND user_id = $uid",
    { id: threadId, uid: user.id },
  );
  if (!row) fail(404, "not_found");
  return { userId: user.id };
}

function reviewSourceOf(context: ClassroomContext, userId: string, threadId: string) {
  return context.classroomPorts.llm.SoloChat.getByName(`${userId}:${threadId}`).reviewSource();
}

async function stateOf(context: ClassroomContext, userId: string, threadId: string): Promise<SoloReportState> {
  const record = await findSoloReport(context.classroomPorts.db, threadId);
  if (!record) return { status: "none" };
  if (record.status === "failed") {
    const code = FAILURE_CODES.find((candidate) => candidate === record.failureCode) ?? "generation_failed";
    return { status: "failed", error: { code } };
  }
  if (record.status !== "ready") return { status: record.status };
  const { messages } = await reviewSourceOf(context, userId, threadId);
  const lines = messages.filter((message) => message.role === "user").map(({ turn, text }) => ({ turn, text }));
  return { status: "ready", content: record.content, lines };
}

async function launch(context: ClassroomContext, userId: string, threadId: string, lang: Lang): Promise<void> {
  const { db, llm } = context.classroomPorts;
  const begun = await beginSoloReport(db, threadId, nowIso());
  if (begun.status === "unchanged") return;
  try {
    await llm.SOLO_REPORT_WORKFLOW.create({
      id: `${threadId}-${begun.episode}`,
      params: {
        threadId,
        userId,
        episode: begun.episode,
        lang,
        deadlineAt: Date.now() + gatewayConfig.report.runTimeoutMs,
      },
    });
  } catch (error) {
    console.error("[solo-report] launch failed", error instanceof Error ? error.name : typeof error);
    await failSoloReport(db, threadId, begun.episode, "generation_failed", nowIso());
  }
}

export function registerSoloReport(implementer: ClassroomImplementer) {
  const get = implementer.soloReport.get.handler(async ({ input, context }) => {
    const { userId } = await ownedThread(context, input.id);
    return stateOf(context, userId, input.id);
  });

  const create = implementer.soloReport.create.handler(async ({ input, context }) => {
    const { userId } = await ownedThread(context, input.id);
    const { concluded } = await reviewSourceOf(context, userId, input.id);
    if (!concluded) fail(409, "conflict");
    await launch(context, userId, input.id, context.lang);
    return stateOf(context, userId, input.id);
  });

  return { get, create };
}
