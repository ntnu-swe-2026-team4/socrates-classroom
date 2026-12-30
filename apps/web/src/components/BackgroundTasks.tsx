import type { BackgroundTask, BackgroundTaskErrorCode, BackgroundTaskStatus } from "@socrates/contract";
import { backgroundTasksOptions, backgroundTasksScopeOptions } from "@/api/queries";
import { client } from "@/api";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, PageHeader, PageShell, ProgressBar, Spinner, buttonStyles, cn } from "@/components/ui";
import { ReportProgressBar } from "@/components/ReportProgressBar";
import { markBackgroundTasksSeen } from "@/lib/backgroundTasksSeen";
import { type MessageKey, useT } from "@/i18n";

const STATUS_KEYS = {
  pending: "bg_task_status_pending",
  running: "bg_task_status_running",
  ready: "bg_task_status_ready",
  failed: "bg_task_status_failed",
} as const satisfies Record<BackgroundTaskStatus, MessageKey>;

const ERROR_KEYS = {
  generation_failed: "bg_task_error_generation_failed",
  generation_timeout: "bg_task_error_generation_timeout",
  corrupted_report: "bg_task_error_corrupted_report",
  llm_unavailable: "bg_task_error_llm_unavailable",
} as const satisfies Record<BackgroundTaskErrorCode, MessageKey>;

export function BackgroundTasksPage({ userId }: { userId: string }) {
  const t = useT();
  const queryClient = useQueryClient();
  const tasks = useQuery({ ...backgroundTasksOptions(), refetchOnMount: "always" });
  const retry = useMutation({
    mutationFn: (task: BackgroundTask) => client.backgroundTasks.retry({ kind: task.kind, id: task.id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: backgroundTasksScopeOptions.queryKey }),
  });
  const list = tasks.data ?? [];

  return (
    <PageShell>
      <PageHeader title={t("bg_tasks_title")} />
      <section
        aria-label={t("bg_tasks_title")}
        aria-busy={tasks.isPending}
        ref={(node) => {
          if (node && tasks.data) markBackgroundTasksSeen(userId, tasks.data);
        }}
        className="flex-1"
      >
        {tasks.isPending ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : list.length === 0 ? (
          <Card className="text-[14px] text-ink-soft">
            <p role="status">{t("bg_tasks_empty")}</p>
          </Card>
        ) : (
          <ul className="grid gap-stack md:grid-cols-2">
            {list.map((task) => {
              const retrying = retry.isPending && retry.variables?.id === task.id;
              const label = task.kind === "report_generation" ? t("bg_task_report") : t("bg_task_topic");
              return (
                <li
                  key={`${task.kind}:${task.id}`}
                  className="flex flex-col gap-stack rounded-2xl border border-line bg-card p-card"
                >
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-ember">{label}</p>
                    <p className="mt-1 break-words font-serif text-[19px] leading-snug text-ink">{task.title}</p>
                    <p className="mt-1 text-[13px] text-ink-soft">{t(STATUS_KEYS[task.status])}</p>
                  </div>
                  {task.kind === "report_generation"
                    ? (task.status === "pending" || task.status === "running") && (
                        <ReportProgressBar
                          status={task.status === "pending" ? "pending" : "generating"}
                          progress={task.progress}
                        />
                      )
                    : (task.status === "pending" || task.status === "running") && (
                        <ProgressBar value={task.progress} label={t("bg_task_progress", { n: task.progress })} />
                      )}
                  {task.error && (
                    <p role="alert" className="text-[13px] text-flag">
                      {t(ERROR_KEYS[task.error.code])}
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap items-center gap-inline">
                    {task.kind === "report_generation" ? (
                      <Link
                        to="/report/$id"
                        params={{ id: task.activityId }}
                        className={buttonStyles({ variant: "outline", size: "sm" })}
                      >
                        {t("classroom_view_report")}
                      </Link>
                    ) : task.classroomId ? (
                      <Link
                        to="/classrooms/$classroomId"
                        params={{ classroomId: task.classroomId }}
                        search={{ tab: "topics" }}
                        className={buttonStyles({ variant: "outline", size: "sm" })}
                      >
                        {t(task.status === "ready" ? "bg_task_view_drafts" : "bg_task_open_topics")}
                      </Link>
                    ) : null}
                    {task.status === "failed" && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={retrying}
                        className={cn("border-flag text-flag hover:border-flag hover:bg-flag-wash")}
                        onClick={() => retry.mutate(task)}
                      >
                        {retrying ? <Spinner /> : null}
                        {t("bg_task_retry")}
                      </Button>
                    )}
                  </div>
                  {retry.isError && retry.variables?.id === task.id && (
                    <p role="alert" className="text-[13px] text-flag">
                      {t("common_error")}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </PageShell>
  );
}
