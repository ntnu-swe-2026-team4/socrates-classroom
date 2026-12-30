import type { Lang } from "@socrates/contract";
import { nowIso } from "@socrates/lib";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import type { ClassroomPorts } from "../orpc/ports";
import { beginSoloReport, failSoloReport } from "./store";

export async function launchSoloReport(
  { db, llm }: ClassroomPorts,
  userId: string,
  threadId: string,
  lang: Lang,
): Promise<void> {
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
