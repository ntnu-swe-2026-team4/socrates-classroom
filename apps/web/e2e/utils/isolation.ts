import { test } from "@playwright/test";

let ordinal = 0;

export function uniqueName(prefix: string): string {
  const { workerIndex, retry } = test.info();
  ordinal += 1;
  const run = Date.now().toString(36).slice(-6);
  return `${prefix}-${run}${workerIndex}${retry}${ordinal}`.slice(0, 60);
}
