import { useRef, useState } from "react";
import {
  LangSchema,
  TopicCreateInputSchema,
  TopicUpdateInputSchema,
  type Lang,
  type Topic,
  type TopicCreateInput,
  type TopicUpdateInput,
} from "@socrates/contract";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { classroomTopicsScopeOptions, topicsScopeOptions } from "@/api/queries";
import { AxesEditor, axesOf, draftsOf, type AxisDraft } from "@/components/AxesEditor";
import { Button, Field, FormDialog, Input } from "@/components/ui";
import { apiLangOf, LANGS, useT } from "@/i18n";

const TEXTAREA =
  "w-full resize-y rounded-lg border border-line-strong bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-ink disabled:opacity-60";
const MAX_PROMPTS = 6;

type PromptDraft = { id: number; text: string };

function LanguageField({
  label,
  value,
  defaultLabel,
  onChange,
  disabled,
}: {
  label: string;
  value: Lang | null;
  defaultLabel: string;
  onChange: (lang: Lang | null) => void;
  disabled: boolean;
}) {
  return (
    <Field label={label}>
      <select
        className="h-9 w-full rounded-lg border border-line-strong bg-paper px-3 text-sm text-ink outline-none focus:border-ink disabled:opacity-60"
        value={value ?? ""}
        disabled={disabled}
        onChange={(event) => onChange(LangSchema.safeParse(event.target.value).data ?? null)}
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

type SaveRequest =
  | { kind: "update"; id: string; input: TopicUpdateInput }
  | { kind: "create"; input: TopicCreateInput };

export function TopicEditorDialog({
  topic,
  classroomId,
  onClose,
  onSaved,
}: {
  topic?: Topic;
  classroomId?: string;
  onClose: () => void;
  onSaved: (topic: Topic) => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(topic?.sourceTitle ?? topic?.title ?? "");
  const [statement, setStatement] = useState(topic?.sourceStatement ?? topic?.statement ?? "");
  const [summary, setSummary] = useState(topic?.sourceSummary ?? topic?.summary ?? "");
  const [prompts, setPrompts] = useState<PromptDraft[]>(() =>
    (topic?.sourcePrompts ?? topic?.prompts ?? []).map((text, id) => ({ id, text })),
  );
  const nextPromptId = useRef(prompts.length);
  const [axes, setAxes] = useState<AxisDraft[]>(() => {
    const sourceAxes = topic?.sourceAxes ?? topic?.axes ?? [];
    return sourceAxes.length > 0 ? draftsOf(sourceAxes) : [];
  });
  const [sourceLang, setSourceLang] = useState<Lang | null>(topic?.sourceLang ?? null);
  const [axesLang, setAxesLang] = useState<Lang | null>(topic?.axesSourceLang ?? topic?.sourceLang ?? null);
  const save = useMutation({
    mutationFn: async (request: SaveRequest): Promise<Topic> =>
      request.kind === "update"
        ? await client.topics.update({ id: request.id, ...request.input })
        : (await client.topics.create(request.input)).body,
    onSuccess: async (updated) => {
      if (classroomId) {
        await queryClient.invalidateQueries({ queryKey: classroomTopicsScopeOptions(classroomId).queryKey });
      }
      if (!classroomId) {
        await queryClient.invalidateQueries({ queryKey: topicsScopeOptions.queryKey });
      }
      onSaved(updated);
    },
  });
  const promptsInput = prompts.map(({ text }) => text);
  const axesInput = axesOf(axes);
  const updateInput = TopicUpdateInputSchema.safeParse({
    title,
    statement,
    summary: summary.trim() || null,
    prompts: promptsInput,
    axes: axesInput,
    sourceLang,
    axesLang: axes.length > 0 ? axesLang : null,
  });
  const createInput = TopicCreateInputSchema.safeParse({
    title,
    statement,
    prompts: promptsInput,
    axes: axesInput,
    ...(summary.trim() ? { summary: summary.trim() } : {}),
    ...(sourceLang ? { sourceLang } : {}),
    ...(axes.length > 0 && axesLang ? { axesLang } : {}),
  });

  return (
    <FormDialog
      open
      title={t(topic ? "topic_edit_title" : "topic_library_create_title")}
      submitLabel={t(topic ? "topic_edit_save" : "topic_library_create_save")}
      cancelLabel={t("common_cancel")}
      canSubmit={(topic ? updateInput.success : createInput.success) && !save.isPending}
      submitting={save.isPending}
      onSubmit={() => {
        if (topic) {
          if (updateInput.success) save.mutate({ kind: "update", id: topic.id, input: updateInput.data });
          return;
        }
        if (createInput.success) save.mutate({ kind: "create", input: createInput.data });
      }}
      onCancel={() => {
        if (!save.isPending) onClose();
      }}
    >
      <div className="flex max-h-[55dvh] min-w-0 flex-col gap-4 overflow-y-auto px-1" aria-busy={save.isPending}>
        <Field label={t("topic_edit_title_label")}>
          <Input
            required
            maxLength={120}
            value={title}
            disabled={save.isPending}
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
        <LanguageField
          label={t("setup_topic_language")}
          value={sourceLang}
          defaultLabel={t("topic_edit_auto_language")}
          onChange={setSourceLang}
          disabled={save.isPending}
        />
        <Field label={t("setup_topic_statement")}>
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
        <Field label={t("topic_edit_summary")}>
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
          <legend className="text-[13px] font-medium text-ink">{t("topic_edit_prompts")}</legend>
          {prompts.map(({ id, text }, index) => (
            <div key={id} className="flex min-w-0 flex-col gap-1">
              <Field label={t("topic_edit_prompt", { number: index + 1 })}>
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
                {t("topic_edit_remove_prompt", { number: index + 1 })}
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
              {t("topic_edit_add_prompt")}
            </Button>
          )}
        </fieldset>
        <AxesEditor axes={axes} onChange={setAxes} disabled={save.isPending} label={t("topic_edit_axes")} />
        {axes.length > 0 && (
          <LanguageField
            label={t("setup_axes_language")}
            value={axesLang}
            defaultLabel={t(sourceLang ? "topic_edit_same_language" : "topic_edit_auto_language")}
            onChange={setAxesLang}
            disabled={save.isPending}
          />
        )}
        {save.isError && (
          <p role="alert" className="text-sm text-flag">
            {apiErrorMessage(t, save.error, "topic_edit_failed")}
          </p>
        )}
      </div>
    </FormDialog>
  );
}
