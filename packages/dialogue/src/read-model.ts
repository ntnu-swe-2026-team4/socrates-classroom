import type { EntryRecord } from "@earendil-works/pi-durable";
import {
  CHAT_PROJECTOR_VERSION,
  CHAT_TURN_EVENT_VERSION,
  conclusionEventOf,
  EMOTIONS,
  SOCRATES_MODE_KIND,
  SOCRATIC_MODES,
  VIOLATION_TYPES,
  type ChatTurnEvent,
  type Emotion,
  type SocraticMode,
  type ViolationType,
} from "@socrates/contract";
import { batch, type Db, one } from "@socrates/lib";
import { entryTextOf, entryTimestampOf } from "./dialogue-core";

function dataField(data: unknown, key: string): unknown {
  return typeof data === "object" && data !== null && !Array.isArray(data) ? Reflect.get(data, key) : undefined;
}

function emotionOf(value: unknown): Emotion | null {
  return typeof value === "string" ? (EMOTIONS.find((candidate) => candidate === value) ?? null) : null;
}

function violationTypeOf(value: unknown): ViolationType {
  return typeof value === "string" ? (VIOLATION_TYPES.find((candidate) => candidate === value) ?? "other") : "other";
}

function socraticModeOf(value: unknown): SocraticMode | null {
  return typeof value === "string" ? (SOCRATIC_MODES.find((candidate) => candidate === value) ?? null) : null;
}

function excerptOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function confidenceOf(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
}

function concludedAtOf(entryRecord: EntryRecord): number | null {
  const at = dataField(entryRecord.data, "at");
  return typeof at === "number" && Number.isFinite(at) && at > 0 ? at : null;
}

export function turnEventsOf(
  entries: readonly EntryRecord[],
  options: { now: number; firstTurn: number; lastUserAt: number },
): ChatTurnEvent[] {
  const events: ChatTurnEvent[] = [];
  let turn = options.firstTurn;
  let lastUserAt = options.lastUserAt;
  for (const entryRecord of entries) {
    const entryId = entryRecord.id;
    if (entryRecord.kind === "pi.user") {
      turn += 1;
      const occurredAt = entryTimestampOf(entryRecord) ?? options.now;
      lastUserAt = occurredAt;
      events.push({
        version: CHAT_TURN_EVENT_VERSION,
        kind: "message",
        entryId,
        turn,
        role: "user",
        text: entryTextOf(entryRecord),
        occurredAt,
      });
    } else if (entryRecord.kind === "pi.assistant") {
      events.push({
        version: CHAT_TURN_EVENT_VERSION,
        kind: "message",
        entryId,
        turn,
        role: "assistant",
        text: entryTextOf(entryRecord),
        occurredAt: entryTimestampOf(entryRecord) ?? lastUserAt,
      });
    } else if (entryRecord.kind === "app.emotion") {
      const emotion = emotionOf(dataField(entryRecord.data, "emotion"));
      if (emotion === null) continue;
      events.push({
        version: CHAT_TURN_EVENT_VERSION,
        kind: "emotion",
        entryId,
        turn,
        emotion,
        confidence: confidenceOf(dataField(entryRecord.data, "confidence")),
        occurredAt: lastUserAt,
      });
    } else if (conclusionEventOf(entryRecord)?.kind === "proposed") {
      events.push({
        version: CHAT_TURN_EVENT_VERSION,
        kind: "conclusion_proposed",
        entryId,
        turn,
        occurredAt: entryTimestampOf(entryRecord) ?? lastUserAt,
      });
    } else if (conclusionEventOf(entryRecord)?.kind === "concluded") {
      events.push({
        version: CHAT_TURN_EVENT_VERSION,
        kind: "concluded",
        entryId,
        turn,
        occurredAt: concludedAtOf(entryRecord) ?? entryTimestampOf(entryRecord) ?? options.now,
      });
    } else if (entryRecord.kind === SOCRATES_MODE_KIND) {
      const mode = socraticModeOf(dataField(entryRecord.data, "mode"));
      if (mode === null) continue;
      events.push({
        version: CHAT_TURN_EVENT_VERSION,
        kind: "mode",
        entryId,
        turn,
        mode,
        occurredAt: lastUserAt,
      });
    } else if (entryRecord.kind === "app.violation") {
      events.push({
        version: CHAT_TURN_EVENT_VERSION,
        kind: "violation",
        entryId,
        turn,
        violationType: violationTypeOf(dataField(entryRecord.data, "type")),
        excerpt: excerptOf(dataField(entryRecord.data, "excerpt")),
        occurredAt: lastUserAt,
      });
    }
  }
  return events;
}

export interface Projection {
  readonly activityId: string;
  readonly participantId: string;
  readonly events: readonly ChatTurnEvent[];
  readonly lastEntryId: number;
  readonly projectorVersion: number;
  readonly at: number;
}

const EVENT_INSERT = `INSERT INTO chat_turn_events
  (activity_id, participant_id, entry_id, event_version, kind, turn, role, text, emotion, confidence, violation_type, excerpt, mode, occurred_at)
  VALUES ($aid, $pid, $eid, $version, $kind, $turn, $role, $text, $emotion, $confidence, $vtype, $excerpt, $mode, $at)
  ON CONFLICT (activity_id, participant_id, entry_id) DO NOTHING`;

const CHECKPOINT_UPSERT = `INSERT INTO chat_projection_checkpoints (activity_id, participant_id, last_entry_id, projector_version, updated_at)
  VALUES ($aid, $pid, $last, $version, $at)
  ON CONFLICT (activity_id, participant_id) DO UPDATE SET
    last_entry_id = MAX(chat_projection_checkpoints.last_entry_id, excluded.last_entry_id),
    projector_version = MAX(chat_projection_checkpoints.projector_version, excluded.projector_version),
    updated_at = excluded.updated_at
  WHERE chat_projection_checkpoints.last_entry_id < excluded.last_entry_id
     OR chat_projection_checkpoints.projector_version < excluded.projector_version`;

function eventRowOf(projection: Projection, event: ChatTurnEvent): Record<string, unknown> {
  const base = {
    aid: projection.activityId,
    pid: projection.participantId,
    eid: event.entryId,
    version: event.version,
    kind: event.kind,
    turn: event.turn,
    at: event.occurredAt,
    role: null,
    text: null,
    emotion: null,
    confidence: null,
    vtype: null,
    excerpt: null,
    mode: null,
  };
  switch (event.kind) {
    case "message":
      return { ...base, role: event.role, text: event.text };
    case "emotion":
      return { ...base, emotion: event.emotion, confidence: event.confidence };
    case "violation":
      return { ...base, vtype: event.violationType, excerpt: event.excerpt };
    case "mode":
      return { ...base, mode: event.mode };
    case "conclusion_proposed":
    case "concluded":
      return base;
    default: {
      const _exhaustive: never = event;
      return _exhaustive;
    }
  }
}

export async function projectTurnEvents(db: Db, projection: Projection): Promise<void> {
  const statements = projection.events.map((event) => ({
    sql: EVENT_INSERT,
    params: eventRowOf(projection, event),
  }));
  statements.push({
    sql: CHECKPOINT_UPSERT,
    params: {
      aid: projection.activityId,
      pid: projection.participantId,
      last: projection.lastEntryId,
      version: projection.projectorVersion,
      at: projection.at,
    },
  });
  await batch(db, statements);
}

export interface ProjectionCheckpoint {
  readonly lastEntryId: number;
  readonly projectorVersion: number;
}

export async function checkpointOf(
  db: Db,
  activityId: string,
  participantId: string,
): Promise<ProjectionCheckpoint | null> {
  const row = await one<{ last_entry_id: number; projector_version: number }>(
    db,
    `SELECT last_entry_id, projector_version FROM chat_projection_checkpoints
     WHERE activity_id = $aid AND participant_id = $pid`,
    { aid: activityId, pid: participantId },
  );
  return row ? { lastEntryId: row.last_entry_id, projectorVersion: row.projector_version } : null;
}

export function scanStartOf(checkpoint: ProjectionCheckpoint | null): number {
  if (checkpoint === null || checkpoint.projectorVersion < CHAT_PROJECTOR_VERSION) return 0;
  return checkpoint.lastEntryId;
}

export async function projectionHeadOf(
  db: Db,
  activityId: string,
  participantId: string,
  checkpoint: number,
): Promise<{ turns: number; lastUserAt: number | null }> {
  const row = await one<{ turns: number; last_user_at: number | null }>(
    db,
    `SELECT
       (SELECT COUNT(*) FROM chat_turn_events
        WHERE activity_id = $aid AND participant_id = $pid AND kind = 'message' AND role = 'user'
          AND entry_id <= $cp) AS turns,
       (SELECT occurred_at FROM chat_turn_events
        WHERE activity_id = $aid AND participant_id = $pid AND kind = 'message' AND role = 'user'
          AND entry_id <= $cp ORDER BY entry_id DESC LIMIT 1) AS last_user_at`,
    { aid: activityId, pid: participantId, cp: checkpoint },
  );
  return { turns: row?.turns ?? 0, lastUserAt: row?.last_user_at ?? null };
}
