import type {
  BackgroundTask,
  BackgroundTaskErrorCode,
  BackgroundTaskStatus,
  ReportBackgroundTaskStage,
  ReportFailureCode,
  TopicGenerationBackgroundTaskStage,
} from "@socrates/contract";
import type { Locale, MessageKey } from "@/i18n";

export const BACKGROUND_TASK_STATUS_KEYS = {
  pending: "bg_task_status_pending",
  running: "bg_task_status_running",
  ready: "bg_task_status_ready",
  failed: "bg_task_status_failed",
} as const satisfies Record<BackgroundTaskStatus, MessageKey>;

export const REPORT_STAGE_KEYS = {
  queued: "bg_task_stage_queued",
  preparing: "bg_task_stage_preparing",
  analyzing: "bg_task_stage_analyzing",
  synthesizing: "bg_task_stage_synthesizing",
  completed: "bg_task_stage_completed",
  failed: "bg_task_stage_failed",
} as const satisfies Record<ReportBackgroundTaskStage, MessageKey>;

export const TOPIC_STAGE_KEYS = {
  queued: "bg_task_stage_queued",
  generating: "bg_task_stage_generating",
  completed: "bg_task_stage_completed",
  failed: "bg_task_stage_failed",
} as const satisfies Record<TopicGenerationBackgroundTaskStage, MessageKey>;

export const BACKGROUND_TASK_ERROR_REASON_KEYS = {
  generation_failed: "bg_task_error_generation_failed",
  generation_timeout: "bg_task_error_generation_timeout",
  corrupted_report: "bg_task_error_corrupted_report",
  llm_unavailable: "bg_task_error_llm_unavailable",
} as const satisfies Record<BackgroundTaskErrorCode, MessageKey>;

export const BACKGROUND_TASK_ERROR_ACTION_KEYS = {
  generation_failed: "bg_task_error_action_generation_failed",
  generation_timeout: "bg_task_error_action_generation_timeout",
  corrupted_report: "bg_task_error_action_corrupted_report",
  llm_unavailable: "bg_task_error_action_llm_unavailable",
} as const satisfies Record<BackgroundTaskErrorCode, MessageKey>;

export const REPORT_FAILURE_REASON_KEYS = {
  generation_failed: "report_failed_other",
  generation_timeout: "report_failed_timeout",
  corrupted_report: "report_failed_corrupted",
} as const satisfies Record<ReportFailureCode, MessageKey>;

export const BACKGROUND_TASK_STATUS_TONES = {
  pending: "border-line-strong bg-paper-deep text-ink-soft",
  running: "border-ember bg-ember-wash text-ember",
  ready: "border-moss bg-paper text-moss",
  failed: "border-flag bg-flag-wash text-flag",
} as const satisfies Record<BackgroundTaskStatus, string>;

export function stageKeyOf(task: BackgroundTask): MessageKey {
  if (task.kind === "report_generation") return REPORT_STAGE_KEYS[task.stage];
  return TOPIC_STAGE_KEYS[task.stage];
}

export function formatTaskUpdatedAt(locale: Locale, iso: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}
