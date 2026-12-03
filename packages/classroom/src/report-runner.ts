import { DurableObject } from "cloudflare:workers";
import { createRegistry, Harness, type JsonObject, type Registry } from "@earendil-works/pi-durable";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { MemoryStorage } from "@earendil-works/pi-durable/storage/memory";
import type { ZodType } from "zod";
import {
  fauxAssistantMessage,
  fauxText,
  fauxToolCall,
  type AssistantMessage,
  type TranscriptContext,
} from "@earendil-works/pi-ai";
import { byCodeUnit } from "@socrates/contract";
import type { ClassroomEnv } from "./env";
import { secretOf } from "@socrates/lib";
import { runProfile } from "@socrates/agent/agents/profiles";
import { CLASSROOM_PROFILES } from "./profiles";
import { teacherOfActivity } from "./services/members";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import { portsOf } from "@socrates/gateway/endpoint";
import {
  PlannedClassReportSubmissionSchema,
  ReportAxesPlanSchema,
  reportSubmitAxesExtension,
  type PlannedClassReportSubmission,
  type ReportAxesPlan,
  reportSubmitEngagementExtension,
  reportSubmitExtension,
  reportSubmitIndicatorsExtension,
  SUBMIT_CLASS_AXES_REPORT,
  SUBMIT_CLASS_REPORT,
  SUBMIT_STUDENT_ANALYSIS,
  SUBMIT_STUDENT_ENGAGEMENT,
  SUBMIT_STUDENT_INDICATORS,
} from "./extensions/report-submit";
import { all, one, run } from "@socrates/lib";
import { nowIso } from "@socrates/lib";
import { storedTranscriptsOf, type StoredTranscript } from "./services/chat-transcripts";
import {
  completeReport,
  failPendingReport,
  isTerminalReportStatus,
  resetReport,
  type ReportOutcome,
} from "./report-store";
import { classReportInput, studentReportInput } from "./prompts/inputs";
import {
  ClassReportSubmissionSchema,
  EngagementSchema,
  StudentAnalysisSchema,
  ThinkingIndicatorsSchema,
  type ClassReport,
  type ClassReportSubmission,
  type Engagement,
  type Indicator,
  type Lang,
  type ReportPosition,
  type StudentAnalysis,
  type ThinkingIndicators,
  type ViolationSlice,
} from "@socrates/contract";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { fauxReplayExtension } from "@socrates/agent/faux-replay";

type RunAgentResult =
  | { readonly kind: "ok"; readonly text: string; readonly payload: JsonObject | null }
  | { readonly kind: "failed"; readonly reason: string };

function agentOk(run: RunAgentResult): { text: string; payload: JsonObject | null } {
  if (run.kind === "failed") throw new Error(`profile_${run.reason}`);
  return run;
}

const EMPTY_CLASS_OVERVIEW: Record<Lang, string> = {
  zh: "這場活動沒有學生發言。",
  en: "No students spoke during this activity.",
  es: "Ningún estudiante intervino en esta actividad.",
};

export type ReportAlarmPlan =
  | { action: "terminal" }
  | { action: "rearm"; delayMs: number }
  | { action: "generate"; backoffMs: number };

export const EPISODE_KEY = "episode";
export const ATTEMPTS_KEY = "attempts";

export class ReportRunSuperseded extends Error {
  readonly from: number;
  readonly to: number;

  constructor(from: number, to: number) {
    super(`report_run_superseded:${from}->${to}`);
    this.name = "ReportRunSuperseded";
    this.from = from;
    this.to = to;
  }
}

interface ReportRun {
  episode: number;
  promise: Promise<void>;
}

type LeveledProfile = "student-indicators" | "student-engagement";

interface LeveledJudgment<T extends Record<string, Indicator>> {
  profile: LeveledProfile;
  submitTool: string;
  schema: ZodType<T>;
}

const INDICATORS_JUDGMENT: LeveledJudgment<ThinkingIndicators> = {
  profile: "student-indicators",
  submitTool: SUBMIT_STUDENT_INDICATORS,
  schema: ThinkingIndicatorsSchema,
};

const ENGAGEMENT_JUDGMENT: LeveledJudgment<Engagement> = {
  profile: "student-engagement",
  submitTool: SUBMIT_STUDENT_ENGAGEMENT,
  schema: EngagementSchema,
};

interface StudentJudgments {
  analyses: Map<string, StudentAnalysis | null>;
  indicators: Map<string, ThinkingIndicators | null>;
  engagement: Map<string, Engagement | null>;
}

interface RawTranscript {
  messages: Array<{ role: "user" | "assistant"; turn: number; text: string }>;
  turns: number;
  violations: ViolationSlice[];
}

function rawTranscriptOf(stored: StoredTranscript | undefined): RawTranscript {
  return {
    messages: stored?.messages ?? [],
    turns: (stored?.messages ?? []).filter((message) => message.role === "user").length,
    violations: collapseViolations(stored?.violations ?? []),
  };
}

export function collapseViolations(violations: readonly ViolationSlice[]): ViolationSlice[] {
  const seen = new Set<string>();
  return violations.filter((violation) => {
    const key = `${violation.turn}:${violation.type}:${violation.excerpt}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function renderTranscript(
  participantId: string,
  transcript: RawTranscript | undefined,
  pseudonyms: Map<string, string>,
): { text: string; violations: ViolationSlice[] } {
  const pseudonym = pseudonyms.get(participantId) ?? participantId;
  const text = (transcript?.messages ?? [])
    .map((message) =>
      message.role === "user"
        ? `${pseudonym}（${message.turn}）：${indentedContinuations(message.text)}`
        : `AI：${message.text}`,
    )
    .join("\n");
  return { text, violations: transcript?.violations ?? [] };
}

function alarmBackoffOverride(env: ClassroomEnv): number | null {
  const raw = env.REPORT_ALARM_BACKOFF_MS;
  if (raw === undefined || raw.trim() === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function reportAlarmPlan(input: {
  attempts: number;
  cap: number;
  inFlight: boolean;
  timeoutMs: number;
  backoffMs: number;
}): ReportAlarmPlan {
  if (input.attempts > input.cap) return { action: "terminal" };
  if (input.inFlight) return { action: "rearm", delayMs: input.timeoutMs };
  return { action: "generate", backoffMs: input.attempts * input.backoffMs };
}

export class ReportRunner extends DurableObject<ClassroomEnv> {
  #inFlight: ReportRun | null = null;
  readonly endpoint = createEndpoint(portsOf(this.env));
  readonly registry = createRegistry();
  readonly axesRegistry = createRegistry();
  readonly indicatorsRegistry = createRegistry();
  readonly engagementRegistry = createRegistry();

  constructor(ctx: DurableObjectState, env: ClassroomEnv) {
    super(ctx, env);
    this.registry.install(reportSubmitExtension);
    this.axesRegistry.install(reportSubmitAxesExtension);
    this.indicatorsRegistry.install(reportSubmitIndicatorsExtension);
    this.engagementRegistry.install(reportSubmitEngagementExtension);
    const registries = [this.registry, this.axesRegistry, this.indicatorsRegistry, this.engagementRegistry];
    if (this.endpoint.faux) {
      this.endpoint.faux.setResponses([fauxReportScript]);
      for (const registry of registries) {
        registry.install(fauxReplayExtension(this.endpoint.faux, fauxReportScript));
      }
    }
  }

  async startReport(input: { activityId: string; axes?: ReportAxesPlan }): Promise<"started" | "ready"> {
    const axes = input.axes === undefined ? undefined : ReportAxesPlanSchema.parse(input.axes);
    const row = await one<{ status: string }>(this.env.DB, "SELECT status FROM reports WHERE activity_id = $id", {
      id: input.activityId,
    });
    if (row?.status === "ready") return "ready";
    const episode = ((await this.ctx.storage.get<number>(EPISODE_KEY)) ?? 0) + 1;
    this.#inFlight = null;
    // The axes plan ships atomically with the episode: a generation the alarm
    // chain launches for this episode must never observe the previous run's
    // plan, even if a crash between this put and the D1 reset lets the alarm
    // fire early.
    await this.ctx.storage.put({ [EPISODE_KEY]: episode, [ATTEMPTS_KEY]: 0, [AXES_PLAN_KEY]: axes ?? null });
    const reset = await resetReport(this.env.DB, input.activityId, episode, nowIso());
    if (reset === "already_ready") return "ready";
    await this.ctx.storage.setAlarm(Date.now() + 50);
    return "started";
  }

  async alarm(): Promise<void> {
    const { report } = gatewayConfig;
    const activityId = this.ctx.id.name ?? "";
    const db = this.env.DB;
    const backoffMs = alarmBackoffOverride(this.env) ?? report.alarmBackoffMs;
    const episode = (await this.ctx.storage.get<number>(EPISODE_KEY)) ?? 0;
    if (this.#inFlight?.episode === episode) {
      const attempts = ((await this.ctx.storage.get<number>(ATTEMPTS_KEY)) ?? 0) + 1;
      await this.ctx.storage.put(ATTEMPTS_KEY, attempts);
      const plan = reportAlarmPlan({
        attempts,
        cap: report.alarmAttempts,
        inFlight: true,
        timeoutMs: report.alarmTimeoutMs,
        backoffMs,
      });
      if (plan.action === "terminal") {
        this.#inFlight = null;
        await failPendingReport(db, activityId, episode, nowIso());
        return;
      }
      const delayMs = plan.action === "rearm" ? plan.delayMs : report.alarmTimeoutMs;
      await this.ctx.storage.setAlarm(Date.now() + delayMs);
      return;
    }
    const row = await one<{ status: string; run_episode: number }>(
      db,
      "SELECT status, run_episode FROM reports WHERE activity_id = $id",
      {
        id: activityId,
      },
    );
    if (row && isTerminalReportStatus(row.status)) return;
    // startReport bumps the DO episode before resetReport stamps D1; an
    // eviction or D1 failure between the two leaves a pending row whose
    // run_episode lags the episode this alarm is about to run. Re-stamp it, or
    // every completion CAS of this run would miss and strand the report in
    // pending forever. Safe because the DO is the activity's single report
    // writer and its episode is monotonic, so a pending row's run_episode can
    // only lag — and only pending rows are touched, so terminal rows and the
    // stale-episode CAS rejection are unaffected.
    if (row && row.run_episode < episode) {
      await run(
        db,
        "UPDATE reports SET run_episode = $episode WHERE activity_id = $id AND status = 'pending' AND run_episode < $episode",
        { id: activityId, episode },
      );
    }
    if (!row) {
      await run(
        db,
        `INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at)
         VALUES ($id, 'pending', $episode, $at, $at)
         ON CONFLICT(activity_id) DO NOTHING`,
        { id: activityId, episode, at: nowIso() },
      );
    }
    const attempts = ((await this.ctx.storage.get<number>(ATTEMPTS_KEY)) ?? 0) + 1;
    await this.ctx.storage.put(ATTEMPTS_KEY, attempts);
    const plan = reportAlarmPlan({
      attempts,
      cap: report.alarmAttempts,
      inFlight: false,
      timeoutMs: report.alarmTimeoutMs,
      backoffMs,
    });
    if (plan.action === "terminal") {
      await failPendingReport(db, activityId, episode, nowIso());
      return;
    }
    const promise = this.generate(activityId, episode).finally(() => {
      if (this.#inFlight?.episode === episode) this.#inFlight = null;
    });
    this.#inFlight = { episode, promise };
    promise.catch(() => {});
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        promise,
        new Promise<never>((_, reject) => {
          watchdog = setTimeout(() => reject(new Error("report_generation_timeout")), report.alarmTimeoutMs);
        }),
      ]);
    } catch (error) {
      if (error instanceof ReportRunSuperseded) return;
      console.error("[report] generation failed", error instanceof Error ? error.name : typeof error);
      await this.ctx.storage.setAlarm(Date.now() + (plan.action === "generate" ? plan.backoffMs : backoffMs));
    } finally {
      clearTimeout(watchdog);
    }
  }

  async status(activityId: string): Promise<{ status: string }> {
    const row = await one<{ status: string }>(this.env.DB, "SELECT status FROM reports WHERE activity_id = $id", {
      id: activityId,
    });
    return { status: row?.status ?? "none" };
  }

  private async checkSuperseded(episode: number): Promise<void> {
    const current = (await this.ctx.storage.get<number>(EPISODE_KEY)) ?? 0;
    if (current !== episode) throw new ReportRunSuperseded(episode, current);
  }

  private async generate(activityId: string, episode: number): Promise<void> {
    const { report } = gatewayConfig;
    const db = this.env.DB;
    await this.checkSuperseded(episode);
    const activity = await one<{ title: string; statement: string }>(
      db,
      `SELECT t.title, t.statement
       FROM activities a JOIN topics t ON t.id = a.topic_id WHERE a.id = $id`,
      { id: activityId },
    );
    if (!activity) throw new Error("activity_missing");
    const axesPlan = (await this.ctx.storage.get<ReportAxesPlan | null>(AXES_PLAN_KEY)) ?? undefined;
    if (this.endpoint.faux && activity.statement.includes(FAUX_GENERATE_FAILURE_MARKER)) {
      throw new Error("faux_report_generate_failure");
    }
    const participants = await all<{ id: string; display_name: string }>(
      db,
      `SELECT p.id, p.display_name
       FROM activity_participants p
       WHERE p.activity_id = $aid
       ORDER BY p.joined_at, p.id`,
      { aid: activityId },
    );

    const teacherId = await this.#activityTeacherId();
    await this.checkSuperseded(episode);
    const batch = await this.batchSize(participants.length, teacherId);
    const transcripts = new Map<string, RawTranscript>();
    for (let i = 0; i < participants.length; i += batch) {
      const batchIds = participants.slice(i, i + batch).map((participant) => participant.id);
      try {
        // Drain before reading: one idempotent projectAll per participant makes the
        // generation read-your-writes against the DO log — a trailing annotation that
        // raced the projection cannot be missing from the report. Reports generate
        // once per activity, so the per-generation RPC cost matches the old
        // transcript scan; the steady-state hot paths (panel / slots) stay pure D1.
        await this.backfillProjections(activityId, batchIds);
        const stored = await storedTranscriptsOf(db, activityId, batchIds);
        for (const participant of participants.slice(i, i + batch)) {
          transcripts.set(participant.id, rawTranscriptOf(stored.get(participant.id)));
        }
      } catch (error) {
        console.error("[report] transcript fetch failed", error instanceof Error ? error.name : typeof error);
      }
    }

    const roster = participants.filter((participant) => {
      const transcript = transcripts.get(participant.id);
      return transcript === undefined || transcript.turns > 0;
    });

    const pseudonyms = new Map<string, string>();
    const ranks = await pseudonymRanks(
      secretOf({ env: this.env }),
      activityId,
      roster.map((p) => p.id),
    );
    for (const participant of roster) {
      const existing = await one<{ pseudonym: string }>(
        db,
        "SELECT pseudonym FROM pseudonyms WHERE activity_id = $aid AND participant_id = $pid",
        { aid: activityId, pid: participant.id },
      );
      let pseudonym = existing?.pseudonym ?? "";
      if (!pseudonym) {
        let serial = ranks.get(participant.id) ?? 1;
        while ([...pseudonyms.values()].includes(`${report.pseudonymPrefix}${serial}`)) serial += 1;
        pseudonym = `${report.pseudonymPrefix}${serial}`;
      }
      pseudonyms.set(participant.id, pseudonym);
      if (!existing) {
        await run(
          db,
          "INSERT INTO pseudonyms (activity_id, participant_id, pseudonym) VALUES ($aid, $pid, $p) ON CONFLICT DO NOTHING",
          {
            aid: activityId,
            pid: participant.id,
            p: pseudonym,
          },
        );
      }
    }

    const teacherLang = await this.teacherLanguage();
    const rendered = new Map<string, { text: string; violations: ViolationSlice[] }>();
    for (const participant of roster) {
      rendered.set(participant.id, renderTranscript(participant.id, transcripts.get(participant.id), pseudonyms));
    }

    const judgments: StudentJudgments = { analyses: new Map(), indicators: new Map(), engagement: new Map() };
    if (roster.length === 0) {
      await this.persist(
        activityId,
        activity.title,
        {
          kind: "ready",
          classReport: { students: [], unstated: [], axes: [], overview: [EMPTY_CLASS_OVERVIEW[teacherLang]] },
        },
        roster,
        judgments,
        pseudonyms,
        rendered,
        episode,
      );
      return;
    }
    await this.checkSuperseded(episode);

    const harness = await this.openHarness();
    for (let i = 0; i < roster.length; i += batch) {
      await Promise.all(
        roster.slice(i, i + batch).map(async (participant) => {
          const transcript = rendered.get(participant.id)?.text ?? "";
          if (!transcript.trim()) {
            judgments.analyses.set(participant.id, null);
            return;
          }
          try {
            for (let attempt = 0; attempt < report.studentAttempts; attempt += 1) {
              const run = await this.runAgent(
                harness,
                "student-report",
                studentReportInput(activity, transcript),
                teacherId,
                { lang: teacherLang, submitTool: SUBMIT_STUDENT_ANALYSIS },
              );
              if (run.kind === "failed") {
                console.error(`[report] student analysis profile failed: ${run.reason}`);
                if (attempt === report.studentAttempts - 1) judgments.analyses.set(participant.id, null);
                continue;
              }
              try {
                const analysis = StudentAnalysisSchema.parse(payloadOf(run.text, run.payload, "report"));
                if (!citesSpokenLines(analysis, transcripts.get(participant.id)?.turns ?? 0)) {
                  throw new Error("report_turn_not_spoken");
                }
                judgments.analyses.set(participant.id, analysis);
                break;
              } catch (error) {
                console.error(
                  "[report] student analysis parse failed",
                  error instanceof Error ? error.name : typeof error,
                );
                if (attempt === report.studentAttempts - 1) judgments.analyses.set(participant.id, null);
              }
            }
          } catch (error) {
            console.error("[report] student analysis failed", error instanceof Error ? error.name : typeof error);
            judgments.analyses.set(participant.id, null);
          }
        }),
      );
    }

    const judge = async <T extends Record<string, Indicator>>(
      judgment: LeveledJudgment<T>,
      registry: Registry,
      results: Map<string, T | null>,
    ) => {
      const judgmentHarness = await this.openHarness(registry);
      for (let i = 0; i < roster.length; i += batch) {
        await Promise.all(
          roster.slice(i, i + batch).map(async (participant) => {
            results.set(
              participant.id,
              await this.studentJudgment(
                judgment,
                judgmentHarness,
                activity,
                rendered.get(participant.id)?.text ?? "",
                transcripts.get(participant.id)?.turns ?? 0,
                teacherId,
                teacherLang,
              ),
            );
          }),
        );
      }
    };
    await judge(INDICATORS_JUDGMENT, this.indicatorsRegistry, judgments.indicators);
    await judge(ENGAGEMENT_JUDGMENT, this.engagementRegistry, judgments.engagement);
    await this.checkSuperseded(episode);

    const classRoster = roster.map((p) => pseudonyms.get(p.id) ?? "").filter(Boolean);
    const classInput = classReportInput(
      activity,
      classRoster,
      roster.map((p) => ({ id: pseudonyms.get(p.id) ?? p.id, transcript: rendered.get(p.id)?.text ?? "" })),
      axesPlan,
    );
    try {
      const classReport = axesPlan
        ? await this.plannedClassReport(axesPlan, classRoster, classInput, teacherId, teacherLang)
        : await this.openClassReport(harness, classInput, teacherId, teacherLang);
      await this.persist(
        activityId,
        activity.title,
        { kind: "ready", classReport },
        roster,
        judgments,
        pseudonyms,
        rendered,
        episode,
      );
    } catch (error) {
      if (error instanceof ReportRunSuperseded) throw error;
      console.error("[report] class report failed", error instanceof Error ? error.name : typeof error);
      await this.persist(
        activityId,
        activity.title,
        { kind: "partial" },
        roster,
        judgments,
        pseudonyms,
        rendered,
        episode,
      );
      throw error;
    }
  }

  private async studentJudgment<T extends Record<string, Indicator>>(
    judgment: LeveledJudgment<T>,
    harness: Harness,
    activity: { title: string; statement: string },
    transcript: string,
    spokenLines: number,
    teacherId: string | null,
    lang: Lang,
  ): Promise<T | null> {
    if (!transcript.trim()) return null;
    try {
      for (let attempt = 0; attempt < gatewayConfig.report.studentAttempts; attempt += 1) {
        const run = await this.runAgent(
          harness,
          judgment.profile,
          studentReportInput(activity, transcript),
          teacherId,
          { lang, submitTool: judgment.submitTool },
        );
        if (run.kind === "failed") {
          console.error(`[report] ${judgment.profile} profile failed: ${run.reason}`);
          continue;
        }
        try {
          const judged = judgment.schema.parse(payloadOf(run.text, run.payload));
          if (!indicatorsCiteSpokenLines(judged, spokenLines)) throw new Error("report_indicator_turns_invalid");
          return judged;
        } catch (error) {
          console.error(
            `[report] ${judgment.profile} parse failed`,
            error instanceof Error ? error.name : typeof error,
          );
        }
      }
    } catch (error) {
      console.error(`[report] ${judgment.profile} failed`, error instanceof Error ? error.name : typeof error);
    }
    return null;
  }

  private async openClassReport(
    harness: Harness,
    input: string,
    teacherId: string | null,
    lang: Lang,
  ): Promise<ClassReport> {
    const { text, payload } = agentOk(
      await this.runAgent(harness, "class-report", input, teacherId, {
        lang,
        submitTool: SUBMIT_CLASS_REPORT,
      }),
    );
    return toClassReport(ClassReportSubmissionSchema.parse(payloadOf(text, payload)));
  }

  private async plannedClassReport(
    plan: ReportAxesPlan,
    roster: string[],
    input: string,
    teacherId: string | null,
    lang: Lang,
  ): Promise<ClassReport> {
    const harness = await this.openHarness(this.axesRegistry);
    const { text, payload } = agentOk(
      await this.runAgent(harness, "class-report-axes", input, teacherId, {
        lang,
        submitTool: SUBMIT_CLASS_AXES_REPORT,
      }),
    );
    return toPlannedClassReport(plan, roster, PlannedClassReportSubmissionSchema.parse(payloadOf(text, payload)));
  }

  private async openHarness(registry: Registry = this.registry): Promise<Harness> {
    return Harness.open(new MemoryStorage(), { models: this.endpoint.models, registry }, BACKGROUND_CONTEXT);
  }

  private async runAgent(
    harness: Harness,
    profile: "student-report" | LeveledProfile | "class-report" | "class-report-axes",
    input: string,
    teacherId: string | null,
    options: { lang: Lang; submitTool: string },
  ): Promise<RunAgentResult> {
    const result = await runProfile(harness, this.endpoint, CLASSROOM_PROFILES[profile], input, teacherId, options);
    if (result.kind === "failed") return { kind: "failed", reason: result.reason };
    return result.kind === "payload"
      ? { kind: "ok", text: "", payload: result.payload }
      : { kind: "ok", text: result.text, payload: null };
  }

  private async teacherLanguage(): Promise<Lang> {
    const teacherId = await teacherOfActivity(this.env.DB, this.ctx.id.name ?? "");
    if (!teacherId) return "zh";
    const row = await one<{ lang: Lang }>(this.env.DB, "SELECT lang FROM users WHERE id = $id", {
      id: teacherId,
    });
    return row?.lang ?? "zh";
  }

  private async batchSize(participantCount: number, teacherId: string | null): Promise<number> {
    const budget = await this.endpoint.capacityOf(teacherId, "batch");
    return budget > 0 ? Math.min(budget, participantCount) : Math.min(8, participantCount);
  }

  async #activityTeacherId(): Promise<string | null> {
    return teacherOfActivity(this.env.DB, this.ctx.id.name ?? "");
  }

  private async backfillProjections(activityId: string, participantIds: readonly string[]): Promise<void> {
    try {
      // Drain before reading: one idempotent projectAll per participant makes the
      // generation read-your-writes against the DO log — a trailing annotation that
      // raced the projection cannot be missing from the report. Reports generate
      // once per activity, so the per-generation RPC cost matches the old
      // transcript scan; the steady-state hot paths (panel / slots) stay pure D1.
      await Promise.allSettled(
        participantIds.map((participantId) => this.env.Chat.getByName(`${activityId}:${participantId}`).projectAll()),
      );
    } catch (error) {
      console.error("[report] projection drain failed", error instanceof Error ? error.name : typeof error);
    }
  }

  private async persist(
    activityId: string,
    topicTitle: string,
    outcome: ReportOutcome,
    roster: Array<{ id: string; display_name: string }>,
    judgments: StudentJudgments,
    pseudonyms: Map<string, string>,
    transcripts: Map<string, { text: string; violations: ViolationSlice[] }>,
    episode: number,
  ): Promise<void> {
    const students: Record<string, unknown> = {};
    for (const participant of roster) {
      const participantId = participant.id;
      const pseudonym = pseudonyms.get(participantId) ?? participantId;
      students[participantId] = {
        participantName: participant.display_name,
        pseudonym,
        analysis: judgments.analyses.get(participantId) ?? null,
        indicators: judgments.indicators.get(participantId) ?? null,
        engagement: judgments.engagement.get(participantId) ?? null,
        violations: transcripts.get(participantId)?.violations ?? [],
        positions: positionsOf(outcome.kind === "ready" ? outcome.classReport : null, pseudonym),
      };
    }

    await this.checkSuperseded(episode);
    await completeReport(
      this.env.DB,
      activityId,
      episode,
      outcome,
      { topicTitle, students: JSON.stringify(students) },
      nowIso(),
    );
  }
}

export async function pseudonymRanks(
  secret: string,
  activityId: string,
  participantIds: readonly string[],
): Promise<Map<string, number>> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const ranked = await Promise.all(
    participantIds.map(async (id) => {
      const mac = new Uint8Array(
        await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${activityId}:${id}`)),
      );
      return { id, digest: [...mac].map((byte) => byte.toString(16).padStart(2, "0")).join("") };
    }),
  );
  ranked.sort((a, b) => (a.digest === b.digest ? a.id.localeCompare(b.id) : a.digest < b.digest ? -1 : 1));
  return new Map(ranked.map((entry, index) => [entry.id, index + 1]));
}

function positionsOf(classReport: ClassReport | null, pseudonym: string): ReportPosition[] {
  if (!classReport) return [];
  const positions: ReportPosition[] = [];
  for (const axis of classReport.axes) {
    for (const position of axis.positions) {
      if (position.id === pseudonym) {
        positions.push({ axis: axis.name, view: position.view, end: position.end, at: position.at });
      }
    }
  }
  return positions;
}

export function pointOnAxis(
  side: "left" | "middle" | "right",
  strength: number,
): { end: "low" | "middle" | "high"; at: number } {
  if (side === "middle") return { end: "middle", at: 50 };
  return side === "left" ? { end: "low", at: 50 - strength * 10 } : { end: "high", at: 50 + strength * 10 };
}

export function toPlannedClassReport(
  plan: ReportAxesPlan,
  roster: string[],
  submission: PlannedClassReportSubmission,
): ClassReport {
  if (submission.teacherAxes.length !== plan.teacher.length) throw new Error("report_teacher_axes_mismatch");
  if (plan.teacher.length + submission.addedAxes.length > plan.count) throw new Error("report_axes_over_count");
  const { teacherAxes, addedAxes, ...rest } = submission;
  const axes = [
    ...teacherAxes.map(({ positions, why }, index) => {
      const planned = plan.teacher[index];
      if (planned === undefined) throw new Error("report_teacher_axes_mismatch");
      return { ...planned, positions, why };
    }),
    ...addedAxes,
  ];
  const everyone = [...roster].sort(byCodeUnit);
  for (const axis of axes) {
    const listed = axis.positions.map(({ id }) => id).sort();
    if (listed.length !== everyone.length || listed.some((id, index) => id !== everyone[index])) {
      throw new Error("report_axis_roster_mismatch");
    }
  }
  return toClassReport({ ...rest, axes });
}

export function toClassReport(submission: ClassReportSubmission): ClassReport {
  return {
    ...submission,
    axes: submission.axes.map(({ name, left, right, positions, why }) => ({
      name,
      low: left,
      high: right,
      positions: positions.map(({ id, turns, view, side, strength }) => ({
        id,
        turns,
        view,
        ...pointOnAxis(side, strength),
      })),
      why,
    })),
  };
}

export function citesSpokenLines(analysis: StudentAnalysis, spokenLines: number): boolean {
  const cited = analysis.stated
    ? [...analysis.claim.turns, ...analysis.reasons.turns, ...(analysis.tension?.turns ?? [])]
    : analysis.doing.turns;
  return cited.every((turn) => turn <= spokenLines);
}

export function indicatorsCiteSpokenLines(indicators: Record<string, Indicator>, spokenLines: number): boolean {
  return Object.values(indicators).every(({ level, turns }) =>
    level === 0 ? turns.length === 0 : turns.length > 0 && turns.every((turn) => turn <= spokenLines),
  );
}

function payloadOf(text: string, payload: JsonObject | null, key?: string): unknown {
  if (payload !== null) {
    const value = key === undefined ? payload : payload[key];
    if (value === undefined) throw new Error("tool_payload_missing_key");
    return value;
  }
  const stripped = text
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no_json_object_in_text");
  return JSON.parse(stripped.slice(start, end + 1));
}

function textOf(content: string | readonly unknown[]): string {
  if (typeof content === "string") return content;
  const parts: string[] = [];
  for (const part of content) {
    if (typeof part !== "object" || part === null) continue;
    const text = Reflect.get(part, "text");
    if (Reflect.get(part, "type") === "text" && typeof text === "string") {
      parts.push(text);
    }
  }
  return parts.join("");
}

export const AXES_PLAN_KEY = "axesPlan";
const FAUX_CLASS_FAILURE_MARKER = "FORCE-CLASS-REPORT-FAILURE";
const FAUX_GENERATE_FAILURE_MARKER = "FORCE-REPORT-GENERATE-FAILURE";
const FAUX_UNSPOKEN_TURN_MARKER = "FORCE-UNSPOKEN-TURN";
const fauxUnspokenCited = new Set<string>();
const FAUX_INDICATOR_RETRY_MARKER = "FORCE-INDICATOR-RETRY";
const FAUX_INDICATOR_FAILURE_MARKER = "FORCE-INDICATOR-FAILURE";
const fauxIndicatorRetried = new Set<string>();
const FAUX_ENGAGEMENT_RETRY_MARKER = "FORCE-ENGAGEMENT-RETRY";
const FAUX_ENGAGEMENT_FAILURE_MARKER = "FORCE-ENGAGEMENT-FAILURE";
const fauxEngagementRetried = new Set<string>();
const FAUX_STUDENT_EMPTY_ONCE_MARKER = "FORCE-STUDENT-ANSWER-EMPTY-ONCE";
const FAUX_STUDENT_EMPTY_ALWAYS_MARKER = "FORCE-STUDENT-ANSWER-EMPTY-ALWAYS";
const fauxStudentEmptyRetried = new Set<string>();

function fauxReportScript(context: TranscriptContext): AssistantMessage {
  const last = context.messages.filter((message) => message.role !== "system").at(-1);
  const prompt = last?.role === "user" ? textOf(last.content) : "";
  const offered = context.messages.flatMap((message) =>
    message.role === "system" ? (message.toolsAdded ?? []).map((tool) => tool.name) : [],
  );
  if (offered.includes(SUBMIT_STUDENT_INDICATORS)) {
    const none = { level: 0, turns: [], evidence: "" };
    const retryOnce = prompt.includes(FAUX_INDICATOR_RETRY_MARKER) && !fauxIndicatorRetried.has(prompt);
    if (retryOnce) fauxIndicatorRetried.add(prompt);
    const invalid = retryOnce || prompt.includes(FAUX_INDICATOR_FAILURE_MARKER);
    return fauxAssistantMessage(
      [
        fauxToolCall(SUBMIT_STUDENT_INDICATORS, {
          c1: none,
          c2: none,
          s1: none,
          s2: { level: 1, turns: invalid ? [] : [1], evidence: "有給理由但沒有指向特徵" },
          a1: none,
          a2: none,
        }),
      ],
      { stopReason: "toolUse" },
    );
  }
  if (offered.includes(SUBMIT_STUDENT_ENGAGEMENT)) {
    const retryOnce = prompt.includes(FAUX_ENGAGEMENT_RETRY_MARKER) && !fauxEngagementRetried.has(prompt);
    if (retryOnce) fauxEngagementRetried.add(prompt);
    const invalid = retryOnce || prompt.includes(FAUX_ENGAGEMENT_FAILURE_MARKER);
    return fauxAssistantMessage(
      [
        fauxToolCall(SUBMIT_STUDENT_ENGAGEMENT, {
          substance: { level: 2, turns: [1], evidence: "有說出自己的理由，但很簡短" },
          uptake: { level: 0, turns: invalid ? [1] : [], evidence: "" },
          focus: { level: 3, turns: [1], evidence: "發言都扣著題目" },
        }),
      ],
      { stopReason: "toolUse" },
    );
  }
  if (prompt.includes("## Roster:")) {
    if (prompt.includes(FAUX_CLASS_FAILURE_MARKER)) {
      return fauxAssistantMessage([fauxToolCall(SUBMIT_CLASS_REPORT, { students: "schema-mismatch-on-purpose" })], {
        stopReason: "toolUse",
      });
    }
    const rosterLine = prompt.split("## Roster:")[1]?.split("\n")[1] ?? "";
    const roster = rosterLine
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    const first = roster[0] ?? "學生A";
    const second = roster[1] ?? first;
    const axesHeader = /^## Axes: (\d+) in total; the teacher set (\d+|none)$/m.exec(
      prompt.split("## Roster:")[0] ?? "",
    );
    if (axesHeader) {
      const everyone = roster.map((id) => ({ id, turns: [1], view: "v", side: "middle", strength: 1 }));
      const count = Number(axesHeader[1]);
      const teacher = axesHeader[2] === "none" ? 0 : Number(axesHeader[2]);
      return fauxAssistantMessage(
        [
          fauxToolCall(SUBMIT_CLASS_AXES_REPORT, {
            students: [{ id: first, summary: [{ step: "守約→會拉", turns: [1] }] }],
            unstated: [],
            teacherAxes: Array.from({ length: teacher }, () => ({
              positions: everyone,
              why: "x",
            })),
            addedAxes: Array.from({ length: count - teacher }, (_, index) => ({
              name: `補${index + 1}`,
              left: "甲",
              right: "乙",
              positions: everyone,
              why: "x",
            })),
            overview: ["x"],
          }),
        ],
        { stopReason: "toolUse" },
      );
    }
    return fauxAssistantMessage(
      [
        fauxToolCall(SUBMIT_CLASS_REPORT, {
          students: [{ id: first, summary: [{ step: "提出直覺判斷並被追問理由", turns: [1] }] }],
          unstated: [],
          axes: [
            {
              name: "契約與承諾",
              left: "契約至上",
              right: "人情優先",
              positions: [
                { id: first, turns: [1], view: "先守約再談情", side: "middle", strength: 1 },
                { id: second, turns: [1], view: "契約就是契約", side: "left", strength: 4 },
              ],
              why: "多數先守約",
            },
          ],
          overview: ["契約與人情的取捨"],
        }),
      ],
      { stopReason: "toolUse" },
    );
  }
  if (prompt.includes(FAUX_STUDENT_EMPTY_ALWAYS_MARKER)) {
    return fauxAssistantMessage([fauxText("")]);
  }
  const emptyOnce = prompt.includes(FAUX_STUDENT_EMPTY_ONCE_MARKER) && !fauxStudentEmptyRetried.has(prompt);
  if (emptyOnce) {
    fauxStudentEmptyRetried.add(prompt);
    return fauxAssistantMessage([fauxText("")]);
  }
  const citesUnspoken = prompt.includes(FAUX_UNSPOKEN_TURN_MARKER) && !fauxUnspokenCited.has(prompt);
  if (citesUnspoken) fauxUnspokenCited.add(prompt);
  const claimTurns = citesUnspoken ? [99] : [1];
  return fauxAssistantMessage(
    [
      fauxToolCall(SUBMIT_STUDENT_ANALYSIS, {
        report: {
          stated: true,
          claim: { text: "契約應該被遵守", turns: claimTurns },
          reasons: { text: "因為雙方事先同意", turns: [1] },
          tension: null,
        },
      }),
    ],
    { stopReason: "toolUse" },
  );
}

function indentedContinuations(text: string): string {
  return text
    .split("\n")
    .map((line, index) => (index === 0 ? line : `  ${line}`))
    .join("\n");
}
