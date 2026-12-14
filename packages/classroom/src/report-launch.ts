import { nowIso } from "@socrates/lib";
import type { ClassroomEnv, ReportWorkflowParams } from "./env";
import { ReportAxesPlanSchema } from "./report-submit";
import { beginReportRetry, beginReportRun, failReportLaunch } from "./report-store";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";

export function reportInstanceId(activityId: string, episode: number): string {
  return `${activityId}-${episode}`;
}

async function launchEpisode(
  env: ClassroomEnv,
  activityId: string,
  episode: number,
  axes: ReportWorkflowParams["axes"],
): Promise<void> {
  if (episode > 1 && env.REPORT_WORKFLOW.get) {
    try {
      const previous = await env.REPORT_WORKFLOW.get(reportInstanceId(activityId, episode - 1));
      await previous.terminate();
    } catch {}
  }
  const params: ReportWorkflowParams = {
    activityId,
    episode,
    deadlineAt: Date.now() + gatewayConfig.report.runTimeoutMs,
    ...(axes ? { axes } : {}),
  };
  try {
    await env.REPORT_WORKFLOW.create({ id: reportInstanceId(activityId, episode), params });
  } catch {
    if (await failReportLaunch(env.DB, activityId, episode, nowIso())) throw new Error("report_launch_failed");
  }
}

export async function startReport(
  env: ClassroomEnv,
  input: { activityId: string; axes?: unknown },
): Promise<"started" | "ready"> {
  const axes = input.axes === undefined ? undefined : ReportAxesPlanSchema.parse(input.axes);
  const begun = await beginReportRun(env.DB, input.activityId, nowIso());
  if (begun.status === "already_ready") return "ready";
  await launchEpisode(env, input.activityId, begun.episode, axes);
  return "started";
}

export async function retryReport(
  env: ClassroomEnv,
  input: { activityId: string; axes?: unknown },
): Promise<"started" | "generating" | "ready" | "partial"> {
  const axes = input.axes === undefined ? undefined : ReportAxesPlanSchema.parse(input.axes);
  const begun = await beginReportRetry(env.DB, input.activityId, nowIso());
  if (begun.status === "reset") {
    await launchEpisode(env, input.activityId, begun.episode, axes);
    return "started";
  }
  if (begun.current === "pending" || begun.current === "generating") return "generating";
  if (begun.current === "ready" || begun.current === "partial") return begun.current;
  throw new Error("report_retry_unavailable");
}
