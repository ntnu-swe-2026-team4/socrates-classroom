import type { ModerationRecord } from "@socrates/contract";
import { useT } from "@/i18n";

export type ModerationAccount = { id: string; name: string | null };

export function useModerationLabels(accounts: readonly ModerationAccount[], records: readonly ModerationRecord[] = []) {
  const t = useT();
  const former = t("moderation_former_account");
  const names = new Map<string, string | null>();
  for (const record of records) {
    names.set(record.userId, record.userName);
    names.set(record.createdBy, record.createdByName);
    if (record.revokedBy) names.set(record.revokedBy, record.revokedByName);
  }
  const targets = new Set<string>();
  for (const { id, name } of accounts) {
    targets.add(id);
    names.set(id, name);
  }
  const groups = new Map<string, string[]>();
  for (const [id, name] of names) {
    const label = name?.trim() || former;
    const ids = groups.get(label) ?? [];
    ids.push(id);
    groups.set(label, ids);
  }
  const labels = new Map<string, string>();
  const targetsFirst = (a: string, b: string) =>
    Number(targets.has(b)) - Number(targets.has(a)) || a.localeCompare(b, "en");
  for (const [label, ids] of groups) {
    let number = 1;
    for (const id of ids.sort(targetsFirst)) {
      let display = label;
      if (ids.length > 1) {
        do {
          display = `${label} (${number})`;
          number += 1;
        } while (groups.has(display));
      }
      labels.set(id, display);
    }
  }
  return (id: string) => labels.get(id) ?? former;
}
