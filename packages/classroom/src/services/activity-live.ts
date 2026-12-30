import {
  type ActivityLive,
  type ActivitySelfStatus,
  ACTIVITY_IDLE_TIMEOUT_DEFAULT_MINUTES,
  CHAT_PROJECTOR_VERSION,
  DEFAULT_INITIAL_MODE,
  LiveFlagSchema,
  type LiveFlag,
  normalizeViolationType,
  LiveToneSchema,
  type LiveTone,
  SOCRATIC_MODES,
  type SocraticMode,
  type StudentLive,
  type ByokQuotaState,
} from "@socrates/contract";
import { all, type Db } from "@socrates/lib";
import { quotaWindowKindOf, quotaWindowOf } from "@socrates/gateway/gateway/quota-window";

const toneOfEmotion = new Map<string, LiveTone>([
  ["happy", "engaged"],
  ["neutral", "neutral"],
  ["confused", "confused"],
  ["angry", "dismissive"],
]);

function toneOf(emotion: string | null): LiveTone | undefined {
  return emotion === null ? undefined : toneOfEmotion.get(emotion);
}

export interface ByokQuotaRow {
  provider: string;
  monthlyQuotaUsd: number | null;
  monthSpend: number;
}

export const BYOK_WARNING_RATIO = 0.8;

export function byokQuotaOf(rows: readonly ByokQuotaRow[]): ByokQuotaState {
  if (rows.length === 0) return { kind: "unused" };
  const exhausted = new Set<string>();
  const warned = new Set<string>();
  for (const row of rows) {
    if (row.monthlyQuotaUsd === null || row.monthlyQuotaUsd <= 0) continue;
    const ratio = row.monthSpend / row.monthlyQuotaUsd;
    if (ratio >= 1) exhausted.add(row.provider);
    else if (ratio >= BYOK_WARNING_RATIO) warned.add(row.provider);
  }
  const byProvider = (a: string, b: string) => a.localeCompare(b);
  if (exhausted.size > 0) return { kind: "exhausted", providers: [...exhausted].sort(byProvider) };
  if (warned.size > 0) return { kind: "warning", providers: [...warned].sort(byProvider) };
  return { kind: "ok" };
}

export interface ByokQuotaSpendRow {
  provider_id: string;
  monthly_quota_usd: number | null;
  quota_window: string;
  month_spend: number;
  week_spend: number;
  rolling_spend: number;
}

export function byokQuotaRowOf(row: ByokQuotaSpendRow): ByokQuotaRow {
  const kind = quotaWindowKindOf(row.quota_window);
  const monthSpend = kind === "weekly" ? row.week_spend : kind === "rolling7d" ? row.rolling_spend : row.month_spend;
  return { provider: row.provider_id, monthlyQuotaUsd: row.monthly_quota_usd, monthSpend };
}

export async function byokQuotaRows(db: Db, teacherId: string): Promise<ByokQuotaRow[]> {
  const now = new Date();
  const monthStart = quotaWindowOf("monthly", now).start;
  const weekStart = quotaWindowOf("weekly", now).start;
  const rollingStart = quotaWindowOf("rolling7d", now).start;
  const rows = await all<ByokQuotaSpendRow>(
    db,
    `SELECT k.provider_id, k.monthly_quota_usd, k.quota_window,
            (SELECT COALESCE(SUM(u.cost_usd), 0) FROM teacher_key_usage u
             WHERE u.user_id = k.user_id AND u.provider_id = k.provider_id AND u.created_at >= $monthStart) AS month_spend,
            (SELECT COALESCE(SUM(u.cost_usd), 0) FROM teacher_key_usage u
             WHERE u.user_id = k.user_id AND u.provider_id = k.provider_id AND u.created_at >= $weekStart) AS week_spend,
            (SELECT COALESCE(SUM(u.cost_usd), 0) FROM teacher_key_usage u
             WHERE u.user_id = k.user_id AND u.provider_id = k.provider_id AND u.created_at >= $rollingStart) AS rolling_spend
     FROM teacher_keys k
     WHERE k.user_id = $uid AND k.disabled_at IS NULL`,
    { uid: teacherId, monthStart, weekStart, rollingStart },
  );
  return rows.map(byokQuotaRowOf);
}

export type StudentLiveStatus = StudentLive["status"];

const MINUTE_MS = 60_000;

export function studentLiveStatusOf(
  rounds: number | null,
  lastActiveAt: number | null,
  concludedAt: number | null,
  now: number,
  idleTimeoutMinutes: number,
): StudentLiveStatus {
  if (concludedAt !== null) return "concluded";
  if (rounds === null) return "unknown";
  if (rounds === 0) return "not_started";
  if (lastActiveAt === null) return "unknown";
  return now - lastActiveAt < idleTimeoutMinutes * MINUTE_MS ? "active" : "idle";
}

export function backfillTargets<T>(pending: readonly T[], bucket: number, limit: number): T[] {
  if (pending.length === 0 || limit <= 0) return [];
  const offset = (bucket * limit) % pending.length;
  const selected: T[] = [];
  for (let index = 0; index < Math.min(limit, pending.length); index++) {
    const target = pending[(offset + index) % pending.length];
    if (target !== undefined) selected.push(target);
  }
  return selected;
}

export interface LiveAggregate {
  rounds: number;
  lastActiveAt: number | null;
  concludedAt: number | null;
  conclusionProposed: boolean;
  flags: LiveFlag[];
  tone: LiveTone | null;
  mode: SocraticMode | null;
}

export interface EventRow {
  participant_id: string | null;
  entry_id: number;
  kind: string;
  role: string | null;
  emotion: string | null;
  violation_type: string | null;
  mode: string | null;
  occurred_at: number;
}

export function liveAggregateOf(events: readonly EventRow[]): LiveAggregate {
  let rounds = 0;
  let lastActiveAt: number | null = null;
  let concludedAt: number | null = null;
  let conclusionProposed = false;
  let latestEmotion: { entryId: number; emotion: string } | null = null;
  let latestMode: { entryId: number; mode: SocraticMode } | null = null;
  const flags = new Map<string, LiveFlag>();
  for (const event of events) {
    if (event.kind === "message" && event.role === "user") {
      rounds++;
      lastActiveAt = lastActiveAt === null || event.occurred_at >= lastActiveAt ? event.occurred_at : lastActiveAt;
    } else if (event.kind === "conclusion_proposed") {
      conclusionProposed = true;
    } else if (event.kind === "concluded") {
      concludedAt ??= event.occurred_at;
    } else if (event.kind === "violation" && event.violation_type !== null) {
      const parsed = LiveFlagSchema.safeParse({
        id: String(event.entry_id),
        type: normalizeViolationType(event.violation_type),
      });
      if (!parsed.success) continue;
      const existing = flags.get(parsed.data.type);
      if (existing === undefined || event.entry_id > Number(existing.id)) flags.set(parsed.data.type, parsed.data);
    } else if (event.kind === "mode" && event.mode !== null) {
      const mode = SOCRATIC_MODES.find((candidate) => candidate === event.mode);
      if (mode && (latestMode === null || event.entry_id > latestMode.entryId))
        latestMode = { entryId: event.entry_id, mode };
    } else if (event.kind === "emotion" && event.emotion !== null) {
      if (latestEmotion === null || event.entry_id > latestEmotion.entryId) {
        latestEmotion = { entryId: event.entry_id, emotion: event.emotion };
      }
    }
  }
  const mappedTone = latestEmotion === null ? undefined : toneOf(latestEmotion.emotion);
  return {
    rounds,
    lastActiveAt,
    concludedAt,
    conclusionProposed,
    flags: [...flags.values()],
    tone: mappedTone === undefined ? null : LiveToneSchema.parse(mappedTone),
    mode: latestMode?.mode ?? (rounds > 0 ? DEFAULT_INITIAL_MODE : null),
  };
}

interface SnapshotRow extends EventRow {
  checkpoint: number | null;
  projector_version: number | null;
  display_name: string;
  participant_kind: string | null;
  finished_at: string | null;
  live_projection_legacy: number;
  idle_timeout_minutes: number;
}

export type ActivityLiveRoster = ActivityLive extends infer T
  ? T extends { status: "active" | "finished" }
    ? Omit<T, "systemHealth" | "byokQuota" | "joinCode" | "joinUrl">
    : never
  : never;

export interface LiveSnapshot {
  live: ActivityLiveRoster;
  reproject: string[];
}

export async function activityLiveSnapshot(db: Db, activityId: string): Promise<LiveSnapshot | null> {
  const rows = await all<SnapshotRow>(
    db,
    `SELECT p.id AS participant_id, p.display_name, p.kind AS participant_kind, a.finished_at, a.live_projection_legacy,
            a.idle_timeout_minutes, c.last_entry_id AS checkpoint, c.projector_version,
            e.entry_id, e.kind, e.role, e.emotion, e.violation_type, e.mode, e.occurred_at
     FROM activities a
     LEFT JOIN activity_participants p ON p.activity_id = a.id AND p.kind != 'teacher'
     LEFT JOIN chat_projection_checkpoints c ON c.activity_id = p.activity_id AND c.participant_id = p.id
     LEFT JOIN chat_turn_events e ON e.activity_id = p.activity_id AND e.participant_id = p.id
     WHERE a.id = $aid ORDER BY p.id, e.entry_id`,
    { aid: activityId },
  );
  if (!rows.length) return null;
  const now = Date.now();
  const first = rows[0];
  const asOf = new Date(now).toISOString();
  const finishedAt = first?.finished_at ?? null;
  const idleTimeoutMinutes = first?.idle_timeout_minutes ?? ACTIVITY_IDLE_TIMEOUT_DEFAULT_MINUTES;
  const students: StudentLive[] = [];
  const grouped = new Map<
    string,
    {
      name: string;
      kind: "member" | "guest";
      checkpoint: number | null;
      projectorVersion: number | null;
      legacy: number;
      events: EventRow[];
    }
  >();
  for (const row of rows) {
    if (row.participant_id === null) continue;
    const existing = grouped.get(row.participant_id);
    if (existing) {
      existing.events.push(row);
      continue;
    }
    grouped.set(row.participant_id, {
      name: row.display_name,
      kind: row.participant_kind === "guest" ? "guest" : "member",
      checkpoint: row.checkpoint,
      projectorVersion: row.projector_version,
      legacy: row.live_projection_legacy,
      events: [row],
    });
  }
  const reproject: string[] = [];
  for (const [participantId, entry] of grouped) {
    if (entry.projectorVersion !== null && entry.projectorVersion < CHAT_PROJECTOR_VERSION)
      reproject.push(participantId);
    if (entry.checkpoint === null && entry.legacy === 1) {
      reproject.push(participantId);
      students.push({
        id: participantId,
        name: entry.name,
        kind: entry.kind,
        status: "unknown",
        rounds: null,
        lastActiveAt: null,
        concludedAt: null,
        conclusionProposed: false,
        flags: null,
        tone: null,
        mode: null,
      });
      continue;
    }
    const derived = liveAggregateOf(entry.events);
    students.push({
      id: participantId,
      name: entry.name,
      kind: entry.kind,
      status: studentLiveStatusOf(derived.rounds, derived.lastActiveAt, derived.concludedAt, now, idleTimeoutMinutes),
      rounds: derived.rounds,
      lastActiveAt: derived.lastActiveAt === null ? null : new Date(derived.lastActiveAt).toISOString(),
      concludedAt: derived.concludedAt === null ? null : new Date(derived.concludedAt).toISOString(),
      conclusionProposed: derived.conclusionProposed,
      flags: derived.flags,
      tone: derived.tone,
      mode: derived.mode,
    });
  }
  const live: ActivityLiveRoster =
    finishedAt === null
      ? { activityId, idleTimeoutMinutes, status: "active", finishedAt: null, asOf, students }
      : { activityId, idleTimeoutMinutes, status: "finished", finishedAt, asOf, students };
  return { live, reproject };
}

export function activitySelfStatusOf(snapshot: LiveSnapshot, participantId: string): ActivitySelfStatus | null {
  const student = snapshot.live.students.find((candidate) => candidate.id === participantId);
  if (!student) return null;
  return {
    participantId,
    status: student.status,
    conclusionProposed: student.conclusionProposed,
    rounds: student.rounds,
    lastActiveAt: student.lastActiveAt,
    concludedAt: student.concludedAt,
    idleTimeoutMinutes: snapshot.live.idleTimeoutMinutes,
    finishedAt: snapshot.live.status === "finished" ? snapshot.live.finishedAt : null,
  };
}
