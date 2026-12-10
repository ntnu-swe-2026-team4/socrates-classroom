import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep, type WorkflowStepConfig } from "cloudflare:workers";
import { NonRetryableError } from "cloudflare:workflows";
import { nowIso, one, secretOf } from "@socrates/lib";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import { portsOf } from "@socrates/gateway/endpoint";
import type { ClassReport } from "@socrates/contract";
import type { ClassroomEnv, ReportWorkflowParams } from "./env";
import { completeReport, failPendingReport, markReportGenerating } from "./report-store";
import { classReportInput } from "./prompts/inputs";
import {
  type PersistedJudgments,
  type RawTranscript,
  type ReportPipelineDeps,
  assignPseudonyms,
  collectTranscripts,
  emptyClassReportOf,
  emptyJudgments,
  judgeBatch,
  loadActivityContext,
  openClassReportOf,
  plannedClassReportOf,
  renderedTranscriptsOf,
  rosterOf,
  studentAnalysisOf,
  studentEngagementOf,
  studentIndicatorsOf,
  studentsPayloadOf,
} from "./report-pipeline";

export function reportStepConfig(): WorkflowStepConfig {
  const { report } = gatewayConfig;
  return { retries: { limit: report.alarmAttempts - 1, delay: report.alarmBackoffMs, backoff: "linear" } };
}

async function assertCurrentRun(deps: ReportPipelineDeps, activityId: string, episode: number): Promise<void> {
  const row = await one<{ run_episode: number }>(deps.db, "SELECT run_episode FROM reports WHERE activity_id = $id", {
    id: activityId,
  });
  if (row && row.run_episode > episode) throw new NonRetryableError("report_run_superseded");
}

export class ReportWorkflow extends WorkflowEntrypoint<ClassroomEnv, ReportWorkflowParams> {
  readonly deps: ReportPipelineDeps;

  constructor(ctx: ExecutionContext, env: ClassroomEnv) {
    super(ctx, env);
    this.deps = {
      db: env.DB,
      drainProjection: (activityId, participantId) => env.Chat.getByName(`${activityId}:${participantId}`).projectAll(),
      endpoint: createEndpoint(portsOf(env)),
      secret: secretOf({ env }),
    };
  }

  async run(event: Readonly<WorkflowEvent<ReportWorkflowParams>>, step: WorkflowStep): Promise<void> {
    const { activityId, episode, axes } = event.payload;
    const config = reportStepConfig();
    try {
      await step.do("verify-current", config, () => assertCurrentRun(this.deps, activityId, episode));
      await step.do("mark-generating", config, () => markReportGenerating(this.deps.db, activityId, episode, nowIso()));
      const ctx = await step.do("load-context", config, () => loadActivityContext(this.deps, activityId));
      const transcripts: Record<string, RawTranscript | null> = {};
      for (let i = 0; i < ctx.participants.length; i += ctx.batchSize) {
        const batch = ctx.participants.slice(i, i + ctx.batchSize);
        Object.assign(
          transcripts,
          await step.do(`transcripts:${i / ctx.batchSize}`, config, () =>
            collectTranscripts(this.deps, activityId, batch, ctx.batchSize),
          ),
        );
      }
      const roster = rosterOf(ctx.participants, transcripts);
      const pseudonyms = await step.do("pseudonyms", config, () => assignPseudonyms(this.deps, activityId, roster));
      const rendered = renderedTranscriptsOf(roster, transcripts, pseudonyms);
      const judgments: PersistedJudgments = emptyJudgments();
      if (roster.length === 0) {
        await this.persist(
          step,
          activityId,
          episode,
          ctx,
          roster,
          judgments,
          pseudonyms,
          rendered,
          emptyClassReportOf(ctx.lang),
        );
        return;
      }
      const judges = (transcript: string, spoken: number, signal: AbortSignal) => ({
        analyses: () => studentAnalysisOf(this.deps, ctx.activity, transcript, spoken, ctx.teacherId, ctx.lang, signal),
        indicators: () =>
          studentIndicatorsOf(this.deps, ctx.activity, transcript, spoken, ctx.teacherId, ctx.lang, signal),
        engagement: () =>
          studentEngagementOf(this.deps, ctx.activity, transcript, spoken, ctx.teacherId, ctx.lang, signal),
      });
      for (let i = 0; i < roster.length; i += ctx.batchSize) {
        const batch = roster.slice(i, i + ctx.batchSize);
        Object.assign(
          judgments.analyses,
          await step.do(`analyses:${i / ctx.batchSize}`, config, () =>
            judgeBatch((t, s, _id, signal) => judges(t, s, signal).analyses(), batch, transcripts, rendered),
          ),
        );
        Object.assign(
          judgments.indicators,
          await step.do(`indicators:${i / ctx.batchSize}`, config, () =>
            judgeBatch((t, s, _id, signal) => judges(t, s, signal).indicators(), batch, transcripts, rendered),
          ),
        );
        Object.assign(
          judgments.engagement,
          await step.do(`engagement:${i / ctx.batchSize}`, config, () =>
            judgeBatch((t, s, _id, signal) => judges(t, s, signal).engagement(), batch, transcripts, rendered),
          ),
        );
      }
      const classRoster = roster.map((p) => pseudonyms[p.id] ?? "").filter(Boolean);
      const classInput = classReportInput(
        ctx.activity,
        classRoster,
        roster.map((p) => ({ id: pseudonyms[p.id] ?? p.id, transcript: rendered.get(p.id)?.text ?? "" })),
        axes,
      );
      let classReport: ClassReport;
      try {
        classReport = await step.do("class-report", config, () =>
          axes
            ? plannedClassReportOf(this.deps, axes, classRoster, classInput, ctx.teacherId, ctx.lang)
            : openClassReportOf(this.deps, classInput, ctx.teacherId, ctx.lang),
        );
      } catch (error) {
        console.error("[report] class report failed", error instanceof Error ? error.name : typeof error);
        await this.persist(step, activityId, episode, ctx, roster, judgments, pseudonyms, rendered, null);
        return;
      }
      await this.persist(step, activityId, episode, ctx, roster, judgments, pseudonyms, rendered, classReport);
    } catch (error) {
      if (error instanceof NonRetryableError && error.message === "report_run_superseded") throw error;
      await step.do("mark-failed", config, () => failPendingReport(this.deps.db, activityId, episode, nowIso()));
      throw error;
    }
  }

  private async persist(
    step: WorkflowStep,
    activityId: string,
    episode: number,
    ctx: Awaited<ReturnType<typeof loadActivityContext>>,
    roster: readonly { id: string; display_name: string }[],
    judgments: PersistedJudgments,
    pseudonyms: Record<string, string>,
    rendered: Map<string, { text: string; violations: RawTranscript["violations"] }>,
    classReport: ClassReport | null,
  ): Promise<void> {
    await step.do("persist", reportStepConfig(), () =>
      completeReport(
        this.deps.db,
        activityId,
        episode,
        classReport ? { kind: "ready", classReport } : { kind: "partial" },
        {
          topicTitle: ctx.activity.title,
          students: studentsPayloadOf(roster, judgments, pseudonyms, rendered, classReport),
        },
        nowIso(),
      ),
    );
  }
}
