import { z } from "zod";
import { fail } from "./http";

const CursorSchema = z.tuple([z.iso.datetime(), z.string().min(1).max(128)]);

export function pageBounds(input: { cursor?: string; limit?: number }) {
  const limit = input.limit ?? 30;
  if (!input.cursor) return { limit, at: null, after: null };
  try {
    const [at, after] = CursorSchema.parse(JSON.parse(atob(input.cursor)));
    // Normalize to fixed-width .000Z: format-valid but no-millisecond cursors
    // ("…00Z") compare as LATER than the stored "…00.000Z" text, which would
    // re-include the boundary row. Honest cursors are already fixed-width.
    return { limit, at: new Date(Date.parse(at)).toISOString(), after };
  } catch {
    fail(422, "validation");
  }
}

export function pageOf<Row, Item>(
  rows: Row[],
  limit: number,
  cursorOf: (row: Row) => [string, string],
  itemOf: (row: Row) => Item,
) {
  const last = rows.length > limit ? rows[limit - 1] : undefined;
  return {
    items: rows.slice(0, limit).map(itemOf),
    nextCursor: last ? btoa(JSON.stringify(cursorOf(last))) : null,
  };
}

/**
 * Single pagination entry point: the loader receives the `limit + 1` bound and
 * the cursor bounds from this function, so the has-next derivation in `pageOf`
 * can only be correct — the query limit is never chosen by the caller.
 */
export async function fetchPage<Row, Item>(
  load: (limit: number, at: string | null, after: string | null) => Promise<Row[]>,
  input: { limit?: number; cursor?: string },
  cursorOf: (row: Row) => [string, string],
  itemOf: (row: Row) => Item,
) {
  const { limit, at, after } = pageBounds(input);
  const rows = await load(limit + 1, at, after);
  return pageOf(rows, limit, cursorOf, itemOf);
}
