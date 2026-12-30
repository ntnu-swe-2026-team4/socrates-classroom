import type { StudentReport, TeacherReport } from "@socrates/contract";
import { useId, useRef, useState } from "react";
import {
  activityOptions,
  backgroundTasksScopeOptions,
  classroomsOptions,
  reportOptions,
  reportScopeOptions,
} from "@/api/queries";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ClassReportAxis,
  Engagement,
  EngagementVisibility,
  ReportPosition,
  ReportStatusResponse,
  StudentAnalysis,
  ViolationSlice,
} from "@/api";
import { meOf } from "@/api/me";
import { client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { ReportExcerpts, ReportTurns } from "@/components/ReportTurns";
import { StanceConstellation } from "@/components/StanceConstellation";
import { TopicTranslationNotice } from "@/components/TopicTranslationNotice";
import { ThinkingHexagon } from "@/components/ThinkingHexagon";
import { Card, Checkbox, PageShell, ProgressBar, Segmented, Spinner, cn } from "@/components/ui";
import { apiLangOf, useI18n, useT } from "@/i18n";
import { ENGAGEMENT_DIMENSIONS } from "@/lib/engagement";
import { indicatorsToGoals } from "@/lib/thinking";
import { downloadReportPdf, reportChartSvg } from "@/lib/reportPdf";
import { VIOLATION_BADGE_CLASS, VIOLATION_LABEL_KEYS, VIOLATION_SEVERITY } from "@/lib/violation";

export const Route = createFileRoute("/report/$id")({
  beforeLoad: async ({ context, location }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login", search: { next: location.href }, replace: true });
  },
  component: ReportPage,
});

function ReportPage() {
  const { t, locale } = useI18n();
  const { id } = Route.useParams();
  const [view, setView] = useState<"group" | "individual">("group");
  const [studentIdx, setStudentIdx] = useState(0);
  const guidanceId = useId();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const presetAxesId = useId();
  const emergentAxesId = useId();
  const reportRef = useRef<HTMLDivElement>(null);
  const savingVisibility = useIsMutating({ mutationKey: ["engagement-visibility", id] }) > 0;
  const report = useQuery(reportOptions(id, apiLangOf(locale)));
  const failed = report.data?.status === "failed";
  const activity = useQuery({ ...activityOptions(id, apiLangOf(locale)), enabled: failed });
  const rooms = useQuery({ ...classroomsOptions(apiLangOf(locale)), enabled: failed });
  const queryClient = useQueryClient();
  const retry = useMutation({
    mutationFn: async () => (await client.activity.retry({ id })).body,
    onSuccess: async (result) => {
      if (result.status === "started" || result.status === "generating") {
        queryClient.setQueryData<ReportStatusResponse>(reportOptions(id, apiLangOf(locale)).queryKey, {
          status: "pending",
        });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: reportScopeOptions(id).queryKey }),
        queryClient.invalidateQueries({ queryKey: backgroundTasksScopeOptions.queryKey }),
      ]);
    },
  });

  if (failed && (activity.isPending || rooms.isPending)) {
    return (
      <PageShell>
        <h1 className="font-serif text-2xl font-semibold text-ink">{t("bg_task_report")}</h1>
        <Card className="text-sm text-ink-soft">
          <p role="status">{t("report_generating")}</p>
        </Card>
      </PageShell>
    );
  }
  if (report.isError) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-stack px-gutter text-center text-[15px] text-ink-soft">
        <p>{apiErrorMessage(t, report.error)}</p>
        <button
          type="button"
          onClick={() => report.refetch()}
          className="cursor-pointer touch-target max-w-full rounded-full border border-line-strong bg-paper-deep px-4 py-1.5 text-[13px] text-ink transition-colors hover:text-ember"
        >
          {t("report_retry")}
        </button>
      </div>
    );
  }
  if (failed) {
    const isTeacher =
      activity.data != null &&
      rooms.data?.some((room) => room.id === activity.data.classroomId && room.role === "teacher") === true;
    const failureCode = report.data?.status === "failed" ? report.data.error.code : null;
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-stack px-gutter text-center text-[15px] text-ink-soft">
        {isTeacher ? (
          <>
            <p>{failureCode === "generation_timeout" ? t("report_failed_timeout") : t("report_failed_other")}</p>
            <button
              type="button"
              disabled={retry.isPending}
              onClick={() => retry.mutate()}
              className="cursor-pointer touch-target max-w-full rounded-full border border-line-strong bg-paper-deep px-4 py-1.5 text-[13px] text-ink transition-colors hover:text-ember disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("report_regenerate")}
            </button>
            {retry.isError && (
              <p role="alert" className="text-[13px] text-flag">
                {apiErrorMessage(t, retry.error)}
              </p>
            )}
          </>
        ) : (
          <p>{t("report_failed_student")}</p>
        )}
      </div>
    );
  }
  const data = report.data?.status === "ready" || report.data?.status === "partial" ? report.data.report : undefined;
  if (!data) {
    const progress = report.data?.status === "generating" ? report.data.progress : 0;
    return (
      <PageShell>
        <div className="flex flex-wrap items-center justify-between gap-stack">
          <h1 className="font-serif text-2xl font-semibold text-ink">{t("bg_task_report")}</h1>
        </div>
        <Card className="flex flex-col gap-stack">
          <div className="flex items-center gap-inline text-[14px] text-ink-soft">
            <Spinner pattern="sparkle" className="text-ember" />
            <p role="status">{t("report_generating")}</p>
          </div>
          <div className="max-w-md">
            <ProgressBar value={progress} label={t("report_progress", { n: progress })} />
          </div>
          <p className="text-[12.5px] text-ink-faint">{t("bg_task_report_hint")}</p>
        </Card>
      </PageShell>
    );
  }
  const isTeacherView = data.role === "teacher";
  const guestPseudonyms = isTeacherView
    ? new Set(
        data.students.filter((student) => student.participantKind === "guest").map((student) => student.pseudonym),
      )
    : new Set<string>();
  const selectedStudent = isTeacherView
    ? (data.students[Math.min(studentIdx, data.students.length - 1)] ?? data.students[0])
    : undefined;
  const person = isTeacherView ? selectedStudent : data;
  if (person === undefined && !isTeacherView) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-stack px-gutter text-center text-[15px] text-ink-soft">
        <p>{t("common_error")}</p>
      </div>
    );
  }

  return (
    <PageShell ref={reportRef}>
      <div className="flex flex-wrap items-center justify-between gap-stack">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink">{t("report_title")}</h1>
          <p className="mt-1 text-[13px] text-ink-faint">{data.topicTitle}</p>
          <TopicTranslationNotice status={data.translationStatus} />
        </div>
        {isTeacherView && (
          <Segmented
            label={t("report_title")}
            value={view}
            onChange={setView}
            items={[
              { value: "group", label: t("report_group") },
              { value: "individual", label: t("report_individual") },
            ]}
          />
        )}
      </div>

      {isTeacherView && <EngagementSharing activityId={id} visibility={data.engagementVisibility} />}

      <div className="flex flex-wrap gap-inline" aria-busy={exporting}>
        {isTeacherView && view === "group" && (
          <button
            type="button"
            disabled={exporting || savingVisibility}
            className="touch-target max-w-full rounded-full border border-line-strong px-4 py-2 text-sm disabled:opacity-50"
            onClick={() => {
              setExporting(true);
              setExportError(false);
              void Promise.resolve()
                .then(() => {
                  const chart = reportRef.current ? reportChartSvg(reportRef.current) : null;
                  if (data.classReport?.axes.length && !chart) throw new Error("Report chart unavailable");
                  return downloadReportPdf({ kind: "group", report: data, chart }, locale);
                })
                .catch(() => setExportError(true))
                .finally(() => setExporting(false));
            }}
          >
            {t("report_pdf_group")}
          </button>
        )}
        {person && (!isTeacherView || view === "individual") && (
          <button
            type="button"
            disabled={exporting || savingVisibility}
            className="touch-target max-w-full rounded-full border border-line-strong px-4 py-2 text-sm disabled:opacity-50"
            onClick={() => {
              setExporting(true);
              setExportError(false);
              void downloadReportPdf({ kind: "person", report: data, person }, locale)
                .catch(() => setExportError(true))
                .finally(() => setExporting(false));
            }}
          >
            {t("report_pdf_person")}
          </button>
        )}
        {isTeacherView && data.students.length > 0 && (
          <button
            type="button"
            disabled={exporting || savingVisibility}
            className="touch-target max-w-full rounded-full border border-line-strong px-4 py-2 text-sm disabled:opacity-50"
            onClick={() => {
              setExporting(true);
              setExportError(false);
              void downloadReportPdf({ kind: "all", report: data }, locale)
                .catch(() => setExportError(true))
                .finally(() => setExporting(false));
            }}
          >
            {t("report_pdf_all")}
          </button>
        )}
        {exporting && <p role="status">{t("report_pdf_generating")}</p>}
        {exportError && <p role="alert">{t("report_pdf_error")}</p>}
      </div>

      {!isTeacherView && person && (
        <section className="flex flex-col gap-section">
          <p className="text-[14px] text-ink-soft">{person.participantName}</p>
          <IndividualReport key={id} person={person} />
        </section>
      )}

      {isTeacherView && view === "group" && (
        <section className="flex flex-col gap-section">
          {data.classReport ? (
            <>
              <div className="flex flex-col gap-inline">
                <h2 className="font-serif text-lg font-semibold text-ink">{t("report_overview")}</h2>
                {data.classReport.overview.map((line) => (
                  <p key={line} className="text-[14.5px] leading-relaxed text-ink-soft">
                    {line}
                  </p>
                ))}
              </div>

              {(() => {
                const presetAxes = data.classReport.axes ?? [];
                const emergentAxes = data.classReport.emergentAxes ?? [];
                const allAxes = [...presetAxes, ...emergentAxes];
                if (allAxes.length === 0) return null;
                return (
                  <>
                    <StanceConstellation key={id} axes={allAxes} />
                    <div className="flex flex-col gap-stack">
                      <h2 className="font-serif text-lg font-semibold text-ink">{t("report_axes")}</h2>
                      {presetAxes.length > 0 && (
                        <section aria-labelledby={presetAxesId} className="flex flex-col gap-stack">
                          <h3 id={presetAxesId} className="text-[15px] font-semibold text-ink">
                            {t("report_preset_axes")}
                          </h3>
                          <AxisCards axes={presetAxes} guestPseudonyms={guestPseudonyms} />
                        </section>
                      )}
                      {emergentAxes.length > 0 && (
                        <section aria-labelledby={emergentAxesId} className="flex flex-col gap-stack">
                          <h3 id={emergentAxesId} className="text-[15px] font-semibold text-ink">
                            {t("report_emergent_axes")}
                          </h3>
                          <AxisCards axes={emergentAxes} guestPseudonyms={guestPseudonyms} />
                        </section>
                      )}
                    </div>
                  </>
                );
              })()}

              {data.classReport.unstated.length > 0 && (
                <div className="flex flex-col gap-inline">
                  <h2 className="font-serif text-lg font-semibold text-ink">{t("report_unstated")}</h2>
                  <p className="text-[14px] text-ink-soft">{data.classReport.unstated.join("、")}</p>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-line bg-card p-card">
              <p className="text-[14px] text-ink-soft">{t("report_partial")}</p>
            </div>
          )}
          {data.engagementVisibility.classReport && (
            <ClassEngagement
              rows={data.students.map((student) => ({
                pseudonym: student.pseudonym,
                isGuest: student.participantKind === "guest",
                engagement: student.engagement.visibility === "shown" ? student.engagement.value : null,
              }))}
            />
          )}
        </section>
      )}

      {isTeacherView && view === "individual" && person && (
        <section className="flex flex-col gap-section">
          <div className="flex flex-wrap gap-inline">
            {data.students.map((student, index) => (
              <button
                type="button"
                key={student.participantId}
                onClick={() => setStudentIdx(index)}
                aria-current={student === selectedStudent}
                aria-describedby={student === selectedStudent && student.dialogueGuidance ? guidanceId : undefined}
                className={cn(
                  "touch-target max-w-full rounded-full border px-3.5 py-1.5 text-[13px] transition-colors",
                  student === selectedStudent
                    ? "border-ember bg-ember-wash font-medium text-ember"
                    : "border-line bg-card text-ink-soft",
                )}
              >
                {student.participantName}{" "}
                {student.participantKind === "guest" && (
                  <span className="border border-line-strong bg-paper px-1.5 py-0.5 text-[11px] font-medium text-ink">
                    {t("guest_badge")}
                  </span>
                )}{" "}
                {student.participantName === student.pseudonym ? null : (
                  <span className="text-ink-faint">· {student.pseudonym}</span>
                )}
              </button>
            ))}
          </div>
          {selectedStudent?.dialogueGuidance && (
            <p id={guidanceId} className="text-sm text-ink-soft">
              {t("guidance_report", { level: t(`guidance_${selectedStudent.dialogueGuidance}_label`) })}
            </p>
          )}
          <IndividualReport key={"participantId" in person ? person.participantId : id} person={person} />
        </section>
      )}
    </PageShell>
  );
}

function IndividualReport({ person }: { person: StudentReport | TeacherReport["students"][number] }) {
  const excerpts = new Map(person.excerpts?.map((item) => [item.turn, item]));
  return (
    <ReportExcerpts value={excerpts}>
      <Positions positions={person.positions} />
      {person.indicators && <ThinkingHexagon goals={indicatorsToGoals(person.indicators)} />}
      <Analysis analysis={person.analysis} violations={person.violations} />
      {person.engagement.visibility === "shown" && <EngagementPanel engagement={person.engagement.value} />}
    </ReportExcerpts>
  );
}

function EngagementSharing({ activityId, visibility }: { activityId: string; visibility: EngagementVisibility }) {
  const t = useT();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationKey: ["engagement-visibility", activityId],
    mutationFn: (next: EngagementVisibility) => client.activity.setEngagementVisibility({ id: activityId, ...next }),
    onSuccess: (saved) =>
      queryClient.setQueriesData<ReportStatusResponse>(
        { queryKey: reportScopeOptions(activityId).queryKey },
        (current) => {
          if (current?.status === "ready" && current.report.role === "teacher") {
            return { ...current, report: { ...current.report, engagementVisibility: saved } };
          }
          if (current?.status === "partial" && current.report.role === "teacher") {
            return { ...current, report: { ...current.report, engagementVisibility: saved } };
          }
          return current;
        },
      ),
  });
  const shown = save.isPending && save.variables ? save.variables : visibility;
  const toggle = (patch: Partial<EngagementVisibility>) => {
    if (!save.isPending) save.mutate({ ...shown, ...patch });
  };
  return (
    <fieldset
      aria-busy={save.isPending}
      className="flex flex-wrap items-center gap-x-stack gap-y-inline rounded-2xl border border-line bg-card p-card"
    >
      <legend className="sr-only">{t("report_engagement_share")}</legend>
      <span aria-hidden className="text-[13px] font-medium text-ink">
        {t("report_engagement_share")}
      </span>
      <Checkbox
        label={t("report_engagement_share_class")}
        checked={shown.classReport}
        onCheckedChange={(classReport) => toggle({ classReport })}
      />
      <Checkbox
        label={t("report_engagement_share_student")}
        checked={shown.student}
        onCheckedChange={(student) => toggle({ student })}
      />
      {save.isError && (
        <p role="alert" className="text-[13px] text-flag">
          {t("report_engagement_share_failed")}
        </p>
      )}
    </fieldset>
  );
}

function EngagementPanel({ engagement }: { engagement: Engagement | null }) {
  const t = useT();
  if (!engagement) return null;
  return (
    <div className="flex max-w-2xl flex-col gap-stack">
      <div>
        <h2 className="font-serif text-lg font-semibold text-ink">{t("report_engagement")}</h2>
        <p className="mt-1 text-[12.5px] text-ink-faint">{t("report_engagement_hint")}</p>
      </div>
      <ul className="flex flex-col gap-inline">
        {ENGAGEMENT_DIMENSIONS.map(([key, label]) => {
          const { level, turns, evidence } = engagement[key];
          return (
            <li key={key} className="rounded-2xl border border-line bg-card p-card">
              <p className="flex flex-wrap items-baseline justify-between gap-stack text-[13px] font-medium text-moss">
                <span>{t(label)}</span>
                <span className="tabular-nums text-ink">{t("report_engagement_level", { level })}</span>
              </p>
              <p className="mt-1 text-[14px] text-ink">{level === 0 ? t("report_engagement_unseen") : evidence}</p>
              <ReportTurns turns={turns} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ClassEngagement({
  rows,
}: {
  rows: Array<{ pseudonym: string; isGuest: boolean; engagement: Engagement | null }>;
}) {
  const t = useT();
  const judged = rows.filter(
    (row): row is { pseudonym: string; isGuest: boolean; engagement: Engagement } => row.engagement !== null,
  );
  if (judged.length === 0) return null;
  return (
    <div className="flex flex-col gap-inline">
      <h2 className="font-serif text-lg font-semibold text-ink">{t("report_engagement")}</h2>
      <p className="text-[12.5px] text-ink-faint">{t("report_engagement_hint")}</p>
      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-line text-ink-faint">
              <th scope="col" className="px-2 py-stack sm:px-stack font-medium">
                <span className="sr-only">{t("report_engagement_pseudonym")}</span>
              </th>
              {ENGAGEMENT_DIMENSIONS.map(([key, label]) => (
                <th key={key} scope="col" className="px-2 py-stack sm:px-stack font-medium">
                  {t(label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {judged.map(({ pseudonym, isGuest, engagement }) => (
              <tr key={pseudonym} className="border-b border-line last:border-0">
                <th scope="row" className="px-2 py-stack sm:px-stack font-medium text-ink">
                  <span>{pseudonym}</span>
                  {isGuest && (
                    <span className="ml-1.5 inline-block border border-line-strong bg-ember-wash px-1.5 py-0.5 text-[11px] font-medium text-ink">
                      {t("guest_badge")}
                    </span>
                  )}
                </th>
                {ENGAGEMENT_DIMENSIONS.map(([key]) => (
                  <td key={key} className="px-2 py-stack sm:px-stack tabular-nums text-ink-soft">
                    {t("report_engagement_level", { level: engagement[key].level })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AxisCards({
  axes,
  guestPseudonyms,
}: {
  axes: readonly ClassReportAxis[];
  guestPseudonyms: ReadonlySet<string>;
}) {
  const t = useT();
  return (
    <>
      {axes.map((axis) => (
        <div key={axis.name} className="rounded-2xl border border-line bg-card p-card">
          <p className="break-words text-[15px] font-medium text-ink">
            {axis.name}：{axis.low} ↔ {axis.high}
          </p>
          <ul className="mt-3 flex flex-col gap-1.5">
            {axis.positions.map((position) => (
              <li key={`${axis.name}-${position.id}`} className="break-words text-[13.5px] text-ink-soft">
                <span className="font-medium text-ink">{position.id}</span>
                {guestPseudonyms.has(position.id) && (
                  <span className="ml-1.5 inline-block border border-line-strong bg-ember-wash px-1.5 py-0.5 text-[11px] font-medium text-ink">
                    {t("guest_badge")}
                  </span>
                )}
                <span className="text-ink-faint"> · {t("report_position", { at: position.at })}</span>
                <span> — {position.view}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-faint">{axis.why}</p>
        </div>
      ))}
    </>
  );
}

function Positions({ positions }: { positions: ReportPosition[] }) {
  const t = useT();
  if (positions.length === 0) return null;
  return (
    <div className="flex flex-col gap-inline">
      <h2 className="font-serif text-lg font-semibold text-ink">{t("report_positions")}</h2>
      <ul className="flex max-w-2xl flex-col gap-stack">
        {positions.map((position) => (
          <li key={position.axis} className="rounded-2xl border border-line bg-card p-card text-[14px] text-ink">
            <span className="font-medium">{position.axis}</span>
            <span className="text-ink-faint"> · {t("report_position", { at: position.at })}</span>
            <p className="mt-1 text-[13.5px] text-ink-soft">{position.view}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Analysis({ analysis, violations }: { analysis: StudentAnalysis | null; violations: ViolationSlice[] }) {
  const t = useT();
  if (!analysis) {
    return <p className="text-[14px] text-ink-faint">{t("report_no_data")}</p>;
  }
  return (
    <div className="flex max-w-2xl flex-col gap-stack">
      <h2 className="font-serif text-lg font-semibold text-ink">{t("report_summary")}</h2>
      {analysis.stated ? (
        <div className="flex flex-col gap-stack">
          <div className="rounded-2xl border border-line bg-card p-card">
            <p className="text-[13px] font-medium text-moss">{t("report_claim")}</p>
            <p className="mt-1 text-[14.5px] text-ink">{analysis.claim.text}</p>
            <ReportTurns turns={analysis.claim.turns} />
          </div>
          <div className="rounded-2xl border border-line bg-card p-card">
            <p className="text-[13px] font-medium text-moss">{t("report_reason")}</p>
            <p className="mt-1 text-[14.5px] text-ink">{analysis.reasons.text}</p>
            <ReportTurns turns={analysis.reasons.turns} />
          </div>
          {analysis.tension && (
            <div className="rounded-2xl border border-line bg-card p-card">
              <p className="text-[13px] font-medium text-ember">{t("report_tension")}</p>
              <p className="mt-1 text-[14.5px] text-ink">{analysis.tension.text}</p>
              <ReportTurns turns={analysis.tension.turns} />
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-card p-card">
          <p className="text-[13px] font-medium text-moss">{t("report_doing")}</p>
          <p className="mt-1 text-[14.5px] text-ink">{analysis.doing.text}</p>
          <ReportTurns turns={analysis.doing.turns} />
        </div>
      )}
      {violations.length > 0 && (
        <div className="flex flex-col gap-inline">
          <h3 className="text-[14px] font-medium text-flag">{t("report_violations")}</h3>
          {violations.map((violation, index) => (
            <p
              // biome-ignore lint/suspicious/noArrayIndexKey: several violations can share one turn; the index disambiguates
              key={`${violation.turn}-${violation.type}-${index}`}
              className={cn(
                "rounded-xl border px-4 py-2 text-[13px]",
                VIOLATION_BADGE_CLASS[VIOLATION_SEVERITY[violation.type]],
              )}
            >
              {`#${violation.turn} · `}
              <span className="font-semibold">{t(VIOLATION_LABEL_KEYS[violation.type])}</span>
              {` —「${violation.excerpt}」`}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
