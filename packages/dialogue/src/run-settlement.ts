import type { PiOperationResult } from "agents/harness/pi";

export type RunSettlement = "completed" | "aborted" | "never_submitted" | "failed";

export function settlementOf(result: PiOperationResult | undefined): RunSettlement {
  if (result === undefined) return "failed";
  // An answered prompt always carries `text`; "" means the final reply had no text (an empty text block or
  // thinking only), which the student cannot see, so it fails like any other run (#634). A write has no `text`.
  if (result.status === "done") return result.text?.trim() === "" ? "failed" : "completed";
  if (result.reason === "aborted") return "aborted";
  if (result.reason === "not_found") return "never_submitted";
  return "failed";
}
