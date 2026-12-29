import { useState } from "react";
import { topicsOptions, topicsScopeOptions } from "@/api/queries";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookMarked, Plus } from "lucide-react";
import type { Topic } from "@socrates/contract";
import { client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { meOf } from "@/api/me";
import { EmptyPanel, PanelState } from "@/components/ClassroomCommunity";
import { TopicEditorDialog } from "@/components/TopicEditor";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { Button, Card, ConfirmDialog, PageHeader, Truncate } from "@/components/ui";
import { apiLangOf, useI18n } from "@/i18n";

export const Route = createFileRoute("/topics")({
  beforeLoad: async ({ context, location }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login", search: { next: location.href }, replace: true });
  },
  component: TopicLibraryPage,
});

type EditorState = { kind: "create" } | { kind: "edit"; topic: Topic };
type Notice = "saved" | "deleted";

function TopicLibraryPage() {
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const topics = useQuery(topicsOptions(apiLangOf(locale), "personal"));
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [deleting, setDeleting] = useState<Topic | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => client.topics.remove({ id }),
    onSuccess: async () => {
      setDeleting(null);
      setNotice("deleted");
      await queryClient.invalidateQueries({ queryKey: topicsScopeOptions.queryKey });
    },
  });
  const list = topics.data ?? [];

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        width="max-w-5xl"
        eyebrow={t("nav_topic_library")}
        title={t("topic_library_title")}
        description={t("topic_library_intro")}
        actions={
          <Button
            onClick={() => {
              setNotice(null);
              setEditor({ kind: "create" });
            }}
          >
            <Plus className="size-4" aria-hidden />
            {t("topic_library_new")}
          </Button>
        }
      />
      <div className="mx-auto w-full max-w-5xl px-6 pt-8">
        <p role="status" className={notice ? "text-[13px] text-moss" : "sr-only"}>
          {notice ? t(notice === "saved" ? "topic_edit_saved" : "topic_library_deleted") : ""}
        </p>
        <PanelState pending={topics.isPending} error={topics.isError} retry={() => void topics.refetch()} />
        {topics.isSuccess && list.length === 0 && <EmptyPanel>{t("topic_library_empty")}</EmptyPanel>}
        {list.length > 0 && (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {list.map((topic) => (
              <li key={topic.id}>
                <Card className="flex h-full min-w-0 flex-col gap-3 p-4 sm:p-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-start gap-2">
                      <BookMarked className="mt-0.5 size-4 shrink-0 text-ember" aria-hidden />
                      <h2 className="min-w-0 font-serif text-base font-semibold text-ink">
                        <Truncate text={topic.title} kind="title" />
                      </h2>
                    </div>
                    <p className="mt-1.5 break-words text-sm leading-relaxed text-ink-soft">{topic.statement}</p>
                    <TopicTranslationNotice status={topic.translationStatus} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={t("topic_edit_label", { title: topic.title })}
                      onClick={() => {
                        setNotice(null);
                        setEditor({ kind: "edit", topic });
                      }}
                    >
                      {t("topic_edit_action")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-flag"
                      aria-label={t("topic_library_delete_label", { title: topic.title })}
                      onClick={() => {
                        remove.reset();
                        setDeleting(topic);
                      }}
                    >
                      {t("topic_library_delete")}
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
        {remove.isError && !deleting && (
          <p role="alert" className="mt-3 text-[13px] text-flag">
            {apiErrorMessage(t, remove.error)}
          </p>
        )}
      </div>
      {editor && (
        <TopicEditorDialog
          topic={editor.kind === "edit" ? editor.topic : undefined}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            setNotice("saved");
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          open
          danger
          busy={remove.isPending}
          title={t("topic_library_delete_title", { title: deleting.title })}
          body={
            <>
              <p>{t("topic_library_delete_body")}</p>
              {remove.isError && (
                <p className="mt-2 text-flag" role="alert">
                  {apiErrorMessage(t, remove.error)}
                </p>
              )}
            </>
          }
          confirmLabel={t(remove.isPending ? "topic_library_deleting" : "topic_library_delete_confirm")}
          cancelLabel={t("common_cancel")}
          onConfirm={() => {
            if (!remove.isPending) remove.mutate(deleting.id);
          }}
          onCancel={() => {
            if (!remove.isPending) setDeleting(null);
          }}
        />
      )}
    </div>
  );
}
