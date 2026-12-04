import type { EntryRecord } from "@earendil-works/pi-durable";
import {
  type ActivityLive,
  LiveFlagSchema,
  type LiveProgress,
  type LiveFlag,
  type LiveTone,
  LiveToneSchema,
  type StudentLive,
} from "@socrates/contract";
import { z } from "zod";
import { all, type Db, run } from "@socrates/lib";

export type { LiveProgress };

const LIVE_ACTIVE_WINDOW_MS = 120_000;
const StoredFlagsSchema = z.array(LiveFlagSchema);
const toneOfEmotion = new Map<unknown, LiveTone>([
  ["happy", "engaged"],
  ["neutral", "neutral"],
  ["confused", "confused"],
  ["angry", "dismissive"],
]);

function toneOf(data: unknown): LiveTone | undefined {
  return data && typeof data === "object" && "emotion" in data ? toneOfEmotion.get(data.emotion) : undefined;
}

export type StudentLiveStatus = StudentLive["status"];

export interface LiveProgressRow {
  rounds: number | null;
  last_active_at: number | null;
  flags: string | null;
  tone: string | null;
}

export interface NormalizedLiveRow {
  status: StudentLiveStatus;
  rounds: number | null;
  lastActiveAt: string | null;
  flags: LiveFlag[] | null;
  tone: LiveTone | null;
}

export function studentLiveStatusOf(
  rounds: number | null,
  lastActiveAt: number | null,
  now: number,
): StudentLiveStatus {
  if (rounds === null) return "unknown";
  if (rounds === 0) return "not_started";
  if (lastActiveAt === null) return "unknown";
  return now - lastActiveAt < LIVE_ACTIVE_WINDOW_MS ? "active" : "idle";
}

export function normalizeLiveRow(row: LiveProgressRow, options: { legacy: boolean; now: number }): NormalizedLiveRow {
  const rounds = row.rounds ?? (options.legacy ? null : 0);
  const status = studentLiveStatusOf(rounds, row.last_active_at, options.now);
  if (status === "unknown") return { status, rounds: null, lastActiveAt: null, flags: null, tone: null };
  const flags = StoredFlagsSchema.safeParse(JSON.parse(row.flags ?? "[]"));
  const tone = LiveToneSchema.safeParse(row.tone);
  return {
    status,
    rounds,
    lastActiveAt: row.last_active_at === null ? null : new Date(row.last_active_at).toISOString(),
    flags: flags.success ? flags.data : [],
    tone: tone.success ? tone.data : null,
  };
}

export function backfillTargets(students: readonly StudentLive[], bucket: number, limit: number): StudentLive[] {
  const pending = students.filter((student) => student.status === "unknown");
  if (pending.length === 0 || limit <= 0) return [];
  const offset = (bucket * limit) % pending.length;
  const selected: StudentLive[] = [];
  for (let index = 0; index < Math.min(limit, pending.length); index++) {
    const target = pending[(offset + index) % pending.length];
    if (target) selected.push(target);
  }
  return selected;
}

export function appendLiveEntries(progress: LiveProgress, entries: readonly EntryRecord[]): LiveProgress {
  let { lastEntryId, rounds, lastActiveAt, tone } = progress;
  const flags = new Map(progress.flags.map((flag) => [flag.type, flag]));
  for (const entry of entries) {
    lastEntryId = entry.id;
    if (entry.kind === "pi.user") {
      rounds++;
      const user = entry.model?.find((message) => message.role === "user");
      if (user && Number.isFinite(user.timestamp)) lastActiveAt = user.timestamp;
      else lastActiveAt = Date.now();
    }
    if (entry.kind === "app.violation") {
      const data = entry.data;
      const type = data && typeof data === "object" && "type" in data ? data.type : undefined;
      const parsed = LiveFlagSchema.safeParse({ id: String(entry.id), type: type ?? "other" });
      if (parsed.success) flags.set(parsed.data.type, parsed.data);
    }
    if (entry.kind === "app.emotion") tone = toneOf(entry.data) ?? tone;
  }
  return { lastEntryId, rounds, lastActiveAt, flags: [...flags.values()], tone };
}

export async function saveLiveProgress(db: Db, activityId: string, participantId: string, progress: LiveProgress) {
  await run(
    db,
    `INSERT INTO activity_live_progress (activity_id, participant_id, last_entry_id, rounds, last_active_at, flags, tone)
     SELECT activity_id, id, $entry, $rounds, $active, $flags, $tone
     FROM activity_participants WHERE activity_id = $aid AND id = $pid AND kind != 'teacher'
     ON CONFLICT(activity_id, participant_id) DO UPDATE SET
       last_entry_id = excluded.last_entry_id, rounds = excluded.rounds,
       last_active_at = excluded.last_active_at, flags = excluded.flags, tone = excluded.tone
     WHERE activity_live_progress.last_entry_id < excluded.last_entry_id`,
    {
      aid: activityId,
      pid: participantId,
      entry: progress.lastEntryId,
      rounds: progress.rounds,
      active: progress.lastActiveAt,
      flags: JSON.stringify(progress.flags),
      tone: progress.tone,
    },
  );
}

interface SnapshotRow extends LiveProgressRow {
  participant_id: string | null;
  display_name: string;
  finished_at: string | null;
  live_projection_legacy: number;
}

export async function activityLiveSnapshot(db: Db, activityId: string): Promise<ActivityLive | null> {
  const rows = await all<SnapshotRow>(
    db,
    `SELECT p.id AS participant_id, p.display_name, a.finished_at, a.live_projection_legacy,
            s.rounds, s.last_active_at, s.flags, s.tone
     FROM activities a
     LEFT JOIN activity_participants p ON p.activity_id = a.id AND p.kind != 'teacher'
     LEFT JOIN activity_live_progress s ON s.activity_id = p.activity_id AND s.participant_id = p.id
     WHERE a.id = $aid ORDER BY p.id`,
    { aid: activityId },
  );
  if (!rows.length) return null;
  const now = Date.now();
  const first = rows[0];
  const snapshot: ActivityLive = {
    activityId,
    finishedAt: first?.finished_at ?? null,
    asOf: new Date(now).toISOString(),
    students: [],
  };
  for (const row of rows) {
    if (row.participant_id === null) continue;
    const normalized = normalizeLiveRow(row, { legacy: row.live_projection_legacy === 1, now });
    snapshot.students.push({
      id: row.participant_id,
      name: row.display_name,
      status: normalized.status,
      rounds: normalized.rounds,
      lastActiveAt: normalized.lastActiveAt,
      flags: normalized.flags,
      tone: normalized.tone,
    });
  }
  return snapshot;
}
