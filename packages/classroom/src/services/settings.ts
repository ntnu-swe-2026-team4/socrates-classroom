import { ReportAxesPolicySchema, type ReportAxes, type ReportAxesPolicy } from "@socrates/contract";
import { batchWithAdminAction, type AdminActionEntry, type Db, one } from "@socrates/lib";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { fail, nowIso } from "@socrates/lib";

const REPORT_AXES_KEY = "report_axes";

export async function reportAxesPolicyOf(db: Db): Promise<ReportAxesPolicy> {
  const row = await one<{ value: string }>(db, "SELECT value FROM settings WHERE key = $key", {
    key: REPORT_AXES_KEY,
  });
  const parsed = ReportAxesPolicySchema.safeParse(row?.value);
  return parsed.success ? parsed.data : gatewayConfig.report.axes;
}

export async function setReportAxesPolicy(db: Db, value: ReportAxesPolicy, audit: AdminActionEntry): Promise<void> {
  await batchWithAdminAction(
    db,
    [
      {
        sql: `INSERT INTO settings (key, value, updated_at) VALUES ($key, $value, $at)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        params: { key: REPORT_AXES_KEY, value, at: nowIso() },
      },
    ],
    audit,
  );
}

export async function reportAxesFor(db: Db, requested?: ReportAxes): Promise<ReportAxes> {
  const policy = await reportAxesPolicyOf(db);
  if (policy === "both") return requested ?? "ai";
  if (requested !== undefined && requested !== policy) fail(422, "report_axes_not_allowed");
  return policy;
}
