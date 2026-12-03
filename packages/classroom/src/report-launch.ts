import { nowIso } from "@socrates/lib";
import type { ClassroomEnv, ReportWorkflowParams } from "./env";
import { ReportAxesPlanSchema } from "./report-submit";
import { beginReportRun } from "./report-store";

// Workflow instance ids allow only [A-Za-z0-9_-]; activity ids are hex, so a
// dash separator is unambiguous and the episode is never parsed back out.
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
  const params: ReportWorkflowParams = {
    activityId: input.activityId,
    episode: begun.episode,
    ...(axes ? { axes } : {}),
  };
  await env.REPORT_WORKFLOW.create({ id: reportInstanceId(input.activityId, begun.episode), params });
  return "started";
}
