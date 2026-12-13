import { useInfiniteQuery } from "@tanstack/react-query";
import type { FeedbackEntry, FeedbackRating } from "@socrates/contract";
import { adminFeedbackOptions } from "@/api/queries";
import { Button, Card, Spinner } from "@/components/ui";
import { useFormatDate, useT } from "@/i18n";

const RATING_TONES: Record<FeedbackRating, string> = {
  bad: "bg-flag-wash text-flag",
  poor: "bg-flag-wash text-flag",
  ok: "bg-paper-deep text-ink-soft",
  good: "bg-moss-wash text-moss",
  great: "bg-moss-wash text-moss",
};

function EntryCard({ entry }: { entry: FeedbackEntry }) {
  const t = useT();
  const formatDate = useFormatDate();
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] ${RATING_TONES[entry.rating]}`}>
          {t(`feedback_rating_${entry.rating}`)}
        </span>
        <span className="rounded-full bg-paper-deep px-2.5 py-0.5 text-[11.5px] text-ink-faint">
          {t(entry.mode === "guest" ? "feedback_mode_guest" : "feedback_mode_user")}
        </span>
        {entry.route && (
          <span className="truncate text-[11.5px] text-ink-faint" title={entry.route}>
            {t("feedback_route")}: <code className="font-mono">{entry.route}</code>
          </span>
        )}
        <span className="ml-auto text-[11.5px] text-ink-faint">{formatDate(entry.createdAt)}</span>
      </div>
      <p className="mt-3 text-sm leading-relaxed break-words whitespace-pre-wrap text-ink">{entry.message}</p>
      {(entry.email || entry.userAgent || entry.userId) && (
        <p
          className="mt-2 truncate text-[11.5px] text-ink-faint"
          title={[entry.userId, entry.email, entry.userAgent].filter(Boolean).join(" · ")}
        >
          {entry.userId && (
            <>
              <code className="font-mono">{entry.userId}</code>
              {" · "}
            </>
          )}
          {entry.email ?? "—"}
          {entry.userAgent ? ` · ${entry.userAgent}` : ""}
        </p>
      )}
    </Card>
  );
}

export function AdminFeedbackInbox() {
  const t = useT();
  const feed = useInfiniteQuery(adminFeedbackOptions);

  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const total = feed.data?.pages[0]?.total ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-[17px] text-ink">{t("feedback_admin_page")}</h2>
        <p className="mt-1 text-[13px] text-ink-soft">{t("feedback_admin_intro")}</p>
        {total !== null && (
          <p className="mt-2 text-[13px] font-medium text-ink-soft tabular-nums">
            {t("feedback_admin_total", { count: total })}
          </p>
        )}
      </div>
      {feed.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner className="h-6 w-6" />
        </div>
      ) : feed.isError ? (
        <Card className="p-6 text-sm text-ink-soft">{t("common_error")}</Card>
      ) : items.length === 0 ? (
        <Card className="p-6 text-sm text-ink-soft">{t("feedback_admin_empty")}</Card>
      ) : (
        <>
          <ul className="space-y-3">
            {items.map((entry) => (
              <li key={entry.id}>
                <EntryCard entry={entry} />
              </li>
            ))}
          </ul>
          {feed.hasNextPage && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => void feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
                {t("feedback_admin_load_more")}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
