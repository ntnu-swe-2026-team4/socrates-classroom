import { useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AdminSystemTopicInputSchema,
  LangSchema,
  LOCALE_OF_LANG,
  type AdminSystemTopic,
  type AdminSystemTopicInput,
  type Lang,
} from "@socrates/contract";
import { client } from "@/api";
import { adminSystemTopicsOptions, topicsScopeOptions } from "@/api/queries";
import { Button, Card, ConfirmDialog, Field, FormDialog, Input, Spinner, cn } from "@/components/ui";
import { apiLangOf, LANGS, useT } from "@/i18n";
import { AxesEditor, axesOf, draftsOf, type AxisDraft } from "./AxesEditor";

const TEXTAREA =
  "w-full resize-y rounded-lg border border-line-strong bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-ink disabled:opacity-60";
const MAX_PROMPTS = 6;
const STATUS_TONE = {
  ready: "bg-moss-wash text-moss",
  pending: "bg-ember-wash text-ember",
  failed: "bg-paper-deep text-flag",
  unqueued: "bg-paper-deep text-ink-soft",
};

type Notice = "saved" | "removed" | "retried" | "retry_not_needed";
type Editor = { kind: "create" } | { kind: "edit"; topic: AdminSystemTopic };
type PromptDraft = { id: number; text: string };

function SourceLanguageField({
  label,
  value,
  defaultLabel,
  onChange,
  disabled,
}: {
  label: string;
  value: Lang | undefined;
  defaultLabel: string;
  onChange: (lang: Lang | undefined) => void;
  disabled: boolean;
}) {
  return (
    <Field label={label}>
      <select
        className="h-9 w-full rounded-lg border border-line-strong bg-paper px-3 text-sm text-ink outline-none focus:border-ink disabled:opacity-60"
        value={value ?? ""}
        disabled={disabled}
        onChange={(event) => onChange(LangSchema.safeParse(event.target.value).data)}
      >
        <option value="">{defaultLabel}</option>
        {LANGS.map(({ code, label: name }) => (
          <option key={code} value={apiLangOf(code)} lang={code}>
            {name}
          </option>
        ))}
      </select>
    </Field>
  );
}

function SystemTopicEditor({
  topic,
  onSave,
  onCancel,
}: {
  topic?: AdminSystemTopic;
  onSave: () => Promise<void>;
  onCancel: () => void;
}) {
  const t = useT();
  const [title, setTitle] = useState(topic?.title ?? "");
  const [statement, setStatement] = useState(topic?.statement ?? "");
  const [summary, setSummary] = useState(topic?.summary ?? "");
  const [prompts, setPrompts] = useState<PromptDraft[]>(() => (topic?.prompts ?? []).map((text, id) => ({ id, text })));
  const nextPromptId = useRef(prompts.length);
  const [axes, setAxes] = useState<AxisDraft[]>(() => (topic?.axes.length ? draftsOf(topic.axes) : []));
  const [sourceLang, setSourceLang] = useState<Lang | undefined>(topic?.sourceLang ?? undefined);
  const [axesSourceLang, setAxesSourceLang] = useState<Lang | undefined>(topic?.axesSourceLang ?? undefined);
  const save = useMutation({
    mutationFn: (input: AdminSystemTopicInput) =>
      topic ? client.admin.topics.update({ id: topic.id, ...input }) : client.admin.topics.create(input),
    onSuccess: onSave,
  });
  const input = AdminSystemTopicInputSchema.safeParse({
    title,
    statement,
    summary: summary.trim() || undefined,
    prompts: prompts.map(({ text }) => text),
    axes: axesOf(axes),
    sourceLang,
    axesSourceLang: axes.length ? axesSourceLang : undefined,
  });

  return (
    <FormDialog
      open
      title={t(topic ? "admin_topic_edit" : "admin_topic_create")}
      submitLabel={t("admin_topic_save")}
      cancelLabel={t("common_cancel")}
      canSubmit={input.success}
      submitting={save.isPending}
      onSubmit={() => {
        if (input.success) save.mutate(input.data);
      }}
      onCancel={() => {
        if (!save.isPending) onCancel();
      }}
    >
      <div className="flex max-h-[55dvh] min-w-0 flex-col gap-4 overflow-y-auto px-1" aria-busy={save.isPending}>
        <Field label={t("admin_topic_title")}>
          <Input
            required
            maxLength={120}
            value={title}
            disabled={save.isPending}
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
        <SourceLanguageField
          label={t("setup_topic_language")}
          value={sourceLang}
          defaultLabel={t("admin_topic_auto_language")}
          onChange={setSourceLang}
          disabled={save.isPending}
        />
        <Field label={t("admin_topic_statement")}>
          <textarea
            className={TEXTAREA}
            rows={3}
            required
            maxLength={2000}
            value={statement}
            disabled={save.isPending}
            onChange={(event) => setStatement(event.target.value)}
          />
        </Field>
        <Field label={t("admin_topic_summary")}>
          <textarea
            className={TEXTAREA}
            rows={2}
            maxLength={500}
            value={summary}
            disabled={save.isPending}
            onChange={(event) => setSummary(event.target.value)}
          />
        </Field>
        <fieldset disabled={save.isPending} className="flex min-w-0 flex-col gap-2 border-t border-line pt-3">
          <legend className="text-[13px] font-medium text-ink">{t("admin_topic_prompts")}</legend>
          {prompts.map(({ id, text }, index) => (
            <div key={id} className="flex min-w-0 flex-col gap-1">
              <Field label={t("admin_topic_prompt", { number: index + 1 })}>
                <textarea
                  className={TEXTAREA}
                  rows={2}
                  required
                  maxLength={160}
                  disabled={save.isPending}
                  value={text}
                  onChange={(event) =>
                    setPrompts(prompts.map((prompt) => (prompt.id === id ? { id, text: event.target.value } : prompt)))
                  }
                />
              </Field>
              <Button
                className="self-start"
                size="sm"
                variant="ghost"
                disabled={save.isPending}
                onClick={() => setPrompts(prompts.filter((prompt) => prompt.id !== id))}
              >
                {t("admin_topic_remove_prompt", { number: index + 1 })}
              </Button>
            </div>
          ))}
          {prompts.length < MAX_PROMPTS && (
            <Button
              className="self-start"
              size="sm"
              variant="outline"
              disabled={save.isPending}
              onClick={() => {
                const id = nextPromptId.current++;
                setPrompts([...prompts, { id, text: "" }]);
              }}
            >
              {t("admin_topic_add_prompt")}
            </Button>
          )}
        </fieldset>
        <AxesEditor axes={axes} onChange={setAxes} disabled={save.isPending} label={t("admin_topic_axes")} />
        {axes.length > 0 && (
          <SourceLanguageField
            label={t("setup_axes_language")}
            value={axesSourceLang}
            defaultLabel={t(sourceLang ? "admin_topic_same_language" : "admin_topic_auto_language")}
            onChange={setAxesSourceLang}
            disabled={save.isPending}
          />
        )}
        {save.isError && (
          <p role="alert" className="text-sm text-flag">
            {t("common_error")}
          </p>
        )}
      </div>
    </FormDialog>
  );
}

function SystemTopicRow({
  topic,
  retrying,
  onEdit,
  onRetry,
  onDelete,
}: {
  topic: AdminSystemTopic;
  retrying: boolean;
  onEdit: () => void;
  onRetry: () => void;
  onDelete: () => void;
}) {
  const t = useT();
  const canRetry = Object.values(topic.translationStatuses).some(
    (status) => status === "failed" || status === "unqueued",
  );
  const locale = topic.sourceLang ? LOCALE_OF_LANG[topic.sourceLang] : undefined;
  return (
    <li>
      <Card className="grid min-w-0 gap-4 px-4 py-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <div lang={locale} className="wrap-break-word">
            <h3 className="font-serif text-base font-semibold text-ink">{topic.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{topic.statement}</p>
          </div>
          <ul aria-label={t("admin_topic_translations")} className="mt-3 flex flex-wrap gap-x-3 gap-y-2 text-xs">
            {LANGS.map(({ code, label }) => {
              const status = topic.translationStatuses[apiLangOf(code)];
              return (
                <li key={code} className="inline-flex items-center gap-1.5">
                  <span lang={code} className="font-medium text-ink-soft">
                    {label}
                  </span>
                  <span className={cn("rounded-full px-2 py-0.5", STATUS_TONE[status])}>
                    {t(`admin_topic_status_${status}`)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={onEdit}
            aria-label={t("admin_topic_edit_label", { title: topic.title })}
          >
            {t("admin_topic_edit_action")}
          </Button>
          {canRetry && (
            <Button
              size="sm"
              variant="outline"
              onClick={onRetry}
              disabled={retrying}
              aria-label={t("admin_topic_retry_label", { title: topic.title })}
            >
              {t("admin_topic_retry")}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={onDelete}
            aria-label={t("admin_topic_delete_label", { title: topic.title })}
            className="text-flag"
          >
            {t("admin_topic_delete")}
          </Button>
        </div>
      </Card>
    </li>
  );
}

export function AdminSystemTopics() {
  const t = useT();
  const queryClient = useQueryClient();
  const topics = useQuery(adminSystemTopicsOptions);
  const heading = useId();
  const addTopic = useRef<HTMLButtonElement>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState<AdminSystemTopic | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: adminSystemTopicsOptions.queryKey }),
      queryClient.invalidateQueries({ queryKey: topicsScopeOptions.queryKey }),
    ]);
  };
  const retry = useMutation({
    mutationFn: (id: string) => client.admin.topics.retry({ id }),
    onMutate: () => setNotice(null),
    onSuccess: async ({ queued }) => {
      setNotice(queued > 0 ? "retried" : "retry_not_needed");
      await refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => client.admin.topics.remove({ id }),
    onSuccess: async () => {
      setDeleting(null);
      setNotice("removed");
      await refresh();
      addTopic.current?.focus();
    },
  });

  return (
    <section aria-labelledby={heading} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={heading} className="font-serif text-lg text-ink">
          {t("admin_tab_topics")}
        </h2>
        <Button ref={addTopic} onClick={() => setEditor({ kind: "create" })}>
          {t("admin_topic_create")}
        </Button>
      </div>
      <div role="status" className={cn("text-sm text-moss", !notice && "sr-only")}>
        {notice && t(`admin_topic_${notice}`)}
      </div>
      {retry.isError && (
        <p role="alert" className="text-sm text-flag">
          {t("common_error")}
        </p>
      )}
      {topics.isPending ? (
        <div className="flex justify-center py-10" role="status" aria-label={t("room_loading")}>
          <Spinner className="size-6" />
        </div>
      ) : topics.isError ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-ink-soft">
          <p role="alert">{t("common_error")}</p>
          <Button size="sm" variant="outline" onClick={() => void topics.refetch()}>
            {t("room_retry")}
          </Button>
        </Card>
      ) : topics.data.length === 0 ? (
        <Card className="p-4 text-sm text-ink-soft">{t("admin_topic_empty")}</Card>
      ) : (
        <ul className="space-y-3">
          {topics.data.map((topic) => (
            <SystemTopicRow
              key={topic.id}
              topic={topic}
              retrying={retry.isPending}
              onEdit={() => setEditor({ kind: "edit", topic })}
              onRetry={() => retry.mutate(topic.id)}
              onDelete={() => {
                remove.reset();
                setDeleting(topic);
              }}
            />
          ))}
        </ul>
      )}
      {editor && (
        <SystemTopicEditor
          topic={editor.kind === "edit" ? editor.topic : undefined}
          onCancel={() => setEditor(null)}
          onSave={async () => {
            setEditor(null);
            setNotice("saved");
            await refresh();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          open
          danger
          busy={remove.isPending}
          title={t("admin_topic_delete_title", { title: deleting.title })}
          body={
            <>
              <p>{t("admin_topic_delete_detail")}</p>
              {remove.isError && (
                <p className="mt-2 text-flag" role="alert">
                  {t("common_error")}
                </p>
              )}
            </>
          }
          confirmLabel={t(remove.isPending ? "admin_topic_deleting" : "admin_topic_delete_confirm")}
          cancelLabel={t("common_cancel")}
          onConfirm={() => {
            if (!remove.isPending) remove.mutate(deleting.id);
          }}
          onCancel={() => {
            if (!remove.isPending) setDeleting(null);
          }}
        />
      )}
    </section>
  );
}
