import { useState } from "react";
import { inviteOptions } from "@/api/queries";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, client, persistActivityId } from "@/api";
import { meQueryOptions } from "@/api/me";
import { JoinBackButton } from "@/components/JoinBack";
import { LegalLinks } from "@/components/Legal";
import { Button, Card, Checkbox, Field, Input, PageHeader, Pending, Spinner } from "@/components/ui";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { apiLangOf, useI18n } from "@/i18n";

export const Route = createFileRoute("/join/a/$token")({
  validateSearch: (search: Record<string, unknown>): { draft?: string } => ({
    draft: typeof search.draft === "string" ? search.draft : undefined,
  }),
  component: InvitePage,
});

function InvitePage() {
  const { token } = Route.useParams();
  const { draft } = Route.useSearch();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [tos, setTos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [teacherNotice, setTeacherNotice] = useState<string | null>(null);
  const info = useQuery(inviteOptions(token, apiLangOf(locale)));
  const me = useQuery(meQueryOptions);

  const topic = info.data?.topic;
  const needsName = me.isSuccess && me.data === null;
  const ready = tos && !submitting && (!needsName || name.trim().length > 0);

  async function start() {
    setSubmitting(true);
    setFailed(null);
    try {
      const joined = await client.invites.join({ token, name: name.trim() || undefined, tosAccepted: tos });
      if (joined.kind === "teacher") {
        setTeacherNotice(joined.classroomId);
        return;
      }
      persistActivityId(joined.activityId);
      await navigate({
        to: "/dialogue",
        search: { activityId: joined.activityId, ...(draft ? { q: draft } : {}) },
      });
      void queryClient.invalidateQueries({ queryKey: meQueryOptions.queryKey });
    } catch (error) {
      const code = error instanceof ApiError ? error.code : null;
      setFailed(
        code === "name_taken"
          ? t("join_err_name_taken")
          : code === "activity_finished"
            ? t("join_err_finished")
            : code === "invite_invalid" || code === "invite_expired" || code === "invite_revoked"
              ? t("invite_invalid")
              : code === "classroom_banned"
                ? t("api_err_classroom_banned")
                : t("join_failed"),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        width="max-w-xl"
        eyebrow={t("invite_eyebrow")}
        title={
          info.isPending || topic ? (info.data?.classroomName ?? t("invite_eyebrow")) : t("join_unavailable_title")
        }
      />
      <div className="mx-auto w-full max-w-xl px-6 py-8">
        <Card className="p-7">
          {info.isPending ? (
            <Pending label={t("common_loading")} />
          ) : info.isError || !topic ? (
            <div className="flex flex-col items-start gap-4">
              <p className="text-[15px] text-ink-soft">{t("invite_invalid")}</p>
              <JoinBackButton />
            </div>
          ) : info.data.finishedAt ? (
            <div className="flex flex-col items-start gap-4">
              <h2 className="font-serif text-2xl leading-snug">{t("invite_finished_title")}</h2>
              <p className="text-[15px] leading-relaxed text-ink-soft">{t("invite_finished_hint")}</p>
              <JoinBackButton />
            </div>
          ) : teacherNotice ? (
            <div className="flex flex-col items-start gap-4">
              <h2 className="font-serif text-2xl leading-snug">{t("join_teacher_title")}</h2>
              <p className="text-[15px] leading-relaxed text-ink-soft">{t("join_teacher_hint")}</p>
              <Button
                variant="outline"
                onClick={() =>
                  void navigate({ to: "/classrooms/$classroomId", params: { classroomId: teacherNotice } })
                }
              >
                {t("join_teacher_goto")}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <div>
                <p className="text-xs tracking-wider text-ink-faint">{t("join_title")}</p>
                <h2 className="mt-1 font-serif text-2xl leading-snug">{topic.title}</h2>
                <p className="mt-4 border-l-2 border-ember-deep pl-4 font-serif text-[15px] leading-8 text-ink-soft">
                  {topic.summary ?? topic.statement}
                </p>
                <TopicTranslationNotice status={topic.translationStatus} />
              </div>
              {failed && (
                <p role="alert" className="text-[13px] text-flag">
                  {failed}
                </p>
              )}
              {needsName && (
                <Field label={t("join_name_label")}>
                  <Input
                    value={name}
                    placeholder={t("join_name_placeholder")}
                    maxLength={24}
                    onChange={(event) => setName(event.target.value)}
                  />
                </Field>
              )}
              <Checkbox label={t("join_tos")} checked={tos} onCheckedChange={setTos} />
              <LegalLinks
                className="text-[12px] leading-relaxed text-ink-faint"
                linkClassName="underline underline-offset-2 hover:text-ink"
              />
              <Button size="lg" disabled={!ready} onClick={() => void start()}>
                {submitting ? <Spinner /> : t("join_start")}
              </Button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
