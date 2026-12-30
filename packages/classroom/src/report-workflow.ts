import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep, type WorkflowStepConfig } from "cloudflare:workers";
import { NonRetryableError } from "cloudflare:workflows";
import { nowIso, one, secretOf } from "@socrates/lib";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import { portsOf } from "@socrates/gateway/endpoint";
import type { ClassReport } from "@socrates/contract";
import type { ClassroomEnv, ReportWorkflowParams } from "./env";
import {
  advanceReportProgress,
  completeReport,
  failPendingReport,
  isTerminalReportStatus,
  markReportGenerating,
} from "./report-store";
import { classReportInput } from "./prompts/inputs";
import { ReportExecution, ReportTimeoutError, reportFailureCode, reportTimeoutCode } from "./report-execution";
import {
  type PersistedJudgments,
  type RawTranscript,
  type ReportPipelineDeps,
  JUDGMENT_KINDS,
  type JudgmentKind,
  assignPseudonyms,
  collectTranscripts,
  emptyClassReportOf,
  emptyJudgments,
  judgedCountOf,
  isTransientReportModelError,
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

type ReportStepKind = "generation" | "student" | "progress" | "finalize";

function stepRetriesOf(kind: ReportStepKind): NonNullable<WorkflowStepConfig["retries"]> {
  const { report } = gatewayConfig;
  if (kind === "finalize") {
    return { limit: report.alarmAttempts - 1, delay: report.alarmBackoffMs, backoff: "linear" };
  }
  if (kind === "student") {
    return {
      limit: report.studentStepAttempts - 1,
      delay: report.studentStepBackoffMs,
      backoff: "exponential",
    };
  }
  return { limit: 0, delay: report.alarmBackoffMs, backoff: "linear" };
}

export function reportStepConfig(kind: ReportStepKind = "generation"): WorkflowStepConfig {
  const { report } = gatewayConfig;
  return {
    retries: stepRetriesOf(kind),
    timeout:
      kind === "generation" || kind === "student"
        ? report.stepTimeoutMs + 2 * report.cleanupGraceMs
        : report.finalizeTimeoutMs,
  };
}

const REPORT_STAGES = [
  "verify-current",
  "mark-generating",
  "load-context",
  "transcripts",
  "pseudonyms",
  "progress",
  "analyses",
  "indicators",
  "engagement",
  "class-report",
  "persist",
  "mark-failed",
] as const;

function isSuperseded(error: unknown): boolean {
  return (
    error instanceof Error && /^(?:Error:\s*)?(?:NonRetryableError:\s*)?report_run_superseded$/.test(error.message)
  );
}

async function assertCurrentRun(
  deps: ReportPipelineDeps,
  activityId: string,
  episode: number,
  phase: "work" | "finalize",
): Promise<void> {
  const row = await one<{ run_episode: number; status: string }>(
    deps.db,
    "SELECT run_episode, status FROM reports WHERE activity_id = $id",
    { id: activityId },
  );
  if (!row || row.run_episode !== episode || (phase === "work" && isTerminalReportStatus(row.status))) {
    throw new NonRetryableError("report_run_superseded");
  }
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
      gatewayConfig.report.cleanupGraceMs,
    );
    const deps = { ...this.deps, execution };
    try {
      await this.runSetupStep(step, "verify-current", execution, () =>
        assertCurrentRun(deps, activityId, episode, "work"),
      );
      await this.runSetupStep(step, "mark-generating", execution, () =>
        markReportGenerating(deps.db, activityId, episode, nowIso()),
      );
      const ctx = await this.runSetupStep(step, "load-context", execution, () => loadActivityContext(deps, activityId));
      const transcripts: Record<string, RawTranscript> = {};
      for (let i = 0; i < ctx.participants.length; i += ctx.batchSize) {
        const batch = ctx.participants.slice(i, i + ctx.batchSize);
        Object.assign(
          transcripts,
          await this.runSetupStep(step, `transcripts:${i / ctx.batchSize}`, execution, () =>
            collectTranscripts(deps, activityId, batch),
          ),
        );
      }
      const roster = rosterOf(ctx.participants, transcripts);
      const pseudonyms = await this.runSetupStep(step, "pseudonyms", execution, () =>
        assignPseudonyms(deps, activityId, roster),
      );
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
        analyses: () => studentAnalysisOf(deps, ctx.activity, transcript, spoken, ctx.teacherId, ctx.lang, signal),
        indicators: () => studentIndicatorsOf(deps, ctx.activity, transcript, spoken, ctx.teacherId, ctx.lang, signal),
        engagement: () => studentEngagementOf(deps, ctx.activity, transcript, spoken, ctx.teacherId, ctx.lang, signal),
      });
      const totalUnits = roster.length * JUDGMENT_KINDS.length + 1;
      const judgeKind = async <T>(
        kind: JudgmentKind,
        target: Record<string, T | null>,
        judge: (transcript: string, spoken: number, participantId: string, signal: AbortSignal) => Promise<T | null>,
        batch: readonly { id: string }[],
        batchIndex: number,
      ): Promise<void> => {
        Object.assign(target, await judgeBatch(judge, batch, transcripts, rendered));
        try {
          await this.tracedStep(step, `progress:${kind}:${batchIndex}`, reportStepConfig("progress"), async () => {
            if (execution.signal.aborted || Date.now() >= execution.deadlineAt) return;
            await advanceReportProgress(deps.db, activityId, episode, judgedCountOf(judgments), totalUnits);
          });
        } catch (error) {
          if (isSuperseded(error) || execution.signal.aborted) throw error;
        }
      };
      for (let i = 0; i < roster.length; i += ctx.batchSize) {
        const batch = roster.slice(i, i + ctx.batchSize);
        const batchIndex = i / ctx.batchSize;
        await judgeKind(
          "analyses",
          judgments.analyses,
          (t, s, id, signal) =>
            this.runGenerationStep(
              step,
              `analyses:${id}`,
              activityId,
              episode,
              execution,
              (stepSignal) => judges(t, s, AbortSignal.any([signal, stepSignal])).analyses(),
              "student",
            ),
          batch,
          batchIndex,
        );
        await judgeKind(
          "indicators",
          judgments.indicators,
          (t, s, id, signal) =>
            this.runGenerationStep(
              step,
              `indicators:${id}`,
              activityId,
              episode,
              execution,
              (stepSignal) => judges(t, s, AbortSignal.any([signal, stepSignal])).indicators(),
              "student",
            ),
          batch,
          batchIndex,
        );
        await judgeKind(
          "engagement",
          judgments.engagement,
          (t, s, id, signal) =>
            this.runGenerationStep(
              step,
              `engagement:${id}`,
              activityId,
              episode,
              execution,
              (stepSignal) => judges(t, s, AbortSignal.any([signal, stepSignal])).engagement(),
              "student",
            ),
          batch,
          batchIndex,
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
        classReport = await this.runGenerationStep(step, "class-report", activityId, episode, execution, (signal) =>
          axes
            ? plannedClassReportOf(deps, axes, classRoster, classInput, ctx.teacherId, ctx.lang, signal)
            : openClassReportOf(deps, classInput, ctx.teacherId, ctx.lang, signal),
        );
      } catch (error) {
        if (reportTimeoutCode(error) || isSuperseded(error)) throw error;
        console.error("[report] class report failed", error instanceof Error ? error.name : typeof error);
        await this.persist(step, activityId, episode, ctx, roster, judgments, pseudonyms, rendered, null);
        return;
      }
      await this.persist(step, activityId, episode, ctx, roster, judgments, pseudonyms, rendered, classReport);
    } catch (error) {
      const code = reportTimeoutCode(error);
      const stopped = await execution.stop(code ? new ReportTimeoutError(code) : new Error("report_generation_failed"));
      if (isSuperseded(error)) throw error;
      console.error("[report] generation failed", {
        code: stopped.kind === "cleanup_timeout" ? "report_cleanup_timeout" : (code ?? "generation_failed"),
      });
      await this.tracedStep(step, "mark-failed", reportStepConfig("finalize"), async () => {
        const written = await failPendingReport(this.deps.db, activityId, episode, reportFailureCode(error), nowIso());
        if (!written) await assertCurrentRun(this.deps, activityId, episode, "finalize");
      });
      throw error;
    } finally {
      await execution.stop(new Error("report_run_finished"));
    }
  }

  private runSetupStep<T extends Rpc.Serializable<T>>(
    step: WorkflowStep,
    name: string,
    execution: ReportExecution,
    operation: () => Promise<T>,
  ): Promise<T> {
    return this.tracedStep(step, name, reportStepConfig("finalize"), async () => {
      execution.assertActive();
      return operation();
    });
  }

  private runGenerationStep<T extends Rpc.Serializable<T>>(
    step: WorkflowStep,
    name: string,
    activityId: string,
    episode: number,
    execution: ReportExecution,
    operation: (signal: AbortSignal) => Promise<T>,
    kind: "generation" | "student" = "generation",
  ): Promise<T> {
    return this.tracedStep(
      step,
      name,
      reportStepConfig(kind),
      async () => {
        const remaining = execution.assertActive();
        await assertCurrentRun(this.deps, activityId, episode, "work");
        const budget = Math.min(remaining, gatewayConfig.report.stepTimeoutMs);
        const code =
          remaining <= gatewayConfig.report.stepTimeoutMs ? "report_deadline_exceeded" : "report_step_timeout";
        const timer = setTimeout(() => execution.cancel(new ReportTimeoutError(code)), budget);
        try {
          const result = await operation(execution.signal);
          execution.signal.throwIfAborted();
          return result;
        } finally {
          clearTimeout(timer);
        }
      },
      { retryableOnly: kind === "student" },
    );
  }

  private async tracedStep<T extends Rpc.Serializable<T>>(
    step: WorkflowStep,
    name: string,
    config: WorkflowStepConfig,
    operation: () => Promise<T>,
    options: { retryableOnly?: boolean } = {},
  ): Promise<T> {
    const observation: { value: { kind: "waiting" } | { kind: "running"; attempt: number; startedAt: number } } = {
      value: { kind: "waiting" },
    };
    try {
      return await step.do(name, config, async ({ attempt }) => {
        observation.value = { kind: "running", attempt, startedAt: Date.now() };
        try {
          return await operation();
        } catch (error) {
          const code = reportTimeoutCode(error);
          if (code) throw new NonRetryableError(code);
          if (error instanceof NonRetryableError) throw error;
          if (options.retryableOnly && !isTransientReportModelError(error)) {
            throw new NonRetryableError("report_step_failed");
          }
          throw new Error("report_step_failed");
        }
      });
    } catch (error) {
      const code = reportTimeoutCode(error);
      const stage =
        REPORT_STAGES.find((candidate) => name === candidate || name.startsWith(`${candidate}:`)) ?? "unknown";
      const details = observation.value;
      const diagnostic = {
        stage,
        workflowAttempt: details.kind === "running" ? details.attempt : 1,
        elapsedMs: details.kind === "running" ? Date.now() - details.startedAt : 0,
        code: isSuperseded(error) ? "report_run_superseded" : (code ?? "step_failed"),
      };
      if (isSuperseded(error)) console.info("[report] step cancelled", diagnostic);
      else console.error("[report] step failed", diagnostic);
      if (code) throw new ReportTimeoutError(code);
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
    await this.tracedStep(step, "persist", reportStepConfig("finalize"), async () => {
      const written = await completeReport(
        this.deps.db,
        activityId,
        episode,
        classReport ? { kind: "ready", classReport } : { kind: "partial" },
        {
          topicTitle: ctx.activity.title,
          students: studentsPayloadOf(roster, judgments, pseudonyms, rendered, classReport),
        },
        nowIso(),
      );
      if (!written) await assertCurrentRun(this.deps, activityId, episode, "finalize");
    });
  }
}
