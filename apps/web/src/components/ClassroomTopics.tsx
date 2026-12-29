import { useId, useState } from "react";
import {
  backgroundTasksOptions,
  backgroundTasksScopeOptions,
  classroomActivitiesScopeOptions,
  classroomCalendarScopeOptions,
  classroomTopicsOptions,
  classroomTopicsScopeOptions,
  classroomsOptions,
  classroomsScopeOptions,
  clientConfigOptions,
  topicsOptions,
} from "@/api/queries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type {
  ActivityMode,
  BackgroundTask,
  BackgroundTaskErrorCode,
  ClassroomSummary,
  Lang,
  ReportAxes,
  Topic,
} from "@socrates/contract";
import { ApiError, client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { axesValid, draftsOf } from "./AxesEditor";
import { Button, Card, Checkbox, Field, Input, Segmented, Spinner, cn, Truncate } from "@/components/ui";
import { apiLangOf, LANGS, type MessageKey, useI18n, useT } from "@/i18n";
import { TopicTranslationNotice } from "./TopicTranslationNotice";

export function useClassroomTopics(classroomId: string | null, previewLang?: Lang) {
  const { locale } = useI18n();
  return useQuery(classroomTopicsOptions(classroomId, previewLang ?? apiLangOf(locale)));
}

function invalidateTopics(queryClient: ReturnType<typeof useQueryClient>, classroomId: string) {
  return queryClient.invalidateQueries({ queryKey: classroomTopicsScopeOptions(classroomId).queryKey });
}

export function TopicLanguageSelect({
  label,
  lang,
  onChange,
  disabled,
}: {
  label: string;
  lang: Lang;
  onChange: (lang: Lang) => void;
  disabled?: boolean;
}) {
  return (
    <Field label={label}>
      <select
        className="h-9 w-full rounded-lg border border-line-strong bg-paper px-3 text-sm text-ink focus-visible:outline-ember disabled:opacity-60"
        value={lang}
        disabled={disabled}
        onChange={(event) => {
          const language = LANGS.find(({ code }) => apiLangOf(code) === event.target.value);
          if (language) onChange(apiLangOf(language.code));
        }}
      >
        {LANGS.map(({ code, label }) => (
          <option key={code} value={apiLangOf(code)} lang={code}>
            {label}
          </option>
        ))}
      </select>
    </Field>
  );
}

type TopicChoice = Pick<Topic, "id" | "title" | "statement" | "translationStatus">;

export function TopicPicker({
  topics,
  picked,
  onPick,
  disabled,
}: {
  topics: TopicChoice[];
  picked: string | null;
  onPick: (topicId: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex max-h-80 flex-col gap-1 overflow-y-auto pr-0.5">
      {topics.map((topic) => (
        <button
          type="button"
          key={topic.id}
          disabled={disabled}
          aria-pressed={picked === topic.id}
          onClick={() => onPick(topic.id)}
          className={cn(
            "flex w-full cursor-pointer flex-col items-start rounded-xl border p-3 text-left transition-colors disabled:cursor-default disabled:opacity-60",
            picked === topic.id ? "border-ember-deep bg-ember-wash" : "border-transparent hover:bg-paper-deep",
          )}
        >
          <b className="font-serif text-[15px] font-medium text-ink">{topic.title}</b>
          <span
            className={cn("mt-0.5 text-[13px] leading-relaxed", picked === topic.id ? "text-ink" : "text-ink-soft")}
          >
            {topic.statement}
          </span>
          {topic.translationStatus && <TopicTranslationNotice status={topic.translationStatus} />}
        </button>
      ))}
    </div>
  );
}

export function SystemTopicList({
  topics,
  picked,
  onPick,
  disabled,
}: {
  topics: TopicChoice[];
  picked: string | null;
  onPick: (topicId: string) => void;
  disabled?: boolean;
}) {
  const t = useT();
  if (topics.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="px-1 text-xs text-ink-soft">{t("setup_topic_system")}</p>
      <TopicPicker topics={topics} picked={picked} onPick={onPick} disabled={disabled} />
    </div>
  );
}

const TOPIC_TASK_ERROR_KEYS = {
  generation_failed: "bg_task_error_generation_failed",
  generation_timeout: "bg_task_error_generation_timeout",
  corrupted_report: "bg_task_error_corrupted_report",
  llm_unavailable: "bg_task_error_llm_unavailable",
} as const satisfies Record<BackgroundTaskErrorCode, MessageKey>;

export function AddTopic({ classroomId }: { classroomId: string }) {
  const { t, locale } = useI18n();
  const language = apiLangOf(locale);
  const queryClient = useQueryClient();
  const [source, setSource] = useState<"custom" | "ai">("custom");
  const [title, setTitle] = useState("");
  const [statement, setStatement] = useState("");
  const [direction, setDirection] = useState("");
  const [candidateId, setCandidateId] = useState<string | null>(null);
  const [customSourceLang, setCustomSourceLang] = useState<Lang>();
  const backgroundTasks = useQuery(backgroundTasksOptions());
  const clearFeedback = () => {
    if (create.isSuccess) create.reset();
  };
  const sourceLang = customSourceLang ?? language;
  const generated = useMutation({
    mutationFn: () => client.topics.generate({ direction, classroomId }),
    onSuccess: async (task) => {
      setCandidateId(null);
      queryClient.setQueryData<BackgroundTask[]>(backgroundTasksScopeOptions.queryKey, (current) => [
        task,
        ...(current ?? []).filter((entry) => !(entry.kind === "topic_generation" && entry.id === task.id)),
      ]);
      await queryClient.invalidateQueries({ queryKey: backgroundTasksScopeOptions.queryKey });
    },
  });
  const retry = useMutation({
    mutationFn: (task: BackgroundTask) => client.backgroundTasks.retry({ kind: task.kind, id: task.id }),
    onSuccess: async () => {
      setCandidateId(null);
      await queryClient.invalidateQueries({ queryKey: backgroundTasksScopeOptions.queryKey });
    },
  });
  const latestTask = backgroundTasks.data?.find(
    (task): task is Extract<BackgroundTask, { kind: "topic_generation" }> =>
      task.kind === "topic_generation" && task.classroomId === classroomId,
  );
  const shownTask = generated.isPending ? null : (latestTask ?? null);
  const drafts = shownTask?.status === "ready" ? (shownTask.drafts ?? []) : [];
  const candidate = drafts.find(({ id }) => id === candidateId);
  const generating = generated.isPending || shownTask?.status === "pending" || shownTask?.status === "running";
  const create = useMutation({
    mutationFn: (input: { title: string; statement: string; prompts: string[]; sourceLang?: Lang }) =>
      client.classrooms.createTopic({
        id: classroomId,
        ...input,
      }),
    onSuccess: async () => {
      if (source === "custom") {
        setTitle("");
        setStatement("");
      } else {
        setCandidateId(null);
      }
      await invalidateTopics(queryClient, classroomId);
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label={t("classroom_add_topic")}
        value={source}
        onChange={(value) => {
          if (!create.isPending) setSource(value);
        }}
        items={[
          { value: "custom", label: t("setup_topic_custom") },
          { value: "ai", label: t("setup_topic_ai") },
        ]}
      />

      {source === "custom" ? (
        <div className="flex flex-col gap-3">
          <Field label={t("setup_topic_title")}>
            <Input
              value={title}
              maxLength={120}
              onChange={(event) => {
                clearFeedback();
                setTitle(event.target.value);
              }}
            />
          </Field>
          <Field label={t("setup_topic_statement")}>
            <Input
              value={statement}
              maxLength={2000}
              onChange={(event) => {
                clearFeedback();
                setStatement(event.target.value);
              }}
            />
          </Field>
          <TopicLanguageSelect
            label={t("setup_topic_language")}
            lang={sourceLang}
            onChange={setCustomSourceLang}
            disabled={create.isPending}
          />
          <Button
            className="self-start"
            disabled={!title.trim() || !statement.trim() || create.isPending}
            onClick={() => create.mutate({ title: title.trim(), statement: statement.trim(), prompts: [], sourceLang })}
          >
            {create.isPending ? <Spinner /> : t("setup_topic_add")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <Input
              value={direction}
              placeholder={t("setup_topic_direction")}
              onChange={(event) => setDirection(event.target.value)}
            />
            <Button
              variant="outline"
              disabled={!direction.trim() || generating || create.isPending}
              onClick={() => {
                clearFeedback();
                setCandidateId(null);
                generated.mutate();
              }}
            >
              {generating ? <Spinner /> : t("setup_topic_generate")}
            </Button>
          </div>
          {generated.isError && (
            <p role="alert" className="text-[13px] text-flag">
              {apiErrorMessage(t, generated.error)}
            </p>
          )}
          {shownTask?.status === "failed" && (
            <div className="flex flex-wrap items-center gap-2" role="alert">
              <p className="text-[13px] text-flag">
                {shownTask.error ? t(TOPIC_TASK_ERROR_KEYS[shownTask.error.code]) : t("common_error")}
              </p>
              <Button variant="outline" size="sm" disabled={retry.isPending} onClick={() => retry.mutate(shownTask)}>
                {retry.isPending ? <Spinner /> : t("bg_task_retry")}
              </Button>
            </div>
          )}
          {retry.isError && (
            <p role="alert" className="text-[13px] text-flag">
              {apiErrorMessage(t, retry.error)}
            </p>
          )}
          {shownTask?.status === "pending" || shownTask?.status === "running" ? (
            <p role="status" className="text-[13px] text-ink-soft">
              {t("bg_task_topic")} · {t("bg_task_status_running")}
            </p>
          ) : null}
          {drafts.length > 0 && (
            <TopicPicker
              topics={drafts}
              picked={candidateId}
              disabled={create.isPending}
              onPick={(id) => {
                if (id === candidateId) return;
                setCandidateId(id);
              }}
            />
          )}
          {candidate && (
            <Button
              className="self-start"
              disabled={create.isPending}
              onClick={() =>
                create.mutate({
                  title: candidate.title,
                  statement: candidate.statement,
                  prompts: candidate.prompts,
                  sourceLang: candidate.sourceLang ?? undefined,
                })
              }
            >
              {create.isPending ? <Spinner /> : t("setup_topic_add")}
            </Button>
          )}
        </div>
      )}
      {create.isError && (
        <p role="alert" className="text-[13px] text-flag">
          {t("common_error")}
        </p>
      )}
      {create.isSuccess && (
        <p role="status" className="text-[13px] text-moss">
          {t("setup_topic_added")}
        </p>
      )}
    </div>
  );
}

export function CopyTopic({ classroomId }: { classroomId: string }) {
  const { t, locale } = useI18n();
  const lang = apiLangOf(locale);
  const queryClient = useQueryClient();
  const [sourceClassroom, setSourceClassroom] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState<
    { kind: "single" } | { kind: "batch"; created: number; existing: number } | null
  >(null);
  const topics = useQuery(topicsOptions(lang));
  const rooms = useQuery(classroomsOptions(lang));
  const others = (rooms.data ?? []).filter((room) => room.role === "teacher" && room.id !== classroomId);
  const otherTopics = useQuery(classroomTopicsOptions(sourceClassroom || null, lang));
  const systemTopics = (topics.data ?? []).filter((topic) => topic.scope === "system");
  const personalTopics = (topics.data ?? []).filter((topic) => topic.scope === "personal");
  const copy = useMutation({
    mutationFn: (topicId: string) => client.topics.copy({ id: topicId, classroomId }),
    onSuccess: async () => {
      setNotice({ kind: "single" });
      await invalidateTopics(queryClient, classroomId);
    },
  });
  const copyBatch = useMutation({
    mutationFn: (topicIds: string[]) => client.topics.copyBatch({ classroomId, topicIds }),
    onSuccess: async (result) => {
      setSelected([]);
      setNotice({ kind: "batch", created: result.created.length, existing: result.existing.length });
      await invalidateTopics(queryClient, classroomId);
    },
  });
  const busy = copy.isPending || copyBatch.isPending;
  const toggle = (topicId: string) =>
    setSelected((current) =>
      current.includes(topicId) ? current.filter((id) => id !== topicId) : [...current, topicId],
    );

  return (
    <details className="group mt-4 rounded-2xl border border-line px-4 py-3">
      <summary className="cursor-pointer text-[13px] text-ember marker:content-none">
        {t("classroom_copy_from")}
      </summary>
      <div className="mt-4 flex flex-col gap-4">
        {systemTopics.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="px-1 text-xs text-ink-soft">{t("setup_topic_system")}</p>
            <div className="flex flex-col gap-1">
              {systemTopics.map((topic) => (
                <div key={topic.id} className="flex items-center gap-3 rounded-xl bg-paper-deep px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-[14px] text-ink">
                      <Truncate text={topic.title} kind="title" />
                    </p>
                    <TopicTranslationNotice status={topic.translationStatus} />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setNotice(null);
                      copy.mutate(topic.id);
                    }}
                  >
                    {t("setup_topic_add")}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <p className="px-1 text-xs text-ink-soft">{t("library_copy_title")}</p>
          <p className="px-1 text-[12.5px] leading-relaxed text-ink-faint">{t("library_copy_hint")}</p>
          {personalTopics.length === 0 ? (
            <p className="px-1 text-[13px] text-ink-faint">{t("library_copy_no_personal")}</p>
          ) : (
            <div className="flex flex-col gap-1">
              <ul className="flex flex-col gap-1">
                {personalTopics.map((topic) => (
                  <li key={topic.id} className="flex items-start gap-3 rounded-xl bg-paper-deep px-3 py-2">
                    <input
                      type="checkbox"
                      aria-label={t("library_copy_select", { title: topic.title })}
                      checked={selected.includes(topic.id)}
                      disabled={busy}
                      onChange={() => toggle(topic.id)}
                      className="mt-1 size-4 shrink-0 accent-ember"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-serif text-[14px] text-ink">
                        <Truncate text={topic.title} kind="title" />
                      </p>
                      <TopicTranslationNotice status={topic.translationStatus} />
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        setNotice(null);
                        copy.mutate(topic.id);
                      }}
                    >
                      {t("setup_topic_add")}
                    </Button>
                  </li>
                ))}
              </ul>
              <Button
                className="self-start"
                size="sm"
                variant="outline"
                disabled={selected.length === 0 || busy}
                onClick={() => {
                  setNotice(null);
                  copyBatch.mutate(selected);
                }}
              >
                {copyBatch.isPending ? <Spinner /> : t("library_copy_selected", { n: selected.length })}
              </Button>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <p className="px-1 text-xs text-ink-soft">{t("classroom_copy_other_class")}</p>
          {others.length === 0 ? (
            <p className="px-1 text-[13px] text-ink-faint">{t("classroom_no_other_class")}</p>
          ) : (
            <>
              <select
                aria-label={t("classroom_pick_class")}
                value={sourceClassroom}
                onChange={(event) => setSourceClassroom(event.target.value)}
                className="h-10 w-full rounded-full border border-line-strong bg-paper-deep px-4 text-sm text-ink outline-none focus:border-ember"
              >
                <option value="">{t("classroom_pick_class")}</option>
                {others.map((room: ClassroomSummary) => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                  </option>
                ))}
              </select>
              {otherTopics.data?.map((topic) => (
                <div key={topic.id} className="flex items-center gap-3 rounded-xl bg-paper-deep px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-[14px] text-ink">
                      <Truncate text={topic.title} kind="title" />
                    </p>
                    <TopicTranslationNotice status={topic.translationStatus} />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setNotice(null);
                      copy.mutate(topic.id);
                    }}
                  >
                    {t("setup_topic_add")}
                  </Button>
                </div>
              ))}
            </>
          )}
        </div>
        {(copy.isError || copyBatch.isError) && (
          <p role="alert" className="text-[13px] text-flag">
            {t("common_error")}
          </p>
        )}
        {notice && (
          <p role="status" className="text-[13px] text-moss">
            {notice.kind === "batch"
              ? t("library_copy_done", { created: notice.created, existing: notice.existing })
              : t("setup_topic_added")}
          </p>
        )}
      </div>
    </details>
  );
}

function isAxesPolicyError(error: unknown): boolean {
  return error != null && error instanceof ApiError && error.code === "report_axes_not_allowed";
}

export function StartActivity({
  classroomId,
  allowTest,
  scheduled,
}: {
  classroomId: string;
  allowTest: boolean;
  scheduled?: { id: string; topicId: string };
}) {
  const { t, locale } = useI18n();
  const lang = apiLangOf(locale);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const classroomTopics = useClassroomTopics(classroomId);
  const systemTopics = useQuery(topicsOptions(lang));
  const config = useQuery(clientConfigOptions);
  const [picked, setPicked] = useState<string | null>(null);
  const [testMode, setTestMode] = useState(false);
  const [chosen, setChosen] = useState<ReportAxes>("teacher");
  const reportAxesName = useId();
  const policy = config.data?.reportAxes;
  const reportAxes = policy === "both" ? chosen : policy;
  const teacherAxes = reportAxes === "teacher";
  const own = classroomTopics.data ?? [];
  const shared = (systemTopics.data ?? []).filter((topic) => topic.classroomId === null);
  const topics = [...own, ...shared];
  const pickedTopic = topics.find(({ id }) => id === (scheduled?.topicId ?? picked));
  const sourceAxes = pickedTopic?.sourceAxes ?? pickedTopic?.axes ?? [];
  const pickedAxesValid = axesValid(draftsOf(sourceAxes));
  const start = useMutation({
    mutationFn: (input: { topicId: string; mode: ActivityMode; reportAxes: ReportAxes }) =>
      client.classrooms.startActivity({
        id: classroomId,
        topicId: input.topicId,
        mode: input.mode,
        reportAxes: input.reportAxes,
        ...(scheduled?.id && { calendarEventId: scheduled.id }),
      }),
    onSuccess: async (started) => {
      setPicked(null);
      void queryClient.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey });
      void queryClient.invalidateQueries({ queryKey: classroomActivitiesScopeOptions(classroomId).queryKey });
      void queryClient.invalidateQueries({ queryKey: classroomCalendarScopeOptions(classroomId).queryKey });
      void invalidateTopics(queryClient, classroomId);
      await navigate({ to: "/t/live/$id", params: { id: started.body.activityId } });
    },
    onError: async (error) => {
      if (isAxesPolicyError(error)) await config.refetch();
    },
  });
  const policyChanged = isAxesPolicyError(start.error);
  const needsPolicyRefresh = policyChanged && (config.isError || config.isFetching);
  const classroomBusy = scheduled && start.error instanceof ApiError && start.error.code === "conflict";
  const topicAxesMissing = start.error instanceof ApiError && start.error.code === "topic_axes_required";
  const axesBlocked = Boolean(pickedTopic && reportAxes && teacherAxes && !start.isPending && !pickedAxesValid);
  const pick = (topicId: string) => {
    if (topicId === picked || start.isPending) return;
    setPicked(topicId);
  };

  if (classroomTopics.isPending || systemTopics.isPending || config.isPending) {
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    );
  }

  return (
    <Card className="flex flex-col gap-4 p-5">
      {scheduled ? (
        <p className="font-medium text-ink">{pickedTopic?.title ?? t("common_error")}</p>
      ) : (
        <>
          <p className="text-[13px] leading-relaxed text-ink-soft">{t("setup_activity_hint")}</p>
          {own.length === 0 ? (
            <p className="text-[13px] text-ink-faint">{t("setup_topics_empty")}</p>
          ) : (
            <TopicPicker topics={own} picked={picked} onPick={pick} disabled={start.isPending} />
          )}
          <SystemTopicList topics={shared.slice(0, 6)} picked={picked} onPick={pick} disabled={start.isPending} />
        </>
      )}
      {policy === "both" && (
        <fieldset disabled={start.isPending} className="flex flex-col gap-2 sm:flex-row sm:gap-4">
          <legend className="mb-2 text-[13px] font-medium text-ink">{t("setup_axes_mode")}</legend>
          {(["teacher", "ai"] as const).map((mode) => (
            <label key={mode} className="flex items-center gap-2 text-[13px] text-ink">
              <input
                type="radio"
                name={reportAxesName}
                checked={chosen === mode}
                onChange={() => setChosen(mode)}
                className="accent-ember"
              />
              {t(mode === "teacher" ? "setup_axes_mode_teacher" : "setup_axes_mode_ai")}
            </label>
          ))}
        </fieldset>
      )}
      {config.isError && (!policy || policyChanged) && (
        <Button
          variant="outline"
          className="self-start"
          disabled={config.isFetching}
          onClick={() => void config.refetch()}
        >
          {t("room_retry")}
        </Button>
      )}
      {allowTest && (
        <div>
          <Checkbox label={t("classroom_mode_test")} checked={testMode} onCheckedChange={setTestMode} />
          {testMode && (
            <p className="mt-1.5 pl-8 text-[12px] leading-relaxed text-ink-faint">{t("classroom_mode_test_hint")}</p>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        {start.isError ? (
          <p role="alert" className="text-[12.5px] text-flag">
            {t(
              classroomBusy
                ? "calendar_classroom_busy"
                : topicAxesMissing
                  ? "setup_axes_needed"
                  : policyChanged
                    ? "setup_axes_policy_changed"
                    : "common_error",
            )}
            {policyChanged && !needsPolicyRefresh && policy && policy !== "both" && (
              <span className="block text-ink-soft">
                {t("setup_axes_mode")} · {t(policy === "teacher" ? "setup_axes_mode_teacher" : "setup_axes_mode_ai")}
              </span>
            )}
          </p>
        ) : axesBlocked ? (
          <p role="status" className="text-[12.5px] text-ink-soft">
            {t("setup_axes_needed")}
          </p>
        ) : (
          <span />
        )}
        <Button
          disabled={
            !pickedTopic || !reportAxes || start.isPending || needsPolicyRefresh || (teacherAxes && !pickedAxesValid)
          }
          onClick={() => {
            if (pickedTopic && reportAxes)
              start.mutate({ topicId: pickedTopic.id, mode: testMode ? "test" : "live", reportAxes });
          }}
        >
          {start.isPending ? <Spinner /> : testMode ? t("classroom_start_test") : t("setup_activity_start")}
        </Button>
      </div>
    </Card>
  );
}
