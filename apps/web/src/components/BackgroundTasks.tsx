import type { BackgroundTask } from "@socrates/contract";
import { backgroundTasksOptions, backgroundTasksScopeOptions } from "@/api/queries";
import { client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, PageHeader, PageShell, ProgressBar, Spinner, buttonStyles, cn } from "@/components/ui";
import { BackgroundTaskFailure } from "@/components/BackgroundTaskFailure";
import { markBackgroundTasksSeen } from "@/lib/backgroundTasksSeen";
import {
  BACKGROUND_TASK_STATUS_KEYS,
  BACKGROUND_TASK_STATUS_TONES,
  formatTaskUpdatedAt,
  stageKeyOf,
} from "@/lib/backgroundTaskDisplay";
import { useI18n } from "@/i18n";

export function BackgroundTasksPage({ userId }: { userId: string }) {
  const { t, locale } = useI18n();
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
              const statusTone = BACKGROUND_TASK_STATUS_TONES[task.status];
              return (
                <li
                  key={`${task.kind}:${task.id}`}
                  className="flex flex-col gap-stack rounded-2xl border border-line bg-card p-card"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-inline">
                      <p className="text-[12px] font-medium text-ember">{label}</p>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap",
                          statusTone,
                        )}
                      >
                        {t(BACKGROUND_TASK_STATUS_KEYS[task.status])}
                      </span>
                    </div>
                    <p className="break-words font-serif text-[19px] leading-snug text-ink">{task.title}</p>
                    <p className="text-[13px] text-ink-soft">{t(stageKeyOf(task))}</p>
                    <p className="text-[12px] text-ink-faint">
                      {t("bg_task_last_updated", { time: formatTaskUpdatedAt(locale, task.updatedAt) })}
                    </p>
                  </div>
                  {(task.status === "pending" || task.status === "running") && (
                    <ProgressBar value={task.progress} label={t("bg_task_progress", { n: task.progress })} />
                  )}
                  {task.error && <BackgroundTaskFailure code={task.error.code} />}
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
                      {apiErrorMessage(t, retry.error)}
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
