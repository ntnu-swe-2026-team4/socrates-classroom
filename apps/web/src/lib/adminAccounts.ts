import { AdminUserBulkRowSchema, type AdminUser, type AdminUserBulkRow } from "@socrates/contract";

export const ACCOUNT_CSV_EXAMPLE = "王小明,ming@example.edu\n陳小華,hua@example.edu";

export interface ParsedAccountRows {
  rows: AdminUserBulkRow[];
  rowLines: number[];
  invalidLines: number[];
}

export function parseAccountRows(text: string): ParsedAccountRows {
  const rows: AdminUserBulkRow[] = [];
  const rowLines: number[] = [];
  const invalidLines: number[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed === "") return;
    const fields = trimmed.split(",").map((field) => field.trim());
    if (fields.length < 2 || fields.length > 3 || fields[2] === "") {
      invalidLines.push(index + 1);
      return;
    }
    const parsed = AdminUserBulkRowSchema.safeParse({
      name: fields[0],
      email: fields[1],
      ...(fields[2] === undefined ? {} : { password: fields[2] }),
    });
    if (parsed.success) {
      rows.push(parsed.data);
      rowLines.push(index + 1);
    } else {
      invalidLines.push(index + 1);
    }
  });
  return { rows, rowLines, invalidLines };
}

export function filterAdminUsers(users: readonly AdminUser[], query: string): AdminUser[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") return [...users];
  return users.filter(
    (user) => user.name.toLowerCase().includes(needle) || (user.email ?? "").toLowerCase().includes(needle),
  );
}

export function canDemoteAdmin(users: readonly AdminUser[], target: AdminUser): boolean {
  if (!target.isAdmin) return false;
  if (target.disabled) return true;
  return users.some((user) => user.id !== target.id && user.isAdmin && !user.disabled);
}
