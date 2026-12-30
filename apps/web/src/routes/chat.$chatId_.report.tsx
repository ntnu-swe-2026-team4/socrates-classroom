import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { apiErrorMessage } from "@/api/errors";
import { soloReportOptions, soloThreadOptions } from "@/api/queries";
import { SoloReportPdfButton } from "@/components/SoloReportPdfButton";
import { SoloReportView } from "@/components/SoloReportView";
import { Button, Pending, ProgressBar } from "@/components/ui";
import { useCreateSoloReport } from "@/hooks/useCreateSoloReport";
import { useT } from "@/i18n";

export const Route = createFileRoute("/chat/$chatId_/report")({
  component: SoloReportPage,
});

function SoloReportPage() {
  const t = useT();
  const { chatId } = Route.useParams();
  const { soloUserId } = Route.useRouteContext();
  const thread = useQuery(soloThreadOptions(soloUserId, chatId));
  const report = useQuery(soloReportOptions(soloUserId, chatId));
  const create = useCreateSoloReport(soloUserId, chatId);
  const data = report.data;
  const shown =
    data?.status === "ready"
      ? data.content
      : data?.status === "pending" || data?.status === "generating"
        ? data.draft
        : undefined;

  const startButton = (label: string) => (
    <Button type="button" disabled={create.isPending} onClick={() => create.mutate()}>
      {label}
    </Button>
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-stack p-card max-md:pt-14">
        <Link
          to="/chat/$chatId"
          params={{ chatId }}
          className="touch-target inline-flex items-center self-start text-[13px] text-ember hover:underline"
        >
          {t("solo_report_back")}
        </Link>
        <header>
          <h1 className="font-serif text-2xl font-semibold text-ink">{t("solo_report_title")}</h1>
          {thread.data?.title && <p className="mt-1 break-words text-[13px] text-ink-faint">{thread.data.title}</p>}
        </header>
        <div aria-live="polite" className="flex flex-col items-start gap-stack">
          {report.isError && (
            <p role="alert" className="text-[14px] text-ember">
              {apiErrorMessage(t, report.error)}
            </p>
          )}
          {create.isError && (
            <p role="alert" className="text-[14px] text-ember">
              {apiErrorMessage(t, create.error)}
            </p>
          )}
          {report.isPending && <Pending label={t("common_loading")} />}
          {data?.status === "none" && startButton(t("solo_report_generate"))}
          {(data?.status === "pending" || data?.status === "generating") && (
            <>
              <p className="text-[14px] text-ink">{t("solo_report_length", { n: data.turns })}</p>
              <div className="w-full">
                <ProgressBar
                  value={data.draft ? 50 : data.status === "generating" ? 10 : 0}
                  label={t(
                    data.draft
                      ? "solo_report_stage_indicators"
                      : data.status === "generating"
                        ? "solo_report_stage_review"
                        : "solo_report_stage_pending",
                  )}
                />
              </div>
            </>
          )}
          {data?.status === "failed" && (
            <>
              <p role="alert" className="text-[14px] text-ink">
                {t(data.error.code === "generation_timeout" ? "solo_report_timeout" : "solo_report_failed")}
              </p>
              {startButton(t("solo_report_retry"))}
            </>
          )}
        </div>
        {shown?.sufficient && <SoloReportPdfButton content={shown} title={thread.data?.title ?? ""} />}
        {data?.status === "ready" && <SoloReportView content={data.content} excerpts={data.excerpts} />}
        {(data?.status === "pending" || data?.status === "generating") && data.draft && (
          <SoloReportView content={data.draft} excerpts={data.excerpts ?? []} />
        )}
      </div>
    </div>
  );
}
