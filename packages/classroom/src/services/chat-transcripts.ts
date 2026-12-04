import { VIOLATION_TYPES, type ViolationType } from "@socrates/contract";
import { all, type Db } from "@socrates/lib";

/**
 * Read side of the chat-turn read model (#534): classroom domains read projected
 * conversation events straight from D1 instead of RPC-scanning Chat DOs. The
 * `chat_turn_events` schema is the cross-domain boundary — dialogue owns the writer,
 * classroom owns these readers.
 */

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
      messages.push({ role: row.role, turn: row.turn, text: row.text ?? "" });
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

// D1 caps bound parameters per statement (100): $aid plus one placeholder per participant.
// Callers chunk to this size so a large router batch budget cannot exceed the platform limit.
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
    for (const row of rows) {
      const bucket = transcripts.get(row.participant_id);
      const parsed = bucket ?? { messages: [], violations: [] };
      if (row.kind === "message" && (row.role === "user" || row.role === "assistant")) {
        parsed.messages.push({ role: row.role, turn: row.turn, text: row.text ?? "" });
      } else if (row.kind === "violation") {
        parsed.violations.push({
          turn: row.turn,
          type: violationTypeOf(row.violation_type),
          excerpt: row.excerpt ?? "",
        });
      }
      transcripts.set(row.participant_id, parsed);
    }
  }
  return transcripts;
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
       WHERE p.activity_id = $aid AND c.participant_id IS NULL AND p.id IN (${placeholderList(chunk)})`,
      paramsOf(activityId, chunk),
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
