import type { LlmLedgerCooldown, LlmLedgerShard } from "../endpoint/contract";

export type ShardHealthSource = Pick<LlmLedgerShard, "health">;

export function withDeadline<T>(rpc: () => Promise<T>, deadlineMs: number, failOpen: () => T): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (produce: () => T): void => {
      if (done) return;
      done = true;
      if (timer !== undefined) clearTimeout(timer);
      try {
        resolve(produce());
      } catch (error) {
        reject(error);
      }
    };
    timer = setTimeout(() => finish(failOpen), deadlineMs);
    Promise.resolve()
      .then(rpc)
      .then(
        (value) => {
          if (done) return;
          done = true;
          if (timer !== undefined) clearTimeout(timer);
          resolve(value);
        },
        () => finish(failOpen),
      );
  });
}

export function readShardHealth(
  stub: ShardHealthSource,
  teacherId: string | null,
  deadlineMs: number,
): Promise<LlmLedgerCooldown[]> {
  return withDeadline(
    () => stub.health(teacherId),
    deadlineMs,
    () => [],
  );
}
