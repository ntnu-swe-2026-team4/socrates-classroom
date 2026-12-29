import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { meOf } from "@/api/me";
import { myReportsOptions } from "@/api/queries";
import { EmptyPanel, LoadMore, PanelState } from "@/components/ClassroomCommunity";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { PageHeader } from "@/components/ui";
import { apiLangOf, useFormatDate, useI18n } from "@/i18n";

export const Route = createFileRoute("/reports")({
  beforeLoad: async ({ context, location }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login", search: { next: location.href }, replace: true });
    return { userId: me.id };
  },
  component: ReportsPage,
});

function ReportsPage() {
  const { userId } = Route.useRouteContext();
  const { t, locale } = useI18n();
  const formatDate = useFormatDate();
  const reports = useInfiniteQuery(myReportsOptions(userId, apiLangOf(locale)));
  const items = reports.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        width="max-w-5xl"
        eyebrow={t("nav_classrooms")}
        title={t("room_my_reports")}
        description={t("reports_intro")}
      />
      <div className="mx-auto w-full max-w-5xl space-y-3 px-6 pt-8">
        <PanelState pending={reports.isPending} error={reports.isError} retry={() => void reports.refetch()} />
        {reports.isSuccess && !items.length && <EmptyPanel>{t("room_my_reports_empty")}</EmptyPanel>}
        {items.length > 0 && (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
            {items.map((report) => (
              <li key={report.activityId}>
                <Link
                  to="/report/$id"
                  params={{ id: report.activityId }}
                  className="block px-4 py-3 outline-none hover:bg-paper-deep focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ember"
                >
                  <p className="break-words font-serif text-base text-ink">{report.topicTitle}</p>
                  <TopicTranslationNotice status={report.translationStatus} />
                  <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-soft">
                    <span className="break-words">{report.classroomName}</span>
                    {report.finishedAt && <time dateTime={report.finishedAt}>{formatDate(report.finishedAt)}</time>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {reports.hasNextPage && (
          <LoadMore pending={reports.isFetchingNextPage} onClick={() => void reports.fetchNextPage()} />
        )}
      </div>
    </div>
  );
}
