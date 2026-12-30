import { cn } from "@/components/ui";
import { useT } from "@/i18n";

export type ReportProgressStatus = "pending" | "generating";

export function reportProgressValue(status: ReportProgressStatus, progress?: number | null): number {
  if (status === "pending") return 0;
  if (typeof progress !== "number" || !Number.isFinite(progress)) return 0;
  return Math.max(0, Math.min(100, Math.round(progress)));
}

export function ReportProgressBar({
  status,
  progress,
  className,
}: {
  status: ReportProgressStatus;
  progress?: number | null;
  className?: string;
}) {
  const t = useT();
  const pending = status === "pending";
  const value = reportProgressValue(status, progress);
  const label = pending ? t("report_progress_pending") : t("report_progress", { n: value });

  return (
    <div className={cn("flex min-w-0 flex-col gap-inline", className)}>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pending ? undefined : value}
        aria-label={label}
        className="h-1.5 overflow-hidden rounded-full bg-paper-deep"
      >
        {pending ? (
          <div className="report-progress-pending-fill h-full rounded-full bg-ember" />
        ) : (
          <div
            className="h-full rounded-full bg-ember transition-[width] duration-500 ease-out motion-reduce:transition-none"
            style={{ width: `${value}%` }}
          />
        )}
      </div>
      <p className={cn("text-[12.5px] wrap-anywhere", pending ? "text-ink-soft" : "tabular-nums text-ink-faint")}>
        {label}
      </p>
    </div>
  );
}
