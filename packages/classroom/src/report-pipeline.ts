import type {
  ClassReport,
  ClassReportAxis,
  ClassReportSubmission,
  Engagement,
  Indicator,
  Lang,
  ReportAxisSubmission,
  ReportPosition,
  StoredStudentReports,
  StudentAnalysis,
  ThinkingIndicators,
  ViolationSlice,
} from "@socrates/contract";
import {
  ClassReportSubmissionSchema,
  EMERGENT_AXES_MAX,
  EngagementSchema,
  StudentAnalysisSchema,
  ThinkingIndicatorsSchema,
  byCodeUnit,
  coerceLang,
} from "@socrates/contract";
import {
  issuePathLabel,
  runStructured,
  type SchemaIssue,
  type StructuredFailureReason,
  type StructuredFailureUpstream,
  type StructuredResult,
} from "@socrates/agent/agents/structured";
import { instructionsFor } from "@socrates/agent/agents/profiles";
import { ProviderStallError, type LlmEndpoint } from "@socrates/gateway/endpoint/contract";
import { classifyFailure } from "@socrates/gateway/gateway/failure-class";
import type { ZodType } from "zod";
import { all, one, run } from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { teacherOfActivity } from "./services/members";
import { storedTranscriptsOf, type StoredTranscript } from "./services/chat-transcripts";
import { ReportExecution, ReportTimeoutError, type ReportTimeoutCode } from "./report-execution";
import { studentReportInput } from "./prompts/inputs";
import { REPORT_PROFILES, type ReportProfileName } from "./profiles";
import {
  PlannedClassReportSubmissionSchema,
  type PlannedClassReportSubmission,
  type ReportAxesPlan,
} from "./report-submit";
import { fauxReportScript, FAUX_GENERATE_FAILURE_MARKER } from "./report-faux";

export const REPORT_BATCH_CONCURRENCY = 4;

export class ReportModelRequestError extends Error {
  constructor() {
    super("report_model_request_failed");
    this.name = "ReportModelRequestError";
  }
}

export function isTransientReportModelError(error: unknown): boolean {
  return (
    error instanceof ReportModelRequestError ||
    (error instanceof Error && /^(?:Error:\s*)?report_model_request_failed$/.test(error.message))
  );
}

const EMPTY_CLASS_OVERVIEW: Record<Lang, string> = {
  zh: "這場活動沒有學生發言。",
  en: "No students spoke during this activity.",
  es: "Ningún estudiante intervino en esta actividad.",
  ja: "このアクティビティでは誰も発言しませんでした。",
  de: "Während dieser Aktivität hat sich kein Schüler geäußert.",
  fr: "Aucun élève ne s'est exprimé pendant cette activité.",
  pt: "Nenhum estudante falou durante esta atividade.",
  ko: "이 활동에서 발언한 학생이 없습니다.",
  th: "ไม่มีนักเรียนพูดในกิจกรรมนี้",
};

export interface RawTranscript {
  messages: Array<{ role: "user" | "assistant"; turn: number; text: string }>;
  turns: number;
  violations: ViolationSlice[];
}

export interface ReportPipelineDeps {
  db: Db;
  drainProjection(activityId: string, participantId: string): Promise<void>;
  endpoint: LlmEndpoint;
  secret: string;
  deadlineAt?: number;
  execution?: ReportExecution;
}

type ReportModelDeps = Pick<ReportPipelineDeps, "endpoint" | "deadlineAt" | "execution">;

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

function indentedContinuations(text: string): string {
  return text
    .split("\n")
    .map((line, index) => (index === 0 ? line : `  ${line}`))
    .join("\n");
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

export interface ActivityContext {
  activity: { title: string; statement: string };
  participants: Array<{ id: string; display_name: string }>;
  teacherId: string | null;
  lang: Lang;
  batchSize: number;
}

export async function loadActivityContext(deps: ReportPipelineDeps, activityId: string): Promise<ActivityContext> {
  const activity = await one<{ title: string; statement: string }>(
    deps.db,
    `SELECT t.title, t.statement
     FROM activities a JOIN topics t ON t.id = a.topic_id WHERE a.id = $id`,
    { id: activityId },
  );
  if (!activity) throw new Error("activity_missing");
  if (deps.endpoint.faux && activity.statement.includes(FAUX_GENERATE_FAILURE_MARKER)) {
    throw new Error("faux_report_generate_failure");
  }
  const participants = await all<{ id: string; display_name: string }>(
    deps.db,
    `SELECT p.id, p.display_name
     FROM activity_participants p JOIN activities a ON a.id = p.activity_id JOIN classrooms c ON c.id = a.classroom_id
     WHERE p.activity_id = $aid AND (p.kind = 'teacher' OR p.user_id IS NULL OR p.user_id IS NOT c.teacher_id)
     ORDER BY p.joined_at, p.id`,
    { aid: activityId },
  );
  const teacherId = await teacherOfActivity(deps.db, activityId);
  const lang = await teacherLanguage(deps.db, activityId);
  const budget = await deps.endpoint.capacityOf(teacherId, "batch");
  return {
    activity,
    participants,
    teacherId,
    lang,
    batchSize: reportBatchSizeOf(budget, participants.length),
  };
}

export function reportBatchSizeOf(capacity: number, participantCount: number): number {
  const concurrency = capacity > 0 ? Math.min(capacity, REPORT_BATCH_CONCURRENCY) : REPORT_BATCH_CONCURRENCY;
  return Math.min(concurrency, participantCount);
}

async function teacherLanguage(db: Db, activityId: string): Promise<Lang> {
  const teacherId = await teacherOfActivity(db, activityId);
  if (!teacherId) return "zh";
  const row = await one<{ lang: unknown }>(db, "SELECT lang FROM users WHERE id = $id", { id: teacherId });
  return coerceLang(row?.lang);
}

export async function collectTranscripts(
  deps: ReportPipelineDeps,
  activityId: string,
  participants: readonly { id: string }[],
): Promise<Record<string, RawTranscript>> {
  await Promise.all(participants.map((participant) => deps.drainProjection(activityId, participant.id)));
  const stored = await storedTranscriptsOf(
    deps.db,
    activityId,
    participants.map((participant) => participant.id),
  );
  return transcriptRecordOf(participants, stored);
}

export function transcriptRecordOf(
  participants: readonly { id: string }[],
  stored: ReadonlyMap<string, StoredTranscript>,
): Record<string, RawTranscript> {
  const transcripts: Record<string, RawTranscript> = {};
  for (const participant of participants) {
    const transcript = stored.get(participant.id);
    const messages = transcript?.messages ?? [];
    transcripts[participant.id] = {
      messages,
      turns: messages.filter((message) => message.role === "user").length,
      violations: collapseViolations(transcript?.violations ?? []),
    };
  }
  return transcripts;
}

export function rosterOf<T extends { id: string }>(
  participants: readonly T[],
  transcripts: Record<string, RawTranscript | undefined>,
): T[] {
  return participants.filter((participant) => {
    const transcript = transcripts[participant.id];
    return transcript === undefined || transcript.turns > 0;
  });
}

export async function assignPseudonyms(
  deps: ReportPipelineDeps,
  activityId: string,
  roster: readonly { id: string }[],
): Promise<Record<string, string>> {
  const { report } = gatewayConfig;
  const ranks = await pseudonymRanks(
    deps.secret,
    activityId,
    roster.map((p) => p.id),
  );
  const pseudonyms = new Map<string, string>();
  for (const participant of roster) {
    const existing = await one<{ pseudonym: string }>(
      deps.db,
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
        deps.db,
        "INSERT INTO pseudonyms (activity_id, participant_id, pseudonym) VALUES ($aid, $pid, $p) ON CONFLICT DO NOTHING",
        { aid: activityId, pid: participant.id, p: pseudonym },
      );
    }
  }
  return Object.fromEntries(pseudonyms);
}

function numericsOf(message: string): string | undefined {
  return /(?:^|[\s(:])(\d{3,5})\)?\s*:/.exec(message)?.[1];
}

function upstreamOfThrown(error: unknown): StructuredFailureUpstream | undefined {
  if (!(error instanceof Error)) return undefined;
  const errorCode = numericsOf(error.message);
  const failureClass = classifyFailure({ errorMessage: error.message }).failureClass;
  return {
    ...(errorCode === undefined ? {} : { errorCode }),
    failureClass,
  };
}

function payloadOf(value: unknown, key?: string): unknown {
  if (key === undefined || value === null || typeof value !== "object") return value;
  const field: unknown = Reflect.get(value, key);
  if (field === undefined) throw new Error("tool_payload_missing_key");
  return field;
}

async function structuredAttempt<T>(
  deps: ReportModelDeps,
  profileName: ReportProfileName,
  input: string,
  lang: Lang,
  teacherId: string | null,
  parse: (payload: unknown) => T,
  options: { signal?: AbortSignal; callAttempt?: number } = {},
): Promise<StructuredResult<T>> {
  const { signal, callAttempt = 1 } = options;
  signal?.throwIfAborted();
  const execution =
    deps.execution ??
    new ReportExecution(
      deps.deadlineAt ?? Infinity,
      gatewayConfig.report.callTimeoutMs,
      gatewayConfig.report.cleanupGraceMs,
    );
  execution.assertActive();
  const profile = REPORT_PROFILES[profileName];
  const startedAt = Date.now();
  let upstream: StructuredFailureUpstream | undefined;
  const logFailure = (
    code: StructuredFailureReason | ReportTimeoutCode | "request_failed",
    issues?: readonly SchemaIssue[],
  ) =>
    console.error("[report] model call failed", {
      stage: profileName,
      callAttempt,
      elapsedMs: Date.now() - startedAt,
      code,
      ...(upstream ? { upstream } : {}),
      ...(issues ? { issuePaths: issues.map((issue) => issuePathLabel(issue.path)) } : {}),
    });
  let result: StructuredResult<T>;
  try {
    const repairRounds = gatewayConfig.report.repairRounds;
    deps.endpoint.faux?.appendResponses(Array.from({ length: 1 + repairRounds }, () => fauxReportScript));
    result = await execution.call(
      (callSignal) =>
        runStructured({
          endpoint: deps.endpoint,
          teacherId,
          trafficClass: profile.trafficClass,
          systemPrompt: instructionsFor(profile, lang),
          input,
          tool: profile.tool,
          thinkingLevel: profile.thinkingLevel,
          repairRounds,
          parse,
          signal: callSignal,
          onUpstreamFailure: (failure) => {
            upstream = failure;
          },
        }),
      signal,
    );
  } catch (error) {
    if (error instanceof ReportTimeoutError) {
      logFailure(error.code);
      throw error;
    }
    if (signal?.aborted) throw error;
    if (error instanceof ProviderStallError) {
      const reason = new ReportTimeoutError("report_provider_stall");
      execution.cancel(reason);
      logFailure(reason.code);
      throw reason;
    }
    const requestUpstream = upstreamOfThrown(error);
    if (requestUpstream) upstream = requestUpstream;
    logFailure("request_failed");
    throw new ReportModelRequestError();
  }
  if (result.kind === "failed") {
    logFailure(result.reason, result.reason === "invalid_payload" ? result.issues : undefined);
    if (result.reason === "stream_error" || result.reason === "stream_aborted" || result.reason === "no_answer") {
      throw new ReportModelRequestError();
    }
  }
  return result;
}

export async function studentAnalysisOf(
  deps: ReportModelDeps,
  activity: { title: string; statement: string },
  transcript: string,
  spokenLines: number,
  teacherId: string | null,
  lang: Lang,
  signal?: AbortSignal,
): Promise<StudentAnalysis | null> {
  if (!transcript.trim()) return null;
  for (let attempt = 0; attempt < gatewayConfig.report.studentAttempts; attempt += 1) {
    const result = await structuredAttempt(
      deps,
      "student-report",
      studentReportInput(activity, transcript),
      lang,
      teacherId,
      (payload) => {
        const analysis = StudentAnalysisSchema.parse(payloadOf(payload, "report"));
        if (!citesSpokenLines(analysis, spokenLines)) throw new Error("report_turn_not_spoken");
        return analysis;
      },
      { signal, callAttempt: attempt + 1 },
    );
    if (result.kind === "ok") return result.value;
  }
  return null;
}

async function leveledJudgmentOf<T extends Record<string, Indicator>>(
  deps: ReportModelDeps,
  profileName: "student-indicators" | "student-engagement",
  schema: ZodType<T>,
  activity: { title: string; statement: string },
  transcript: string,
  spokenLines: number,
  teacherId: string | null,
  lang: Lang,
  signal?: AbortSignal,
): Promise<T | null> {
  if (!transcript.trim()) return null;
  for (let attempt = 0; attempt < gatewayConfig.report.studentAttempts; attempt += 1) {
    const result = await structuredAttempt(
      deps,
      profileName,
      studentReportInput(activity, transcript),
      lang,
      teacherId,
      (payload) => {
        const judged = schema.parse(payload);
        if (!indicatorsCiteSpokenLines(judged, spokenLines)) throw new Error("report_indicator_turns_invalid");
        return judged;
      },
      { signal, callAttempt: attempt + 1 },
    );
    if (result.kind === "ok") return result.value;
  }
  return null;
}

export function studentIndicatorsOf(
  deps: ReportModelDeps,
  activity: { title: string; statement: string },
  transcript: string,
  spokenLines: number,
  teacherId: string | null,
  lang: Lang,
  signal?: AbortSignal,
): Promise<ThinkingIndicators | null> {
  return leveledJudgmentOf(
    deps,
    "student-indicators",
    ThinkingIndicatorsSchema,
    activity,
    transcript,
    spokenLines,
    teacherId,
    lang,
    signal,
  );
}

export function studentEngagementOf(
  deps: ReportModelDeps,
  activity: { title: string; statement: string },
  transcript: string,
  spokenLines: number,
  teacherId: string | null,
  lang: Lang,
  signal?: AbortSignal,
): Promise<Engagement | null> {
  return leveledJudgmentOf(
    deps,
    "student-engagement",
    EngagementSchema,
    activity,
    transcript,
    spokenLines,
    teacherId,
    lang,
    signal,
  );
}

async function validatedClassReportOf(
  deps: ReportModelDeps,
  profileName: "class-report" | "class-report-axes",
  input: string,
  teacherId: string | null,
  lang: Lang,
  parse: (payload: unknown) => ClassReport,
  signal?: AbortSignal,
): Promise<ClassReport> {
  for (let callAttempt = 1; callAttempt <= gatewayConfig.report.classAttempts; callAttempt += 1) {
    const result = await structuredAttempt(deps, profileName, input, lang, teacherId, parse, { signal, callAttempt });
    if (result.kind === "ok") return result.value;
  }
  throw new Error("report_class_validation_failed");
}

export async function openClassReportOf(
  deps: ReportModelDeps,
  input: string,
  teacherId: string | null,
  lang: Lang,
  signal?: AbortSignal,
): Promise<ClassReport> {
  return validatedClassReportOf(
    deps,
    "class-report",
    input,
    teacherId,
    lang,
    (payload) => toClassReport(ClassReportSubmissionSchema.parse(payloadOf(payload))),
    signal,
  );
}

export async function plannedClassReportOf(
  deps: ReportModelDeps,
  plan: ReportAxesPlan,
  roster: string[],
  input: string,
  teacherId: string | null,
  lang: Lang,
  signal?: AbortSignal,
): Promise<ClassReport> {
  return validatedClassReportOf(
    deps,
    "class-report-axes",
    input,
    teacherId,
    lang,
    (payload) => toPlannedClassReport(plan, roster, PlannedClassReportSubmissionSchema.parse(payloadOf(payload))),
    signal,
  );
}

export function emptyClassReportOf(lang: Lang): ClassReport {
  return { students: [], unstated: [], axes: [], emergentAxes: [], overview: [EMPTY_CLASS_OVERVIEW[lang]] };
}

export function renderedTranscriptsOf(
  roster: readonly { id: string }[],
  transcripts: Record<string, RawTranscript | undefined>,
  pseudonyms: Record<string, string>,
): Map<string, { text: string; violations: ViolationSlice[] }> {
  const map = new Map<string, string>(Object.entries(pseudonyms));
  const rendered = new Map<string, { text: string; violations: ViolationSlice[] }>();
  for (const participant of roster) {
    rendered.set(participant.id, renderTranscript(participant.id, transcripts[participant.id], map));
  }
  return rendered;
}

export async function judgeBatch<T>(
  judge: (transcript: string, spokenLines: number, participantId: string, signal: AbortSignal) => Promise<T | null>,
  batch: readonly { id: string }[],
  transcripts: Record<string, RawTranscript | undefined>,
  rendered: Map<string, { text: string; violations: ViolationSlice[] }>,
  parentSignal?: AbortSignal,
): Promise<Record<string, T | null>> {
  const results: Record<string, T | null> = {};
  const controller = new AbortController();
  const signal = parentSignal ? AbortSignal.any([controller.signal, parentSignal]) : controller.signal;
  signal.throwIfAborted();
  const queue = [...batch];
  const workerCount = Math.max(1, Math.min(REPORT_BATCH_CONCURRENCY, batch.length));
  const worker = async (): Promise<void> => {
    for (;;) {
      if (signal.aborted) return;
      const participant = queue.shift();
      if (!participant) return;
      const transcript = rendered.get(participant.id)?.text ?? "";
      const spokenLines = transcripts[participant.id]?.turns ?? 0;
      signal.throwIfAborted();
      results[participant.id] = await judge(transcript, spokenLines, participant.id, signal);
    }
  };
  const pending = batch.length === 0 ? [] : Array.from({ length: workerCount }, () => worker());
  try {
    await Promise.all(pending);
  } catch (error) {
    controller.abort(new Error("report_batch_aborted"));
    await Promise.allSettled(pending);
    throw error;
  }
  return results;
}

export function pointOnAxis(
  side: "left" | "middle" | "right",
  strength: number,
): { end: "low" | "middle" | "high"; at: number } {
  if (side === "middle") return { end: "middle", at: 50 };
  return side === "left" ? { end: "low", at: 50 - strength * 10 } : { end: "high", at: 50 + strength * 10 };
}

function submittedAxisToClassAxis(axis: ReportAxisSubmission): ClassReportAxis {
  return {
    name: axis.name,
    low: axis.left,
    high: axis.right,
    positions: axis.positions.map(({ id, turns, view, side, strength }) => ({
      id,
      turns,
      view,
      ...pointOnAxis(side, strength),
    })),
    why: axis.why,
  };
}

function assertUniqueAxisNames(axes: readonly ClassReportAxis[]): void {
  const seen = new Set<string>();
  for (const axis of axes) {
    if (seen.has(axis.name)) throw new Error("report_axis_names_not_unique");
    seen.add(axis.name);
  }
}

export function toPlannedClassReport(
  plan: ReportAxesPlan,
  roster: string[],
  submission: PlannedClassReportSubmission,
): ClassReport {
  if (submission.teacherAxes.length !== plan.teacher.length) throw new Error("report_teacher_axes_mismatch");
  if (submission.emergentAxes.length > EMERGENT_AXES_MAX) throw new Error("report_emergent_axes_over_limit");
  const axes = submission.teacherAxes.map(({ positions, why }, index) => {
    const planned = plan.teacher[index];
    if (planned === undefined) throw new Error("report_teacher_axes_mismatch");
    return submittedAxisToClassAxis({ ...planned, positions, why });
  });
  const emergentAxes = submission.emergentAxes.map(submittedAxisToClassAxis);
  assertUniqueAxisNames([...axes, ...emergentAxes]);
  const everyone = [...roster].sort(byCodeUnit);
  for (const axis of [...axes, ...emergentAxes]) {
    const listed = axis.positions.map(({ id }) => id).sort();
    if (listed.length !== everyone.length || listed.some((id, index) => id !== everyone[index])) {
      throw new Error("report_axis_roster_mismatch");
    }
  }
  return {
    students: submission.students,
    unstated: submission.unstated,
    axes,
    emergentAxes,
    overview: submission.overview,
  };
}

export function toClassReport(submission: ClassReportSubmission): ClassReport {
  if (submission.emergentAxes.length > EMERGENT_AXES_MAX) throw new Error("report_emergent_axes_over_limit");
  const emergentAxes = submission.emergentAxes.map(submittedAxisToClassAxis);
  assertUniqueAxisNames(emergentAxes);
  return {
    students: submission.students,
    unstated: submission.unstated,
    axes: [],
    emergentAxes,
    overview: submission.overview,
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

export function positionsOf(classReport: ClassReport | null, pseudonym: string): ReportPosition[] {
  if (!classReport) return [];
  const positions: ReportPosition[] = [];
  for (const axis of [...classReport.axes, ...classReport.emergentAxes]) {
    for (const position of axis.positions) {
      if (position.id === pseudonym) {
        positions.push({ axis: axis.name, view: position.view, end: position.end, at: position.at });
      }
    }
  }
  return positions;
}

export const JUDGMENT_KINDS = ["analyses", "indicators", "engagement"] as const;
export type JudgmentKind = (typeof JUDGMENT_KINDS)[number];

export interface PersistedJudgments {
  analyses: Record<string, StudentAnalysis | null>;
  indicators: Record<string, ThinkingIndicators | null>;
  engagement: Record<string, Engagement | null>;
}

export function emptyJudgments(): PersistedJudgments {
  return { analyses: {}, indicators: {}, engagement: {} };
}

export function judgedCountOf(judgments: PersistedJudgments): number {
  return JUDGMENT_KINDS.reduce((count, kind) => count + Object.keys(judgments[kind]).length, 0);
}

export function studentsPayloadOf(
  roster: readonly { id: string; display_name: string }[],
  judgments: PersistedJudgments,
  pseudonyms: Record<string, string>,
  rendered: Map<string, { text: string; violations: ViolationSlice[] }>,
  classReport: ClassReport | null,
): StoredStudentReports {
  const students: StoredStudentReports = {};
  for (const participant of roster) {
    const participantId = participant.id;
    const pseudonym = pseudonyms[participantId] ?? participantId;
    students[participantId] = {
      participantName: participant.display_name,
      pseudonym,
      analysis: judgments.analyses[participantId] ?? null,
      indicators: judgments.indicators[participantId] ?? null,
      engagement: judgments.engagement[participantId] ?? null,
      violations: rendered.get(participantId)?.violations ?? [],
      positions: positionsOf(classReport, pseudonym),
    };
  }
  return students;
}
