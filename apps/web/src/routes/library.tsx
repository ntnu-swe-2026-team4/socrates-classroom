import { useState } from "react";
import type { Lang, Topic } from "@socrates/contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { meOf } from "@/api/me";
import { topicsOptions, topicsScopeOptions } from "@/api/queries";
import { PanelState } from "@/components/ClassroomCommunity";
import { TopicLanguageSelect } from "@/components/ClassroomTopics";
import { TopicEditorDialog } from "@/components/TopicEditor";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { Button, Card, ConfirmDialog, PageHeader } from "@/components/ui";
import { apiLangOf, localeOfLang, useI18n } from "@/i18n";

export const Route = createFileRoute("/library")({
  beforeLoad: async ({ context, location }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login", search: { next: location.href }, replace: true });
  },
  component: LibraryPage,
});

function LibraryPage() {
  const { locale } = useI18n();
  return <LibraryView key={locale} />;
}

function LibraryView() {
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const [previewLang, setPreviewLang] = useState<Lang>(apiLangOf(locale));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Topic | null>(null);
  const [deleting, setDeleting] = useState<Topic | null>(null);
  const [notice, setNotice] = useState<"saved" | "deleted" | null>(null);
  const topics = useQuery(topicsOptions(previewLang));
  const personal = (topics.data ?? []).filter((topic) => topic.scope === "personal");
  const remove = useMutation({
    mutationFn: (id: string) => client.topics.delete({ id }),
    onSuccess: async () => {
      setDeleting(null);
      setNotice("deleted");
      await queryClient.invalidateQueries({ queryKey: topicsScopeOptions.queryKey });
    },
  });

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        width="max-w-4xl"
        eyebrow={t("nav_library")}
        title={t("library_title")}
        description={t("library_description")}
        actions={
          <Button
            onClick={() => {
              setNotice(null);
              setCreating(true);
            }}
          >
            <Plus className="size-4" />
            {t("library_new")}
          </Button>
        }
      />
      <div className="mx-auto w-full max-w-4xl px-4 pt-6 md:px-6">
        <div className="max-w-48">
          <TopicLanguageSelect label={t("classroom_preview_language")} lang={previewLang} onChange={setPreviewLang} />
        </div>
        <p role="status" className={notice ? "mt-4 text-[13px] text-moss" : "sr-only"}>
          {notice ? t(notice === "saved" ? "library_saved" : "library_deleted") : ""}
        </p>
        <div className="mt-4">
          <PanelState pending={topics.isPending} error={topics.isError} retry={() => void topics.refetch()} />
          {topics.isSuccess && personal.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line-strong px-5 py-10 text-center text-[13.5px] text-ink-faint">
              {t("library_empty")}
            </div>
          )}
          <ul className="flex flex-col gap-2">
            {personal.map((topic) => (
              <li key={topic.id}>
                <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1" lang={localeOfLang(topic.sourceLang ?? previewLang)}>
                    <b className="block break-words font-serif text-[15px] font-medium text-ink">{topic.title}</b>
                    <span className="mt-0.5 block break-words text-[13px] leading-relaxed text-ink-soft">
                      {topic.statement}
                    </span>
                    {topic.translationStatus === "ready" ? (
                      <span className="mt-1 block text-xs text-moss">
                        {t(topic.sourceLang === previewLang ? "topic_translation_original" : "topic_translation_ready")}
                      </span>
                    ) : (
                      <TopicTranslationNotice status={topic.translationStatus} />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 sm:shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={t("topic_edit_label", { title: topic.title })}
                      onClick={() => {
                        setNotice(null);
                        setEditing(topic);
                      }}
                    >
                      {t("topic_edit_action")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-flag"
                      aria-label={t("topic_delete_label", { title: topic.title })}
                      onClick={() => {
                        setNotice(null);
                        remove.reset();
                        setDeleting(topic);
                      }}
                    >
                      {t("topic_delete_action")}
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {creating && (
        <TopicEditorDialog
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            setNotice("saved");
          }}
        />
      )}
      {editing && (
        <TopicEditorDialog
          topic={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setNotice("saved");
          }}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={deleting ? t("topic_delete_title", { title: deleting.title }) : ""}
        body={t("topic_delete_body")}
        confirmLabel={t("topic_delete_confirm")}
        cancelLabel={t("common_cancel")}
        danger
        busy={remove.isPending}
        extra={
          remove.isError ? (
            <p role="alert" className="mr-auto self-center text-[12.5px] text-flag">
              {apiErrorMessage(t, remove.error)}
            </p>
          ) : undefined
        }
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id);
        }}
        onCancel={() => {
          if (remove.isPending) return;
          setDeleting(null);
          remove.reset();
        }}
      />
    </div>
  );
}
