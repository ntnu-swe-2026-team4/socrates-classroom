import type { EntryRecord } from "@earendil-works/pi-durable";
import type { LiveFlag } from "@socrates/contract";

export interface LiveProgress {
  lastEntryId: number;
  rounds: number;
  lastActiveAt: number | null;
  flags: LiveFlag[];
}

export interface LiveProgressSink {
  append(progress: LiveProgress, entries: readonly EntryRecord[]): LiveProgress;
  save(db: D1Database, activityId: string, participantId: string, progress: LiveProgress): Promise<void>;
}
