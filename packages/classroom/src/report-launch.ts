import { nowIso } from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";
import type { ClassroomEnv, ReportWorkflowParams } from "./env";
import { ReportAxesPlanSchema } from "./report-submit";
import { beginReportRetry, beginReportRun, failReportLaunch } from "./report-store";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";

export function reportInstanceId(activityId: string, episode: number): string {
  return `${activityId}-${episode}`;
}

async function launchEpisode(
  env: Pick<ClassroomEnv, "DB" | "REPORT_WORKFLOW">,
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
  } catch (error) {
    const reclaim = await reclaimAbandonedRun(env.DB, activityId, episode);
    if (reclaim === "reclaimed") throw new Error("report_launch_failed");
    if (reclaim === "reclaim_failed") throw error;
  }
}

async function reclaimAbandonedRun(
  db: Db,
  activityId: string,
  episode: number,
): Promise<"reclaimed" | "live" | "reclaim_failed"> {
  try {
    return (await failReportLaunch(db, activityId, episode, nowIso())) ? "reclaimed" : "live";
  } catch (error) {
    console.error("[report] abandoned run reclaim failed", error instanceof Error ? error.name : typeof error);
    return "reclaim_failed";
  }
}

export async function startReport(
  env: Pick<ClassroomEnv, "DB" | "REPORT_WORKFLOW">,
  input: { activityId: string; axes?: unknown },
): Promise<"started" | "ready"> {
  const axes = input.axes === undefined ? undefined : ReportAxesPlanSchema.parse(input.axes);
  const begun = await beginReportRun(env.DB, input.activityId, nowIso());
  if (begun.status === "already_ready") return "ready";
  await launchEpisode(env, input.activityId, begun.episode, axes);
  return "started";
}

export async function retryReport(
  env: Pick<ClassroomEnv, "DB" | "REPORT_WORKFLOW">,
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
