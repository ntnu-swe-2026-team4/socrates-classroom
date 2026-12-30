import type { ActivitySelfStatus, ConclusionKind, StudentLive } from "@socrates/contract";
import type { MessageKey } from "@/i18n";

export const STUDENT_STATUS_LABEL_KEYS = {
  not_started: "live_status_silent",
  idle: "live_status_idle",
  active: "live_status_active",
  concluded: "live_status_concluded",
  unknown: "live_status_unknown",
} as const satisfies Record<StudentLive["status"], MessageKey>;

export type StudentStatusBucket = StudentLive["status"] | "proposed";

export const STUDENT_STATUS_BUCKET_LABEL_KEYS = {
  ...STUDENT_STATUS_LABEL_KEYS,
  proposed: "live_status_proposed",
} as const satisfies Record<StudentStatusBucket, MessageKey>;

export const STUDENT_STATUS_BUCKET_LEGEND_KEYS = {
  not_started: "live_legend_silent",
  idle: "live_legend_idle",
  active: "live_legend_active",
  proposed: "live_legend_proposed",
  concluded: "live_legend_concluded",
  unknown: "live_legend_unknown",
} as const satisfies Record<StudentStatusBucket, MessageKey>;

export function studentStatusBucketOf(
  status: Pick<StudentLive, "status" | "conclusionProposed">,
  finished = false,
): StudentStatusBucket {
  if (finished || status.status === "concluded") return "concluded";
  if (status.conclusionProposed) return "proposed";
  return status.status;
}

export function studentStatusBucketOfSelf(status: ActivitySelfStatus): StudentStatusBucket {
  return studentStatusBucketOf(status, status.finishedAt !== null);
}

export function studentStatusWithConclusion(
  status: ActivitySelfStatus,
  conclusion: ConclusionKind,
): ActivitySelfStatus {
  if (status.finishedAt !== null || conclusion === "open") return status;
  if (conclusion === "concluded") return status.status === "concluded" ? status : { ...status, status: "concluded" };
  return status.status === "concluded" || status.conclusionProposed ? status : { ...status, conclusionProposed: true };
}
