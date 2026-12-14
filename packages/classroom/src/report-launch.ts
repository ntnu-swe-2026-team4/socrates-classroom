import { nowIso } from "@socrates/lib";
import type { ClassroomEnv, ReportWorkflowParams } from "./env";
import { ReportAxesPlanSchema } from "./report-submit";
import { beginReportRun, failPendingReport } from "./report-store";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";

export function reportInstanceId(activityId: string, episode: number): string {
  return `${activityId}-${episode}`;
}

export async function startReport(
  env: ClassroomEnv,
  input: { activityId: string; axes?: unknown },
): Promise<"started" | "ready"> {
  const axes = input.axes === undefined ? undefined : ReportAxesPlanSchema.parse(input.axes);
  const begun = await beginReportRun(env.DB, input.activityId, nowIso());
  if (begun.status === "already_ready") return "ready";
  if (begun.episode > 1 && env.REPORT_WORKFLOW.get) {
    try {
      const previous = await env.REPORT_WORKFLOW.get(reportInstanceId(input.activityId, begun.episode - 1));
      await previous.terminate();
    } catch {}
  }
  const params: ReportWorkflowParams = {
    activityId: input.activityId,
    episode: begun.episode,
    deadlineAt: Date.now() + gatewayConfig.report.runTimeoutMs,
    ...(axes ? { axes } : {}),
  };
  try {
    await env.REPORT_WORKFLOW.create({ id: reportInstanceId(input.activityId, begun.episode), params });
  } catch (error) {
    await failPendingReport(env.DB, input.activityId, begun.episode, nowIso());
    throw error;
  }
  return "started";
}
