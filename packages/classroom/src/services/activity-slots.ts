import { type Db, run } from "@socrates/lib";

export function slotNames(label: string, taken: number, used: ReadonlySet<string>, count: number): string[] {
  const names: string[] = [];
  const seen = new Set(used);
  let next = taken + 1;
  while (names.length < count) {
    const name = `${label} ${next}`;
    next++;
    if (seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}

export interface SlotInsert {
  activityId: string;
  userId: string;
  ids: readonly string[];
  names: readonly string[];
  taken: number;
  at: string;
}

export function slotInsertStatement(input: SlotInsert): { sql: string; params: Record<string, unknown> } {
  if (input.ids.length !== input.names.length || input.ids.length === 0) {
    throw new Error("activity-slots: ids and names must be non-empty and the same length");
  }
  const params: Record<string, unknown> = {
    aid: input.activityId,
    uid: input.userId,
    at: input.at,
    taken: input.taken,
  };
  const rows = input.ids.map((id, index) => {
    params[`pid${index}`] = id;
    params[`name${index}`] = input.names[index];
    return `($pid${index}, $name${index})`;
  });
  const sql = `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
    SELECT $aid, slot.column1, $uid, 'teacher', slot.column2, $at, $at
    FROM (VALUES ${rows.join(", ")}) AS slot
    WHERE (SELECT COUNT(*) FROM activity_participants WHERE activity_id = $aid AND kind = 'teacher') = $taken`;
  return { sql, params };
}

export async function insertSlots(db: Db, input: SlotInsert): Promise<boolean> {
  const { sql, params } = slotInsertStatement(input);
  const result = await run(db, sql, params);
  return result.meta.changes === input.ids.length;
}
