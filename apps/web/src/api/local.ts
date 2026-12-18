import { TERM_HISTORY_LIMIT, type TermQuery, TermQuerySchema } from "@socrates/contract";
import { forgetFlagAcknowledgements } from "@/lib/liveRoster";
import { pushPreference } from "@/lib/preferences";

const TERM_KEY = "socrates_terms";
const ACTIVITY_KEY = "socrates_activity";
const NOTICE_SEEN_KEY = "socrates_notice_seen";

export type { TermQuery };

export function storedTermHistory(): TermQuery[] | undefined {
  try {
    const raw = localStorage.getItem(TERM_KEY);
    if (raw === null) return undefined;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      const query = TermQuerySchema.safeParse(entry);
      return query.success ? [query.data] : [];
    });
  } catch {
    return undefined;
  }
}

export function readTermHistory(): TermQuery[] {
  return storedTermHistory() ?? [];
}

export function writeTermHistory(history: TermQuery[] | null): void {
  try {
    if (history === null) localStorage.removeItem(TERM_KEY);
    else localStorage.setItem(TERM_KEY, JSON.stringify(history));
  } catch {}
}

export function recordTerm(term: string): TermQuery[] {
  const history = [
    { term, at: new Date().toISOString() },
    ...readTermHistory().filter((query) => query.term !== term),
  ].slice(0, TERM_HISTORY_LIMIT);
  writeTermHistory(history);
  pushPreference({ termHistory: history });
  return history;
}

export function readActivityId(): string | null {
  try {
    return localStorage.getItem(ACTIVITY_KEY);
  } catch {
    return null;
  }
}

export function persistActivityId(id: string): void {
  try {
    localStorage.setItem(ACTIVITY_KEY, id);
  } catch {}
}

export function clearLocalUserState(): void {
  try {
    localStorage.removeItem(TERM_KEY);
    localStorage.removeItem(ACTIVITY_KEY);
  } catch {}
  forgetFlagAcknowledgements();
}

export function readNoticeSeenAt(): string | null {
  try {
    return localStorage.getItem(NOTICE_SEEN_KEY);
  } catch {
    return null;
  }
}

export function writeNoticeSeenAt(at: string): void {
  try {
    localStorage.setItem(NOTICE_SEEN_KEY, at);
  } catch {}
}
