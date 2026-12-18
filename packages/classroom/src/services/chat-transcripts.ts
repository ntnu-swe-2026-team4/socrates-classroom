import {
  CHAT_PROJECTOR_VERSION,
  VIOLATION_TYPES,
  stripDiagramBlocksForSpeech,
  type ViolationType,
} from "@socrates/contract";
import { all, type Db } from "@socrates/lib";

export interface StoredMessage {
  role: "user" | "assistant";
  turn: number;
  text: string;
}

export interface StoredViolation {
  turn: number;
  type: ViolationType;
  excerpt: string;
}

export interface StoredTranscript {
  messages: StoredMessage[];
  violations: StoredViolation[];
}

interface EventRow {
  participant_id: string;
  kind: string;
  turn: number;
  role: string | null;
  text: string | null;
  violation_type: string | null;
  excerpt: string | null;
}

export function transcriptOfEventRows(rows: readonly EventRow[]): StoredTranscript {
  const messages: StoredMessage[] = [];
  const violations: StoredViolation[] = [];
  for (const row of rows) {
    if (row.kind === "message" && (row.role === "user" || row.role === "assistant")) {
      const text = row.role === "assistant" ? stripDiagramBlocksForSpeech(row.text ?? "") : (row.text ?? "");
      messages.push({ role: row.role, turn: row.turn, text });
    } else if (row.kind === "violation") {
      violations.push({
        turn: row.turn,
        type: violationTypeOf(row.violation_type),
        excerpt: row.excerpt ?? "",
      });
    }
  }
  return { messages, violations };
}

function violationTypeOf(value: string | null): ViolationType {
  return VIOLATION_TYPES.find((candidate) => candidate === value) ?? "other";
}

const PARTICIPANT_CHUNK = 50;

export async function storedTranscriptsOf(
  db: Db,
  activityId: string,
  participantIds: readonly string[],
): Promise<Map<string, StoredTranscript>> {
  const transcripts = new Map<string, StoredTranscript>();
  if (participantIds.length === 0) return transcripts;
  for (let offset = 0; offset < participantIds.length; offset += PARTICIPANT_CHUNK) {
    const chunk = participantIds.slice(offset, offset + PARTICIPANT_CHUNK);
    const rows = await all<EventRow>(
      db,
      `SELECT participant_id, kind, turn, role, text, violation_type, excerpt
       FROM chat_turn_events
       WHERE activity_id = $aid AND participant_id IN (${placeholderList(chunk)})
       ORDER BY participant_id, entry_id`,
      paramsOf(activityId, chunk),
    );
    const grouped = new Map<string, EventRow[]>();
    for (const row of rows) {
      const bucket = grouped.get(row.participant_id);
      if (bucket) bucket.push(row);
      else grouped.set(row.participant_id, [row]);
    }
    for (const [participantId, rowsOfParticipant] of grouped) {
      transcripts.set(participantId, transcriptOfEventRows(rowsOfParticipant));
    }
  }
  return transcripts;
}

export async function concludedAtOf(db: Db, activityId: string, participantId: string): Promise<number | null> {
  const rows = await all<{ occurred_at: number }>(
    db,
    `SELECT occurred_at FROM chat_turn_events
     WHERE activity_id = $aid AND participant_id = $pid AND kind = 'concluded'
     ORDER BY entry_id LIMIT 1`,
    { aid: activityId, pid: participantId },
  );
  return rows[0]?.occurred_at ?? null;
}

export async function unprojectedOf(db: Db, activityId: string, participantIds: readonly string[]): Promise<string[]> {
  const missing: string[] = [];
  for (let offset = 0; offset < participantIds.length; offset += PARTICIPANT_CHUNK) {
    const chunk = participantIds.slice(offset, offset + PARTICIPANT_CHUNK);
    if (chunk.length === 0) continue;
    const rows = await all<{ participant_id: string }>(
      db,
      `SELECT p.id AS participant_id
       FROM activity_participants p
       LEFT JOIN chat_projection_checkpoints c ON c.activity_id = p.activity_id AND c.participant_id = p.id
       WHERE p.activity_id = $aid AND (c.participant_id IS NULL OR c.projector_version < $version)
         AND p.id IN (${placeholderList(chunk)})`,
      { ...paramsOf(activityId, chunk), version: CHAT_PROJECTOR_VERSION },
    );
    missing.push(...rows.map((row) => row.participant_id));
  }
  return missing;
}

function paramsOf(activityId: string, participantIds: readonly string[] = []): Record<string, unknown> {
  const params: Record<string, unknown> = { aid: activityId };
  participantIds.forEach((id, index) => {
    params[`p${index}`] = id;
  });
  return params;
}

function placeholderList(participantIds: readonly string[]): string {
  return participantIds.map((_id, index) => `$p${index}`).join(", ");
}
