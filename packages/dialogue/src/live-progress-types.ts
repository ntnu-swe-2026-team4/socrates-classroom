import type { EntryRecord } from "@earendil-works/pi-durable";
import type { LiveProgress } from "@socrates/contract";

export type { LiveProgress };

export interface LiveProgressSink {
  append(progress: LiveProgress, entries: readonly EntryRecord[]): LiveProgress;
  save(db: D1Database, activityId: string, participantId: string, progress: LiveProgress): Promise<void>;
}
