import type { PiOperationResult } from "agents/harness/pi";

export type RunSettlement = "completed" | "aborted" | "never_submitted" | "failed";

export function settlementOf(result: PiOperationResult | undefined): RunSettlement {
  if (result === undefined) return "failed";
  if (result.status === "done") return "completed";
  if (result.reason === "aborted") return "aborted";
  if (result.reason === "not_found") return "never_submitted";
  return "failed";
}
