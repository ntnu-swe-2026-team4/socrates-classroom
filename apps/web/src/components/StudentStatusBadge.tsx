import type { ActivitySelfStatus } from "@socrates/contract";
import { CircleCheck, Flag, Hourglass, MessageCircle, MicOff, RefreshCw, type LucideIcon } from "lucide-react";
import { cn } from "@/components/ui";
import { useT } from "@/i18n";
import {
  STUDENT_STATUS_BUCKET_LABEL_KEYS,
  STUDENT_STATUS_BUCKET_LEGEND_KEYS,
  type StudentStatusBucket,
  studentStatusBucketOfSelf,
} from "@/lib/studentStatus";

const STATUS_ICON: Record<StudentStatusBucket, LucideIcon> = {
  not_started: MicOff,
  active: MessageCircle,
  idle: Hourglass,
  proposed: Flag,
  concluded: CircleCheck,
  unknown: RefreshCw,
};

const STATUS_STYLE: Record<StudentStatusBucket, string> = {
  not_started: "border-line bg-paper-deep text-ink-soft",
  active: "border-moss bg-moss-wash font-semibold text-moss",
  idle: "border-line-strong bg-paper-deep text-ink-soft",
  proposed: "border-ember bg-ember-wash font-semibold text-ember",
  concluded: "border-line-strong bg-paper-deep font-semibold text-ink",
  unknown: "border-line bg-paper-deep text-ink-faint",
};

export function StudentStatusBadge({ status }: { status: ActivitySelfStatus }) {
  const t = useT();
  const bucket = studentStatusBucketOfSelf(status);
  const legendKey = STUDENT_STATUS_BUCKET_LEGEND_KEYS[bucket];
  const legend =
    legendKey === "live_legend_active" || legendKey === "live_legend_idle"
      ? t(legendKey, { minutes: status.idleTimeoutMinutes })
      : t(legendKey);
  const label = t(STUDENT_STATUS_BUCKET_LABEL_KEYS[bucket]);
  const Icon = STATUS_ICON[bucket];
  return (
    <span
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-label={`${t("dlg_status_label")}: ${label}`}
      title={legend}
      data-student-status={bucket}
      className={cn(
        "inline-flex min-h-6 max-w-full shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] leading-5",
        STATUS_STYLE[bucket],
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">{t("dlg_status_label")}</span>
      <span className="min-w-0 truncate">{label}</span>
    </span>
  );
}
