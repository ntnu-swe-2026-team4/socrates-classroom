import type { SoloReportState } from "@socrates/contract";
import { fail, one } from "@socrates/lib";
import { excerptsOf } from "../report-mapper";
import { launchSoloReport } from "../solo-report/launch";
import { findSoloReport } from "../solo-report/store";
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
  const { messages } = await reviewSourceOf(context, userId, threadId);
  const spoken = new Set(messages.filter((message) => message.role === "user").map((message) => message.turn));
  if (record.status !== "ready") {
    const running = { status: record.status, turns: spoken.size };
    return record.draft ? { ...running, draft: record.draft, excerpts: excerptsOf(messages, spoken) } : running;
  }
  return { status: "ready", content: record.content, excerpts: excerptsOf(messages, spoken) };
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
    await launchSoloReport(context.classroomPorts, userId, input.id, context.lang);
    return stateOf(context, userId, input.id);
  });

  return { get, create };
}
