import { useQuery } from "@tanstack/react-query";
import type { AdminHealth, LlmFailureClass, StorageHealthState } from "@socrates/contract";
import { HeartPulse } from "lucide-react";
import { adminHealthOptions } from "@/api/queries";
import { Card } from "@/components/ui";
import { useT } from "@/i18n";

const FAILURE_KEY: Record<LlmFailureClass, `health_failure_${LlmFailureClass}`> = {
  rate_limit: "health_failure_rate_limit",
  quota: "health_failure_quota",
  credit: "health_failure_credit",
  general: "health_failure_general",
};

const STORAGE_KEY: Record<StorageHealthState, `health_storage_${StorageHealthState}`> = {
  ok: "health_storage_ok",
  warning: "health_storage_warning",
  critical: "health_storage_critical",
  unknown: "health_storage_unknown",
};

const credentialLabel = (credential: string): `health_credential_${"platform" | "admin"}` =>
  credential === "platform" ? "health_credential_platform" : "health_credential_admin";

const floorEpsilon = (value: number): number => 4 * Number.EPSILON * Math.abs(value);

const fixedFloor = (value: number, digits: number): string => {
  const factor = 10 ** digits;
  const scaled = value * factor;
  return (Math.floor(scaled + floorEpsilon(scaled)) / factor).toFixed(digits);
};

export const gigabytesOf = (bytes: number): string => `${fixedFloor(bytes / 1e9, 2)} GB`;

export const usedSizeOf = (bytes: number): string => {
  if (bytes >= 1e9) return gigabytesOf(bytes);
  if (bytes >= 1e6) return `${fixedFloor(bytes / 1e6, 1)} MB`;
  if (bytes >= 1e3) return `${fixedFloor(bytes / 1e3, 1)} KB`;
  return `${bytes} B`;
};

export const percentOf = (bytes: number, limitBytes: number): string => {
  const percent = (bytes / limitBytes) * 100;
  if (percent <= 0) return "0%";
  if (percent < 0.01) return "<0.01%";
  if (percent < 1) return `${fixedFloor(percent, 2)}%`;
  return `${Math.floor(percent + floorEpsilon(percent))}%`;
};

function HealthLine({ alert, children }: { alert?: boolean; children: string }) {
  return (
    <p role={alert ? "alert" : undefined} className="text-[13px] leading-relaxed text-ink-soft">
      {children}
    </p>
  );
}

export function AdminSystemHealth() {
  const t = useT();
  const health = useQuery(adminHealthOptions);

  if (health.isError) {
    return (
      <Card>
        <HealthTitle />
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-stack py-3 text-[13px] text-ink-faint"
        >
          <span>{t("health_error")}</span>
          <button
            type="button"
            onClick={() => void health.refetch()}
            className="text-ink-soft underline underline-offset-2 hover:text-ink"
          >
            {t("health_retry")}
          </button>
        </div>
      </Card>
    );
  }

  const data: AdminHealth | undefined = health.data;
  return (
    <Card data-testid="admin-system-health">
      <HealthTitle />
      {!data ? (
        <HealthLine>{t("health_loading")}</HealthLine>
      ) : (
        <div className="space-y-section">
          <section aria-label={t("health_ledger_title")} className="space-y-inline">
            <h4 className="text-[12px] uppercase tracking-wide text-ink-faint">{t("health_ledger_title")}</h4>
            {data.ledger.degraded && <HealthLine alert>{t("health_ledger_degraded")}</HealthLine>}
            {!data.ledger.degraded &&
              data.ledger.credentials.length > 0 &&
              data.ledger.credentials.every((entry) => !entry.cooldown) && (
                <HealthLine>{t("health_ledger_healthy")}</HealthLine>
              )}
            {data.ledger.credentials.length === 0 && <HealthLine>{t("health_empty")}</HealthLine>}
            {data.ledger.credentials.length > 0 && (
              <ul className="divide-y divide-line">
                {data.ledger.credentials.map((entry) => (
                  <li
                    key={`${entry.credential}:${entry.provider}:${entry.model}`}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2"
                  >
                    <div className="min-w-0">
                      <span className="text-[13px] font-medium text-ink">{t(credentialLabel(entry.credential))}</span>
                      <span className="ml-2 font-mono text-[12px] text-ink-faint">
                        {entry.provider} · {entry.model}
                      </span>
                    </div>
                    <div className="text-right text-[13px]">
                      {entry.cooldown ? (
                        <span role="alert" className="font-medium text-flag">
                          {t("health_state_cooldown")}
                        </span>
                      ) : (
                        <span className="text-ink-soft">{t("health_state_ready")}</span>
                      )}
                      <span className="ml-2 text-[12px] text-ink-faint">
                        {t("health_in_flight", { n: entry.inFlight })}
                        {entry.cooldown && entry.failureClass
                          ? ` · ${t(FAILURE_KEY[entry.failureClass])} (${t("health_failures", { n: entry.failures })})`
                          : ""}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-label={t("health_storage_title")} className="space-y-inline">
            <h4 className="text-[12px] uppercase tracking-wide text-ink-faint">{t("health_storage_title")}</h4>
            {data.storage.state !== "unknown" && (
              <HealthLine alert={data.storage.state === "critical"}>
                {t("health_storage_usage", {
                  used: usedSizeOf(data.storage.bytes),
                  limit: gigabytesOf(data.storage.limitBytes),
                  percent: percentOf(data.storage.bytes, data.storage.limitBytes),
                })}
              </HealthLine>
            )}
            <HealthLine alert={data.storage.state === "warning" || data.storage.state === "critical"}>
              {t(STORAGE_KEY[data.storage.state])}
            </HealthLine>
          </section>
        </div>
      )}
    </Card>
  );
}

function HealthTitle() {
  const t = useT();
  return (
    <h3 className="mb-3 flex items-center gap-inline font-serif text-base text-ink">
      <HeartPulse className="size-4 text-ink-soft" aria-hidden />
      {t("health_panel_title")}
    </h3>
  );
}
