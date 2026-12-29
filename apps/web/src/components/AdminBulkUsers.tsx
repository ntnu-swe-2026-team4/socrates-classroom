import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AdminUserBulkCreateResult } from "@socrates/contract";
import { ADMIN_USER_BULK_MAX } from "@socrates/contract";
import { bulkCreateAdminUsers } from "@/api";
import { adminUsersScopeOptions } from "@/api/queries";
import { Button, Card, Spinner } from "@/components/ui";
import { ACCOUNT_CSV_EXAMPLE, parseAccountRows } from "@/lib/adminAccounts";
import { useT } from "@/i18n";

export function AdminBulkUsers() {
  const t = useT();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [result, setResult] = useState<AdminUserBulkCreateResult | null>(null);
  const [submittedLines, setSubmittedLines] = useState<number[]>([]);
  const parsed = parseAccountRows(text);
  const tooMany = parsed.rows.length > ADMIN_USER_BULK_MAX;
  const blocked = parsed.rows.length === 0 || tooMany || parsed.invalidLines.length > 0;

  const create = useMutation({
    mutationFn: () => bulkCreateAdminUsers({ rows: parsed.rows }),
    onSuccess: async (data) => {
      setResult(data);
      setText("");
      await queryClient.invalidateQueries({ queryKey: adminUsersScopeOptions.queryKey });
    },
  });

  return (
    <Card>
      <h2 className="mb-stack font-serif text-lg">{t("admin_bulk_title")}</h2>
      <p className="mb-stack text-[13px] leading-relaxed text-ink-soft">{t("admin_bulk_desc")}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!create.isPending && !blocked) {
            setSubmittedLines(parsed.rowLines);
            create.mutate();
          }
        }}
      >
        <textarea
          aria-label={t("admin_bulk_title")}
          className="h-40 w-full rounded-lg border border-line-strong bg-card px-3 py-2 font-mono text-[13px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-ember/60"
          value={text}
          placeholder={ACCOUNT_CSV_EXAMPLE}
          onChange={(event) => {
            setText(event.target.value);
            setResult(null);
            setSubmittedLines([]);
          }}
          spellCheck={false}
        />
        <div className="mt-stack flex flex-wrap items-center gap-stack">
          <Button type="submit" disabled={create.isPending || blocked}>
            {create.isPending ? <Spinner /> : null}
            {t("admin_bulk_submit", { count: parsed.rows.length })}
          </Button>
          {parsed.invalidLines.length > 0 && (
            <p role="alert" className="text-[13px] text-flag">
              {t("admin_bulk_invalid", { lines: parsed.invalidLines.join(", ") })}
            </p>
          )}
          {tooMany && (
            <p role="alert" className="text-[13px] text-flag">
              {t("admin_bulk_too_many", { max: ADMIN_USER_BULK_MAX })}
            </p>
          )}
          {parsed.rows.length === 0 && parsed.invalidLines.length === 0 && (
            <p className="text-[13px] text-ink-faint">{t("admin_bulk_empty")}</p>
          )}
          {create.isError && (
            <p role="alert" className="text-[13px] text-flag">
              {t("common_error")}
            </p>
          )}
        </div>
      </form>
      {result && (
        <div className="mt-stack space-y-stack">
          <p className="text-[13px] text-moss">
            {t("admin_bulk_done", { created: result.created.length, failed: result.failed.length })}
          </p>
          {result.created.length > 0 && (
            <ul className="space-y-inline">
              {result.created.map((row) => (
                <li key={row.user.id} className="rounded-lg border border-line bg-paper-deep px-3 py-2 text-[13px]">
                  <b className="font-serif">{row.user.name}</b>
                  <span className="ml-2 text-ink-soft">{row.user.email}</span>
                  {row.temporaryPassword && (
                    <span className="ml-2 text-ink-soft">
                      {t("admin_bulk_temp_password_colon")}
                      <code className="select-all font-mono text-ink">{row.temporaryPassword}</code>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {result.failed.length > 0 && (
            <div className="text-[13px] text-flag">
              <p>{t("admin_bulk_failed_rows")}</p>
              <ul className="mt-1 space-y-1">
                {result.failed.map((row) => (
                  <li key={row.line}>
                    {t("admin_bulk_failed_line", { line: submittedLines[row.line - 1] ?? row.line })} {row.name}{" "}
                    <span className="text-ink-faint">{`<${row.email}>`}</span> —{" "}
                    {t(row.code === "conflict" ? "admin_bulk_conflict" : "admin_bulk_error")}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
