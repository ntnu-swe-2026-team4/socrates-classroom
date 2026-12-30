import type { ReportExcerpt, SoloReportContent, SoloReportDraft } from "@socrates/contract";
import { ReportExcerpts, ReportSpeakerLabel, ReportTurns } from "@/components/ReportTurns";
import { ThinkingHexagon } from "@/components/ThinkingHexagon";
import { Card, Pending } from "@/components/ui";
import { useT } from "@/i18n";
import { SOLO_CRITERIA } from "@/lib/soloReport";
import { indicatorsToGoals } from "@/lib/thinking";

const HEADING = "font-serif text-lg font-semibold text-ink";

export function SoloReportView({
  content,
  excerpts,
}: {
  content: SoloReportContent | SoloReportDraft;
  excerpts: readonly ReportExcerpt[];
}) {
  const t = useT();
  if (!content.sufficient) return <p className="text-[14px] text-ink-soft">{t("solo_report_insufficient")}</p>;

  const current = content.currentPosition;
  const start = content.journey.length > 1 ? content.journey[0] : undefined;

  return (
    <ReportExcerpts value={new Map(excerpts.map((item) => [item.turn, item]))}>
      <ReportSpeakerLabel value="solo_report_you">
        <div className="flex min-w-0 flex-col gap-stack wrap-anywhere">
          <Card className="p-card">
            <h2 className="text-[12.5px] font-medium text-moss">{t("solo_report_question")}</h2>
            <p className="mt-1 font-serif text-xl font-semibold text-ink">{content.question}</p>
            {current && (
              <dl className="mt-3 grid gap-stack sm:grid-cols-2">
                {start && (
                  <div>
                    <dt className="text-[12.5px] font-medium text-moss">{t("solo_report_start")}</dt>
                    <dd className="mt-1 text-[14px] text-ink-soft">{start.stance}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-[12.5px] font-medium text-moss">{t("solo_report_now")}</dt>
                  <dd className="mt-1 text-[14px] font-medium text-ink">{current}</dd>
                </div>
              </dl>
            )}
            {content.framing && (
              <>
                <h3 className="mt-3 text-[12.5px] font-medium text-moss">{t("solo_report_framing")}</h3>
                <p className="mt-1 text-[14px] text-ink">{content.framing.text}</p>
                <ReportTurns turns={content.framing.turns} />
              </>
            )}
          </Card>

          {content.journey.length > 0 && (
            <Card className="p-card">
              <h2 className={HEADING}>{t("solo_report_journey")}</h2>
              <ol className="mt-3 flex flex-col gap-stack">
                {content.journey.map((step) => (
                  <li key={`${step.turn}:${step.stance}`}>
                    {step.prompt && (
                      <p className="mb-2 text-[12.5px] text-ink-faint">
                        {t("solo_report_prompted", { prompt: step.prompt })}
                      </p>
                    )}
                    <p className="text-[14px] font-medium text-ink">{step.stance}</p>
                    <ReportTurns turns={[step.turn]} />
                  </li>
                ))}
              </ol>
            </Card>
          )}

          {content.reasons.length > 0 && (
            <Card className="p-card">
              <h2 className={HEADING}>{t("solo_report_reasons")}</h2>
              <ul className="mt-3 flex flex-col gap-stack">
                {content.reasons.map((reason) => (
                  <li key={reason.text}>
                    <p className="text-[14px] text-ink">{reason.text}</p>
                    <ReportTurns turns={reason.turns} />
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {content.openQuestions.length > 0 && (
            <Card className="p-card">
              <h2 className={HEADING}>{t("solo_report_next")}</h2>
              <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[14px] text-ink">
                {content.openQuestions.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
            </Card>
          )}

          {"indicators" in content ? (
            <ThinkingHexagon goals={indicatorsToGoals(content.indicators)} criteria={SOLO_CRITERIA} />
          ) : (
            <Card className="p-card">
              <Pending label={t("solo_report_indicators_pending")} />
              <p aria-hidden className="text-center text-[13px] text-ink-faint">
                {t("solo_report_indicators_pending")}
              </p>
            </Card>
          )}
        </div>
      </ReportSpeakerLabel>
    </ReportExcerpts>
  );
}
