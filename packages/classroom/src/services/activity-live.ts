import {
  type ActivityLive,
  LiveFlagSchema,
  type LiveFlag,
  LiveToneSchema,
  type LiveTone,
  type StudentLive,
} from "@socrates/contract";
import { all, type Db } from "@socrates/lib";

const LIVE_ACTIVE_WINDOW_MS = 120_000;

// #635: the live board shows each student's latest tone, mapped from the avatar's emotion.
const toneOfEmotion = new Map<string, LiveTone>([
  ["happy", "engaged"],
  ["neutral", "neutral"],
  ["confused", "confused"],
  ["angry", "dismissive"],
]);

function toneOf(emotion: string | null): LiveTone | undefined {
  return emotion === null ? undefined : toneOfEmotion.get(emotion);
}

export type StudentLiveStatus = StudentLive["status"];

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

export interface LiveAggregate {
  rounds: number;
  lastActiveAt: number | null;
  flags: LiveFlag[];
  tone: LiveTone | null;
}

interface EventRow {
  participant_id: string | null;
  entry_id: number;
  kind: string;
  role: string | null;
  emotion: string | null;
  violation_type: string | null;
  occurred_at: number;
}

/**
 * Derives the live-panel aggregate from projected events: rounds count the
 * student's own messages, flags keep the latest violation per type (on_topic
 * excluded, matching LiveFlag), tone follows the latest emotion (the #635
 * mapping). Order-independent: "latest" is decided by entry id and time, not
 * by row sequence, so the caller's ordering cannot change the result.
 */
export function liveAggregateOf(events: readonly EventRow[]): LiveAggregate {
  let rounds = 0;
  let lastActiveAt: number | null = null;
  let latestEmotion: { entryId: number; emotion: string } | null = null;
  const flags = new Map<string, LiveFlag>();
  for (const event of events) {
    if (event.kind === "message" && event.role === "user") {
      rounds++;
      lastActiveAt = lastActiveAt === null || event.occurred_at >= lastActiveAt ? event.occurred_at : lastActiveAt;
    } else if (event.kind === "violation") {
      const parsed = LiveFlagSchema.safeParse({ id: String(event.entry_id), type: event.violation_type });
      if (!parsed.success) continue;
      const existing = flags.get(parsed.data.type);
      if (existing === undefined || event.entry_id > Number(existing.id)) flags.set(parsed.data.type, parsed.data);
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
    flags: [...flags.values()],
    tone: mappedTone === undefined ? null : LiveToneSchema.parse(mappedTone),
  };
}

interface SnapshotRow extends EventRow {
  checkpoint: number | null;
  display_name: string;
  finished_at: string | null;
  live_projection_legacy: number;
}

export async function activityLiveSnapshot(db: Db, activityId: string): Promise<ActivityLive | null> {
  const rows = await all<SnapshotRow>(
    db,
    `SELECT p.id AS participant_id, p.display_name, a.finished_at, a.live_projection_legacy,
            c.last_entry_id AS checkpoint,
            e.entry_id, e.kind, e.role, e.emotion, e.violation_type, e.occurred_at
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
  const snapshot: ActivityLive = {
    activityId,
    finishedAt: first?.finished_at ?? null,
    asOf: new Date(now).toISOString(),
    students: [],
  };
  const grouped = new Map<string, { name: string; checkpoint: number | null; legacy: number; events: EventRow[] }>();
  for (const row of rows) {
    if (row.participant_id === null) continue;
    const existing = grouped.get(row.participant_id);
    if (existing) {
      existing.events.push(row);
      continue;
    }
    grouped.set(row.participant_id, {
      name: row.display_name,
      checkpoint: row.checkpoint,
      legacy: row.live_projection_legacy,
      events: [row],
    });
  }
  for (const [participantId, entry] of grouped) {
    // No checkpoint yet: conversations that predate the read model (legacy flag)
    // are genuinely unknown until their DO log is drained back in; newer activities
    // default to an empty conversation, which the admission-driven drain keeps true.
    if (entry.checkpoint === null && entry.legacy === 1) {
      snapshot.students.push({
        id: participantId,
        name: entry.name,
        status: "unknown",
        rounds: null,
        lastActiveAt: null,
        flags: null,
        tone: null,
      });
      continue;
    }
    const derived = liveAggregateOf(entry.events);
    snapshot.students.push({
      id: participantId,
      name: entry.name,
      status: studentLiveStatusOf(derived.rounds, derived.lastActiveAt, now),
      rounds: derived.rounds,
      lastActiveAt: derived.lastActiveAt === null ? null : new Date(derived.lastActiveAt).toISOString(),
      flags: derived.flags,
      tone: derived.tone,
    });
  }
  return snapshot;
}
