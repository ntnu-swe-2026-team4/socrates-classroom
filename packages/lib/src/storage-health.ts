import type { StorageHealth, StorageHealthState } from "@socrates/contract";
import { run } from "./d1";

export const D1_LIMIT_BYTES = 10_000_000_000;
export const STORAGE_WARNING_RATIO = 0.6;
export const STORAGE_CRITICAL_RATIO = 0.8;

export function storageStateOf(bytes: number, limitBytes: number): StorageHealthState {
  const ratio = bytes / limitBytes;
  if (ratio >= STORAGE_CRITICAL_RATIO) return "critical";
  if (ratio >= STORAGE_WARNING_RATIO) return "warning";
  return "ok";
}

const unreadableStorage = (): StorageHealth => ({
  bytes: 0,
  limitBytes: D1_LIMIT_BYTES,
  state: "unknown",
});

export async function storageHealthOf(db: D1Database): Promise<StorageHealth> {
  try {
    const { meta } = await run(db, "SELECT 1 AS probe");
    const size = meta.size_after;
    if (typeof size !== "number" || !Number.isFinite(size)) return unreadableStorage();
    const bytes = Math.floor(size);
    if (!Number.isSafeInteger(bytes) || bytes <= 0) return unreadableStorage();
    return { bytes, limitBytes: D1_LIMIT_BYTES, state: storageStateOf(bytes, D1_LIMIT_BYTES) };
  } catch {
    return unreadableStorage();
  }
}
