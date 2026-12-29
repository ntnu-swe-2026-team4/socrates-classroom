import type { BackgroundTask, BackgroundTaskErrorCode, BackgroundTaskStatus } from "@socrates/contract";
import { ChevronDown } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { backgroundTasksOptions, backgroundTasksScopeOptions } from "@/api/queries";
import { client } from "@/api";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, PageHeader, PageShell, ProgressBar, Spinner, buttonStyles, cn } from "@/components/ui";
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

const KIND_KEYS = {
  report_generation: "bg_task_report",
  topic_generation: "bg_task_topic",
  solo_report: "bg_task_solo_report",
} as const satisfies Record<BackgroundTask["kind"], MessageKey>;

function TaskLink({ task }: { task: BackgroundTask }) {
  const t = useT();
  const className = buttonStyles({ variant: "outline", size: "sm" });
  if (task.kind === "report_generation") {
    return (
      <Link to="/report/$id" params={{ id: task.activityId }} className={className}>
        {t("classroom_view_report")}
      </Link>
    );
  }
  if (task.kind === "solo_report") {
    return (
      <Link to="/chat/$chatId/report" params={{ chatId: task.threadId }} className={className}>
        {t("classroom_view_report")}
      </Link>
    );
  }
  if (!task.classroomId) return null;
  return (
    <Link
      to="/classrooms/$classroomId"
      params={{ classroomId: task.classroomId }}
      search={{ tab: "topics" }}
      className={className}
    >
      {t(task.status === "ready" ? "bg_task_view_drafts" : "bg_task_open_topics")}
    </Link>
  );
}

function TaskCard({
  task,
  retrying,
  retryFailed,
  onRetry,
}: {
  task: BackgroundTask;
  retrying: boolean;
  retryFailed: boolean;
  onRetry: () => void;
}) {
  const t = useT();
  return (
    <li className="flex flex-col gap-stack rounded-2xl border border-line bg-card p-card">
      <div className="min-w-0">
        <p className="text-[12px] font-medium text-ember">{t(KIND_KEYS[task.kind])}</p>
        <p className="mt-1 break-words font-serif text-[19px] leading-snug text-ink">
          {task.title || t("chat_untitled")}
        </p>
        <p className="mt-1 text-[13px] text-ink-soft">{t(STATUS_KEYS[task.status])}</p>
      </div>
      {(task.status === "pending" || task.status === "running") && (
        <ProgressBar value={task.progress} label={t("bg_task_progress", { n: task.progress })} />
      )}
      {task.error && (
        <p role="alert" className="text-[13px] text-flag">
          {t(ERROR_KEYS[task.error.code])}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-inline">
        <TaskLink task={task} />
        {task.status === "failed" && (
          <Button
            variant="outline"
            size="sm"
            disabled={retrying}
            className={cn("border-flag text-flag hover:border-flag hover:bg-flag-wash")}
            onClick={onRetry}
          >
            {retrying ? <Spinner /> : null}
            {t("bg_task_retry")}
          </Button>
        )}
      </div>
      {retryFailed && (
        <p role="alert" className="text-[13px] text-flag">
          {t("common_error")}
        </p>
      )}
    </li>
  );
}

function TaskSection({
  title,
  tasks,
  children,
}: {
  title: string;
  tasks: readonly BackgroundTask[];
  children: ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(true);
  const listId = useId();
  const active = tasks.filter((task) => task.status === "pending" || task.status === "running").length;
  const failed = tasks.filter((task) => task.status === "failed").length;

  return (
    <div className="flex flex-col gap-stack">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
          className="touch-target flex w-full cursor-pointer flex-wrap items-center gap-inline rounded-lg py-1 text-left font-serif text-[17px] text-ink outline-none hover:text-ember focus-visible:ring-2 focus-visible:ring-ember/50"
        >
          <ChevronDown aria-hidden size={16} className={open ? undefined : "-rotate-90"} />
          {title}
          <span className="text-[13px] text-ink-soft">{tasks.length}</span>
          {!open && active > 0 && (
            <span className="text-[13px] text-ember">{t("bg_tasks_section_running", { n: active })}</span>
          )}
          {!open && failed > 0 && (
            <span className="text-[13px] text-flag">{t("bg_tasks_section_failed", { n: failed })}</span>
          )}
        </button>
      </h2>
      <ul id={listId} hidden={!open} className={cn("gap-stack md:grid-cols-2", open && "grid")}>
        {children}
      </ul>
    </div>
  );
}

export function BackgroundTasksPage({ userId }: { userId: string }) {
  const t = useT();
  const queryClient = useQueryClient();
  const tasks = useQuery({ ...backgroundTasksOptions(), refetchOnMount: "always" });
  const retry = useMutation({
    mutationFn: (task: BackgroundTask) => client.backgroundTasks.retry({ kind: task.kind, id: task.id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: backgroundTasksScopeOptions.queryKey }),
  });
  const list = tasks.data ?? [];
  const sections = [
    { key: "classroom", title: t("bg_tasks_section_classroom"), tasks: list.filter((x) => x.kind !== "solo_report") },
    { key: "solo", title: t("bg_tasks_section_solo"), tasks: list.filter((x) => x.kind === "solo_report") },
  ].filter((section) => section.tasks.length > 0);
  const cardsOf = (items: readonly BackgroundTask[]) =>
    items.map((task) => (
      <TaskCard
        key={`${task.kind}:${task.id}`}
        task={task}
        retrying={retry.isPending && retry.variables?.id === task.id}
        retryFailed={retry.isError && retry.variables?.id === task.id}
        onRetry={() => retry.mutate(task)}
      />
    ));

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
        ) : sections.length === 1 ? (
          <ul className="grid gap-stack md:grid-cols-2">{cardsOf(list)}</ul>
        ) : (
          <div className="flex flex-col gap-section">
            {sections.map((section) => (
              <TaskSection key={section.key} title={section.title} tasks={section.tasks}>
                {cardsOf(section.tasks)}
              </TaskSection>
            ))}
          </div>
        )}
      </section>
    </PageShell>
  );
}
