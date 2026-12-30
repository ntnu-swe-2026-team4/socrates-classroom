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
import { Link, useNavigate } from "@tanstack/react-router";
import { ACTIVITY_IDLE_TIMEOUT_DEFAULT_MINUTES } from "@socrates/contract";
import type {
  ActivityMode,
  Axis,
  BackgroundTask,
  BackgroundTaskErrorCode,
  ClassroomSummary,
  Lang,
  ReportAxes,
  Topic,
} from "@socrates/contract";
import { ApiError, client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { IdleTimeoutField, parseIdleTimeoutMinutes } from "./ActivityIdleTimeout";
import { axesValid, draftsOf } from "./AxesEditor";
import { Button, Card, Checkbox, Field, Input, Segmented, Spinner, cn, Truncate } from "@/components/ui";
import { apiLangOf, LANGS, type MessageKey, useI18n, useT } from "@/i18n";
import { TopicTranslationNotice } from "./TopicTranslationNotice";
import { PanelState } from "./ClassroomCommunity";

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

export function TopicPicker({
  topics,
  picked,
  onPick,
  disabled,
  showAxes = false,
}: {
  topics: Topic[];
  picked: string | null;
  onPick: (topicId: string) => void;
  disabled?: boolean;
  showAxes?: boolean;
}) {
  const t = useT();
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
          <b className="font-serif text-[15px] font-medium text-ink wrap-anywhere">{topic.title}</b>
          <span
            className={cn(
              "mt-0.5 text-[13px] leading-relaxed wrap-anywhere",
              picked === topic.id ? "text-ink" : "text-ink-soft",
            )}
          >
            {topic.statement}
          </span>
          {showAxes && topic.axes.length > 0 && (
            <span className="mt-inline flex w-full min-w-0 flex-col gap-1.5 border-t border-line pt-inline">
              <span className="text-[11px] font-medium text-ink-faint">{t("setup_axes_label")}</span>
              {topic.axes.map((axis) => (
                <span
                  key={`${axis.name}:${axis.left}:${axis.right}`}
                  className="flex min-w-0 flex-wrap items-center gap-1.5 text-[12px] leading-relaxed text-ink-soft"
                >
                  <span className="font-medium text-ink wrap-anywhere">{axis.name}</span>
                  <span className="wrap-anywhere">{axis.left}</span>
                  <span aria-hidden="true" className="text-ink-faint">
                    ↔
                  </span>
                  <span className="wrap-anywhere">{axis.right}</span>
                </span>
              ))}
            </span>
          )}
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
  topics: Topic[];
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
    mutationFn: (input: {
      title: string;
      statement: string;
      prompts: string[];
      axes?: Axis[];
      sourceLang?: Lang;
      axesLang?: Lang;
    }) =>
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
    <div className="flex flex-col gap-stack">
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
        <div className="flex flex-col gap-stack">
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
        <div className="flex flex-col gap-stack">
          <div className="flex gap-inline">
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
            <div className="flex flex-wrap items-center gap-inline" role="alert">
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
              topics={drafts.map((draft) => ({ ...draft, classroomId: null }))}
              picked={candidateId}
              disabled={create.isPending}
              showAxes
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
              onClick={() => {
                const axesLang = candidate.axesSourceLang ?? candidate.sourceLang ?? undefined;
                create.mutate({
                  title: candidate.title,
                  statement: candidate.statement,
                  prompts: candidate.prompts,
                  axes: candidate.axes,
                  sourceLang: candidate.sourceLang ?? undefined,
                  ...(candidate.axes.length > 0 && axesLang ? { axesLang } : {}),
                });
              }}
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
  const t = useT();
  return (
    <details className="group mt-stack rounded-2xl border border-line px-card py-stack">
      <summary className="touch-target flex cursor-pointer items-center text-[13px] text-ember marker:content-none">
        {t("classroom_copy_from")}
      </summary>
      <CopyTopicPicker classroomId={classroomId} />
    </details>
  );
}

export function CopyTopicPicker({ classroomId }: { classroomId: string }) {
  const { t, locale } = useI18n();
  const lang = apiLangOf(locale);
  const queryClient = useQueryClient();
  const [sourceClassroom, setSourceClassroom] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const system = useQuery(topicsOptions(lang, "system"));
  const personal = useQuery(topicsOptions(lang, "personal"));
  const rooms = useQuery(classroomsOptions(lang));
  const others = (rooms.data ?? []).filter((room) => room.role === "teacher" && room.id !== classroomId);
  const otherTopics = useQuery(classroomTopicsOptions(sourceClassroom || null, lang));
  const copy = useMutation({
    mutationFn: (topicId: string) => client.topics.copy({ id: topicId, classroomId }),
    onSuccess: async () => {
      await invalidateTopics(queryClient, classroomId);
    },
  });
  const copyBatch = useMutation({
    mutationFn: (topicIds: string[]) => client.topics.copyMany({ classroomId, topicIds }),
    onSuccess: async () => {
      setPicked([]);
      await invalidateTopics(queryClient, classroomId);
    },
  });
  const personalTopics = personal.data ?? [];
  const available = new Set(personalTopics.map((topic) => topic.id));
  const selected = picked.filter((id) => available.has(id));
  const toggle = (id: string, checked: boolean) => {
    setPicked((current) =>
      checked ? (current.includes(id) ? current : [...current, id]) : current.filter((entry) => entry !== id),
    );
  };
  const copyOne = (topicId: string) => {
    copyBatch.reset();
    copy.mutate(topicId);
  };

  return (
    <div className="mt-stack flex flex-col gap-stack">
      <PanelState pending={system.isPending} error={system.isError} retry={() => void system.refetch()} />
      {(system.data ?? []).length > 0 && (
        <div className="flex flex-col gap-inline">
          <p className="px-1 text-xs text-ink-soft">{t("setup_topic_system")}</p>
          <div className="flex flex-col gap-1">
            {(system.data ?? []).map((topic) => (
              <div key={topic.id} className="flex flex-wrap items-center gap-inline rounded-xl bg-paper-deep px-3 py-2">
                <div className="min-w-0 flex-[1_1_9rem]">
                  <p className="truncate font-serif text-[14px] text-ink">
                    <Truncate text={topic.title} kind="title" />
                  </p>
                  <TopicTranslationNotice status={topic.translationStatus} />
                </div>
                <Button size="sm" variant="outline" disabled={copy.isPending} onClick={() => copyOne(topic.id)}>
                  {t("setup_topic_add")}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-col gap-inline">
        <p className="px-1 text-xs text-ink-soft">{t("classroom_copy_personal")}</p>
        {personalTopics.length === 0 ? (
          <p className="px-1 text-[13px] text-ink-faint">
            {t("classroom_copy_personal_empty")}{" "}
            <Link to="/topics" className="text-ember hover:underline">
              {t("classroom_copy_personal_open")}
            </Link>
          </p>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              {personalTopics.map((topic) => (
                <div
                  key={topic.id}
                  className="flex flex-wrap items-center gap-stack rounded-xl bg-paper-deep px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <Checkbox
                      label={topic.title}
                      checked={picked.includes(topic.id)}
                      onCheckedChange={(checked) => toggle(topic.id, checked)}
                    />
                    <p className="mt-0.5 pl-8 text-[12.5px] leading-relaxed text-ink-soft">{topic.statement}</p>
                    <div className="pl-8">
                      <TopicTranslationNotice status={topic.translationStatus} />
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={copy.isPending || copyBatch.isPending}
                    onClick={() => copyOne(topic.id)}
                  >
                    {t("setup_topic_add")}
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-inline">
              <Button
                size="sm"
                disabled={selected.length === 0 || copyBatch.isPending || copy.isPending}
                onClick={() => {
                  copy.reset();
                  copyBatch.mutate(selected);
                }}
              >
                {copyBatch.isPending ? <Spinner /> : t("classroom_copy_batch_selected", { n: selected.length })}
              </Button>
              <Link to="/topics" className="text-[12.5px] text-ember hover:underline">
                {t("classroom_copy_personal_open")}
              </Link>
            </div>
          </>
        )}
      </div>
      <div className="flex flex-col gap-inline">
        <p className="px-1 text-xs text-ink-soft">{t("classroom_copy_other_class")}</p>
        {others.length === 0 ? (
          <p className="px-1 text-[13px] text-ink-soft">{t("classroom_no_other_class")}</p>
        ) : (
          <>
            <select
              aria-label={t("classroom_copy_other_class")}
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
            {sourceClassroom && (
              <PanelState
                pending={otherTopics.isPending}
                error={otherTopics.isError}
                retry={() => void otherTopics.refetch()}
              />
            )}
            {otherTopics.data?.length === 0 && (
              <p role="status" className="px-1 text-[13px] text-ink-soft">
                {t("classroom_copy_empty")}
              </p>
            )}
            {otherTopics.data?.map((topic) => (
              <div key={topic.id} className="flex flex-wrap items-center gap-inline rounded-xl bg-paper-deep px-3 py-2">
                <div className="min-w-0 flex-[1_1_9rem]">
                  <p className="truncate font-serif text-[14px] text-ink">
                    <Truncate text={topic.title} kind="title" />
                  </p>
                  <TopicTranslationNotice status={topic.translationStatus} />
                </div>
                <Button size="sm" variant="outline" disabled={copy.isPending} onClick={() => copyOne(topic.id)}>
                  {t("setup_topic_add")}
                </Button>
              </div>
            ))}
          </>
        )}
      </div>
      {copy.isError && (
        <p role="alert" className="text-[13px] text-flag">
          {apiErrorMessage(t, copy.error)}
        </p>
      )}
      {copyBatch.isError && (
        <p role="alert" className="text-[13px] text-flag">
          {apiErrorMessage(t, copyBatch.error)}
        </p>
      )}
      {copy.isSuccess && (
        <p role="status" className="text-[13px] text-moss">
          {t("setup_topic_added")}
        </p>
      )}
      {copyBatch.isSuccess && (
        <p role="status" className="text-[13px] text-moss">
          {t("classroom_copy_batch_added", { n: copyBatch.data.topics.length })}
        </p>
      )}
    </div>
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
  const [idleTimeout, setIdleTimeout] = useState(String(ACTIVITY_IDLE_TIMEOUT_DEFAULT_MINUTES));
  const [badIdleTimeout, setBadIdleTimeout] = useState(false);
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
  const idleTimeoutMinutes = parseIdleTimeoutMinutes(idleTimeout);
  const idleTimeoutInvalid = badIdleTimeout || idleTimeoutMinutes === null;
  const start = useMutation({
    mutationFn: (input: { topicId: string; mode: ActivityMode; reportAxes: ReportAxes; idleTimeoutMinutes: number }) =>
      client.classrooms.startActivity({
        id: classroomId,
        topicId: input.topicId,
        mode: input.mode,
        reportAxes: input.reportAxes,
        idleTimeoutMinutes: input.idleTimeoutMinutes,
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
    <Card className="flex flex-col gap-stack">
      {scheduled ? (
        <p className="font-medium text-ink">{pickedTopic?.title ?? t("common_error")}</p>
      ) : (
        <>
          <p className="text-[13px] leading-relaxed text-ink-soft">{t("setup_activity_hint")}</p>
          <PanelState pending={false} error={classroomTopics.isError} retry={() => void classroomTopics.refetch()} />
          {classroomTopics.isSuccess && own.length === 0 && (
            <p className="text-[13px] text-ink-faint">{t("setup_topics_empty")}</p>
          )}
          {own.length > 0 && <TopicPicker topics={own} picked={picked} onPick={pick} disabled={start.isPending} />}
          <SystemTopicList topics={shared.slice(0, 6)} picked={picked} onPick={pick} disabled={start.isPending} />
        </>
      )}
      <div className="w-full sm:max-w-xs">
        <IdleTimeoutField
          value={idleTimeout}
          onChange={(next) => {
            setBadIdleTimeout(false);
            setIdleTimeout(next);
          }}
          onBadInputChange={setBadIdleTimeout}
          disabled={start.isPending}
          invalid={idleTimeoutInvalid}
        />
      </div>
      {policy === "both" && (
        <fieldset disabled={start.isPending} className="flex flex-col gap-inline sm:flex-row sm:gap-stack">
          <legend className="mb-2 text-[13px] font-medium text-ink">{t("setup_axes_mode")}</legend>
          {(["teacher", "ai"] as const).map((mode) => (
            <label key={mode} className="touch-target flex cursor-pointer items-center gap-inline text-[13px] text-ink">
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
      <div className="flex items-center justify-between gap-stack">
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
            !pickedTopic ||
            !reportAxes ||
            idleTimeoutMinutes === null ||
            start.isPending ||
            needsPolicyRefresh ||
            (teacherAxes && !pickedAxesValid)
          }
          onClick={() => {
            if (pickedTopic && reportAxes && idleTimeoutMinutes !== null)
              start.mutate({
                topicId: pickedTopic.id,
                mode: testMode ? "test" : "live",
                reportAxes,
                idleTimeoutMinutes,
              });
          }}
        >
          {start.isPending ? <Spinner /> : testMode ? t("classroom_start_test") : t("setup_activity_start")}
        </Button>
      </div>
    </Card>
  );
}
