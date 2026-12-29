import { adminOverviewOptions } from "@/api/queries";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { AdminOverview } from "@socrates/contract";
import { meOf } from "@/api/me";
import { AdminAuditLog } from "@/components/AdminAuditLog";
import { AdminProviderKeys } from "@/components/AdminProviderKeys";
import { AdminSystemHealth } from "@/components/AdminSystemHealth";
import { AdminSystemTopics } from "@/components/AdminSystemTopics";
import { AdminUsers } from "@/components/AdminUsers";
import { UsageObservation } from "@/components/usage/UsageObservation";
import { NotificationComposer } from "@/components/Notifications";
import { Card, PageHeader, Spinner, cn } from "@/components/ui";
import { ADMIN_SECTIONS, type AdminTab } from "@/lib/adminSections";
import { useT } from "@/i18n";

const TABS = ADMIN_SECTIONS.map((section) => section.tab);

export const Route = createFileRoute("/admin")({
  validateSearch: (search: Record<string, unknown>): { tab?: AdminTab } => ({
    tab: TABS.find((tab) => tab === search.tab && tab !== "overview"),
  }),
  beforeLoad: async ({ context, location }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login", search: { next: location.href }, replace: true });
    if (!me.isAdmin) throw redirect({ to: "/classrooms" });
  },
  component: AdminConsolePage,
});

function AdminConsolePage() {
  const t = useT();
  const { tab = "overview" } = Route.useSearch();
  return (
    <div className="min-h-full pb-16">
      <PageHeader width="max-w-5xl" eyebrow={t("admin_eyebrow")} title={t("admin_title")} />
      <div className="mx-auto w-full max-w-5xl px-6 pt-8">
        <nav aria-label={t("admin_tabs")} className="mb-6 flex flex-wrap gap-2">
          {ADMIN_SECTIONS.map((section) => {
            const Icon = section.icon;
            return (
              <Link
                key={section.tab}
                to="/admin"
                search={section.tab === "overview" ? {} : { tab: section.tab }}
                activeOptions={{ exact: true, includeSearch: true }}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ember/60",
                  tab === section.tab
                    ? "border-ember-deep bg-ember-wash font-semibold text-ink"
                    : "border-line-strong bg-card text-ink-soft hover:border-ember-deep hover:text-ink",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {t(section.label)}
              </Link>
            );
          })}
        </nav>
        {tab === "overview" && <Overview />}
        {tab === "users" && <AdminUsers />}
        {tab === "topics" && <AdminSystemTopics />}
        {tab === "providers" && (
          <div className="space-y-6">
            <AdminSystemHealth />
            <AdminProviderKeys />
          </div>
        )}
        {tab === "audit" && <AdminAuditLog />}
        {tab === "usage" && <UsageObservation variant="admin" />}
        {tab === "notify" && <NotificationComposer />}
      </div>
    </div>
  );
}

function Overview() {
  const t = useT();
  const overview = useQuery(adminOverviewOptions);
  if (overview.isPending) {
    return (
      <div className="flex justify-center py-10">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }
  if (overview.isError) {
    return <Card className="p-6 text-sm text-ink-soft">{t("common_error")}</Card>;
  }
  const data = overview.data;
  const stats: { key: keyof AdminOverview; label: string; value: number }[] = [
    { key: "users", label: t("admin_stat_users"), value: data.users },
    { key: "classrooms", label: t("admin_stat_classrooms"), value: data.classrooms },
    { key: "runningActivities", label: t("admin_stat_running"), value: data.runningActivities },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {stats.map((stat) => (
        <div key={stat.key} data-stat={stat.key} className="rounded-xl border border-line bg-card px-5 py-4 shadow-sm">
          <span className="block text-[12.5px] text-ink-soft">{stat.label}</span>
          <span className="mt-1 block text-[28px] font-semibold leading-tight tracking-tight text-ink tabular-nums">
            {stat.value}
          </span>
        </div>
      ))}
    </div>
  );
}
