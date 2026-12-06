import type { PiOperationResult } from "agents/harness/pi";
import type { WsSettledOutcome } from "@socrates/contract";

export type RunSettlement = "completed" | "aborted" | "never_submitted" | "failed";

export function settlementOf(result: PiOperationResult | undefined): RunSettlement {
  if (result === undefined) return "failed";
  if (result.status === "done") return result.text?.trim() === "" ? "failed" : "completed";
  if (result.reason === "aborted") return "aborted";
  if (result.reason === "not_found") return "never_submitted";
  return "failed";
}

export function settledOutcomeOf(result: PiOperationResult | undefined, deadlineHit: boolean): WsSettledOutcome {
  if (result === undefined) return { status: "unanswered", reason: deadlineHit ? "deadline" : "unknown" };
  if (result.status === "done") {
    if (result.text?.trim() === "") return { status: "unanswered", reason: "empty_reply" };
    return { status: "done", text: result.text ?? "" };
  }
  if (result.reason === "aborted") return { status: "aborted" };
  return { status: "unanswered", reason: result.reason ?? "unknown" };
}
