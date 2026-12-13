import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { AdminActionFilters } from "@/api";
import { adminActionsOptions } from "@/api/queries";
import { Button, Card, Field, Input, Spinner, Truncate } from "@/components/ui";
import { useFormatDate, useT } from "@/i18n";

function toIso(local: string): string | undefined {
  if (local === "") return undefined;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function summary(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function AdminAuditLog() {
  const t = useT();
  const formatDate = useFormatDate();
  const [target, setTarget] = useState("");
  const [since, setSince] = useState("");
  const [until, setUntil] = useState("");
  const [filters, setFilters] = useState<AdminActionFilters>({});

  const feed = useInfiniteQuery(adminActionsOptions(filters));

  const apply = (event: React.FormEvent) => {
    event.preventDefault();
    setFilters({
      since: toIso(since),
      until: toIso(until),
      target: target.trim() || undefined,
    });
  };

  const clear = () => {
    setTarget("");
    setSince("");
    setUntil("");
    setFilters({});
  };

  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end" onSubmit={apply}>
          <Field label={t("admin_audit_target")}>
            <Input
              value={target}
              onChange={(event) => setTarget(event.target.value)}
              placeholder="admin_key"
              maxLength={200}
            />
          </Field>
          <Field label={t("admin_audit_since")}>
            <Input type="datetime-local" value={since} onChange={(event) => setSince(event.target.value)} />
          </Field>
          <Field label={t("admin_audit_until")}>
            <Input type="datetime-local" value={until} onChange={(event) => setUntil(event.target.value)} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit">{t("admin_audit_apply")}</Button>
            <Button type="button" variant="outline" onClick={clear}>
              {t("admin_audit_clear")}
            </Button>
          </div>
        </form>
      </Card>

      {feed.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner className="h-6 w-6" />
        </div>
      ) : feed.isError ? (
        <Card className="p-6 text-sm text-ink-soft">{t("common_error")}</Card>
      ) : items.length === 0 ? (
        <Card className="p-6 text-sm text-ink-soft">{t("admin_audit_empty")}</Card>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id}>
              <Card className="p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[13px] text-ink">
                      <Truncate text={item.action} kind="title" />
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-faint">
                      <Truncate text={item.target} kind="body" />
                    </p>
                  </div>
                  <time className="shrink-0 text-[11.5px] text-ink-faint">{formatDate(item.createdAt)}</time>
                </div>
                <p className="mt-1 text-xs text-ink-faint">
                  {t("admin_audit_actor")}: {item.actorId ?? t("admin_audit_actor_removed")}
                </p>
                {(item.before !== null || item.after !== null) && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-[12.5px] text-ink-soft">{t("admin_audit_diff")}</summary>
                    <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-paper-deep p-3 text-[11.5px] leading-relaxed">
                      {`${t("admin_audit_before")}: ${summary(item.before) ?? "-"}`}
                      {"\n"}
                      {`${t("admin_audit_after")}: ${summary(item.after) ?? "-"}`}
                    </pre>
                  </details>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {feed.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
            {feed.isFetchingNextPage ? <Spinner /> : null}
            {t("admin_audit_load_more")}
          </Button>
        </div>
      )}
    </div>
  );
}
