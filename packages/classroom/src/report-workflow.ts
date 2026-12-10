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
import { ReportExecution, ReportTimeoutError, reportTimeoutCode } from "./report-execution";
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
  return {
    retries: {
      limit: report.alarmAttempts - 1,
      delay: ({ error }) => {
        const code = reportTimeoutCode(error);
        if (code) throw new NonRetryableError(code);
        return report.alarmBackoffMs;
      },
      backoff: "linear",
    },
    timeout: report.stepTimeoutMs,
  };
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
    const execution = new ReportExecution(
      event.payload.deadlineAt ?? event.timestamp.getTime() + gatewayConfig.report.runTimeoutMs,
      gatewayConfig.report.callTimeoutMs,
    );
    const deps = { ...this.deps, execution };
    try {
      await this.runStep(step, "verify-current", execution, () => assertCurrentRun(deps, activityId, episode));
      await this.runStep(step, "mark-generating", execution, () =>
        markReportGenerating(deps.db, activityId, episode, nowIso()),
      );
      const ctx = await this.runStep(step, "load-context", execution, () => loadActivityContext(deps, activityId));
      const transcripts: Record<string, RawTranscript | null> = {};
      for (let i = 0; i < ctx.participants.length; i += ctx.batchSize) {
        const batch = ctx.participants.slice(i, i + ctx.batchSize);
        Object.assign(
          transcripts,
          await this.runStep(step, `transcripts:${i / ctx.batchSize}`, execution, () =>
            collectTranscripts(deps, activityId, batch, ctx.batchSize),
          ),
        );
      }
      const roster = rosterOf(ctx.participants, transcripts);
      const pseudonyms = await this.runStep(step, "pseudonyms", execution, () =>
        assignPseudonyms(deps, activityId, roster),
      );
      const rendered = renderedTranscriptsOf(roster, transcripts, pseudonyms);
      const judgments: PersistedJudgments = emptyJudgments();
      if (roster.length === 0) {
        await this.persist(
          step,
          execution,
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
        analyses: () => studentAnalysisOf(deps, ctx.activity, transcript, spoken, ctx.teacherId, ctx.lang, signal),
        indicators: () => studentIndicatorsOf(deps, ctx.activity, transcript, spoken, ctx.teacherId, ctx.lang, signal),
        engagement: () => studentEngagementOf(deps, ctx.activity, transcript, spoken, ctx.teacherId, ctx.lang, signal),
      });
      for (let i = 0; i < roster.length; i += ctx.batchSize) {
        const batch = roster.slice(i, i + ctx.batchSize);
        Object.assign(
          judgments.analyses,
          await this.runStep(step, `analyses:${i / ctx.batchSize}`, execution, (stepSignal) =>
            judgeBatch(
              (t, s, _id, signal) => judges(t, s, signal).analyses(),
              batch,
              transcripts,
              rendered,
              stepSignal,
            ),
          ),
        );
        Object.assign(
          judgments.indicators,
          await this.runStep(step, `indicators:${i / ctx.batchSize}`, execution, (stepSignal) =>
            judgeBatch(
              (t, s, _id, signal) => judges(t, s, signal).indicators(),
              batch,
              transcripts,
              rendered,
              stepSignal,
            ),
          ),
        );
        Object.assign(
          judgments.engagement,
          await this.runStep(step, `engagement:${i / ctx.batchSize}`, execution, (stepSignal) =>
            judgeBatch(
              (t, s, _id, signal) => judges(t, s, signal).engagement(),
              batch,
              transcripts,
              rendered,
              stepSignal,
            ),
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
        classReport = await this.runStep(step, "class-report", execution, (signal) =>
          axes
            ? plannedClassReportOf(deps, axes, classRoster, classInput, ctx.teacherId, ctx.lang, signal)
            : openClassReportOf(deps, classInput, ctx.teacherId, ctx.lang, signal),
        );
      } catch (error) {
        if (reportTimeoutCode(error)) throw error;
        console.error("[report] class report failed", error instanceof Error ? error.name : typeof error);
        await this.persist(step, execution, activityId, episode, ctx, roster, judgments, pseudonyms, rendered, null);
        return;
      }
      await this.persist(
        step,
        execution,
        activityId,
        episode,
        ctx,
        roster,
        judgments,
        pseudonyms,
        rendered,
        classReport,
      );
    } catch (error) {
      const code = reportTimeoutCode(error);
      await execution.stop(code ? new ReportTimeoutError(code) : new Error("report_generation_failed"));
      if (error instanceof NonRetryableError && error.message === "report_run_superseded") throw error;
      console.error("[report] generation failed", { code: code ?? "generation_failed" });
      await step.do("mark-failed", reportStepConfig(), () =>
        failPendingReport(this.deps.db, activityId, episode, nowIso()),
      );
      throw error;
    } finally {
      await execution.stop(new Error("report_run_finished"));
    }
  }

  private runStep<T extends Rpc.Serializable<T>>(
    step: WorkflowStep,
    name: string,
    execution: ReportExecution,
    operation: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    return step.do(name, reportStepConfig(), async ({ attempt }) => {
      try {
        execution.assertActive();
      } catch (error) {
        throw new NonRetryableError(reportTimeoutCode(error) ?? "report_generation_failed");
      }
      const startedAt = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(new ReportTimeoutError("report_step_timeout")),
        gatewayConfig.report.stepTimeoutMs,
      );
      try {
        const result = await operation(controller.signal);
        controller.signal.throwIfAborted();
        return result;
      } catch (error) {
        const code = reportTimeoutCode(error);
        console.error("[report] step failed", {
          stage: name,
          workflowAttempt: attempt,
          elapsedMs: Date.now() - startedAt,
          code: code ?? "step_failed",
        });
        if (code) throw new NonRetryableError(code);
        if (error instanceof NonRetryableError) throw error;
        throw new Error("report_step_failed");
      } finally {
        clearTimeout(timer);
      }
    });
  }

  private async persist(
    step: WorkflowStep,
    execution: ReportExecution,
    activityId: string,
    episode: number,
    ctx: Awaited<ReturnType<typeof loadActivityContext>>,
    roster: readonly { id: string; display_name: string }[],
    judgments: PersistedJudgments,
    pseudonyms: Record<string, string>,
    rendered: Map<string, { text: string; violations: RawTranscript["violations"] }>,
    classReport: ClassReport | null,
  ): Promise<void> {
    await this.runStep(step, "persist", execution, () =>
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
