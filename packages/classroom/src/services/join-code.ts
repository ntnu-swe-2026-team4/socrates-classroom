import { fail, one } from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";

export const JOIN_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const JOIN_CODE_LENGTH = 6;

const REJECT_FLOOR = 256 - (256 % JOIN_CODE_ALPHABET.length);

export function joinCodeFromBytes(nextByte: () => number): string {
  let code = "";
  while (code.length < JOIN_CODE_LENGTH) {
    const byte = nextByte();
    if (!Number.isInteger(byte) || byte < 0 || byte >= REJECT_FLOOR) continue;
    code += JOIN_CODE_ALPHABET[byte % JOIN_CODE_ALPHABET.length];
  }
  return code;
}

export function newJoinCode(): string {
  return joinCodeFromBytes(() => crypto.getRandomValues(new Uint8Array(1))[0] ?? 0);
}

async function joinCodeTaken(db: Db, code: string, exceptClassroomId?: string): Promise<boolean> {
  const activity = await one<{ hit: number }>(db, "SELECT 1 AS hit FROM activities WHERE join_code = $code", { code });
  if (activity) return true;
  if (exceptClassroomId === undefined) {
    const classroom = await one<{ hit: number }>(db, "SELECT 1 AS hit FROM classrooms WHERE join_code = $code", {
      code,
    });
    return classroom !== null;
  }
  const other = await one<{ hit: number }>(
    db,
    "SELECT 1 AS hit FROM classrooms WHERE join_code = $code AND id IS NOT $id",
    { code, id: exceptClassroomId },
  );
  return other !== null;
}

const FRESH_JOIN_CODE_ATTEMPTS = 20;

export async function freshJoinCodeFrom(
  generate: () => string,
  isTaken: (code: string) => Promise<boolean>,
  avoidCode?: string,
): Promise<string> {
  for (let attempt = 0; attempt < FRESH_JOIN_CODE_ATTEMPTS; attempt += 1) {
    const code = generate();
    if (code === avoidCode) continue;
    if (!(await isTaken(code))) return code;
  }
  fail(500, "internal_error");
}

export async function freshJoinCode(db: Db, avoid?: { classroomId?: string; code?: string }): Promise<string> {
  return await freshJoinCodeFrom(newJoinCode, (code) => joinCodeTaken(db, code, avoid?.classroomId), avoid?.code);
}

export interface ActivityJoinCodeRow {
  id: string;
  classroom_id: string;
  topic_id: string;
  join_code: string;
  finished_at: string | null;
}

export async function activityByJoinCode(db: Db, code: string): Promise<ActivityJoinCodeRow | null> {
  return await one<ActivityJoinCodeRow>(
    db,
    "SELECT id, classroom_id, topic_id, join_code, finished_at FROM activities WHERE join_code = $code AND mode = 'live'",
    { code },
  );
}
