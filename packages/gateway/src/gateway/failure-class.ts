import { LLM_FAILURE_CLASSES, type LlmFailureClass } from "@socrates/contract";

export const FAILURE_CLASSES = LLM_FAILURE_CLASSES;
export type FailureClass = LlmFailureClass;

export interface FailureSignal {
  readonly status: number | null;
  readonly errorMessage?: string;
}

export interface FailureClassification {
  readonly failureClass: FailureClass;
  readonly retryAfterMs: number | null;
}

const CREDIT_SHAPES = [/\binsufficient\s+(?:credits?|balance)\b/i, /\bcredit balance\b/i];
const QUOTA_SHAPES = [/\bquota\b/i, /\bbilling\b/i];

const RETRY_AFTER_SHAPES = [
  /server requested\s+(\d+(?:\.\d+)?)\s*(ms|s|sec|secs|m|min|mins|seconds?|minutes?|hours?)\b/i,
  /retry[- ]after\D{0,4}(\d+(?:\.\d+)?)\s*(ms|s|sec|secs|m|min|mins|seconds?|minutes?|hours?)\b/i,
  /try again in\s+(\d+(?:\.\d+)?)\s*(ms|s|sec|secs|m|min|mins|seconds?|minutes?|hours?)\b/i,
  /retry[- ]after:?\s*(\d+(?:\.\d+)?)\s*$/i,
];

function retryAfterMsOf(message: string): number | null {
  for (const shape of RETRY_AFTER_SHAPES) {
    const match = shape.exec(message);
    if (!match) continue;
    const value = Number.parseFloat(match[1] ?? "");
    if (!Number.isFinite(value)) continue;
    switch (match[2]) {
      case "ms":
        return value;
      case "h":
      case "hour":
      case "hours":
        return value * 3_600_000;
      case "m":
      case "min":
      case "mins":
      case "minute":
      case "minutes":
        return value * 60_000;
      default:
        return value * 1000;
    }
  }
  return null;
}

export function classifyFailure({ status, errorMessage = "" }: FailureSignal): FailureClassification {
  switch (status) {
    case 402:
      return { failureClass: "credit", retryAfterMs: null };
    case 429:
      if (CREDIT_SHAPES.some((shape) => shape.test(errorMessage)))
        return { failureClass: "credit", retryAfterMs: null };
      if (QUOTA_SHAPES.some((shape) => shape.test(errorMessage))) return { failureClass: "quota", retryAfterMs: null };
      return { failureClass: "rate_limit", retryAfterMs: retryAfterMsOf(errorMessage) };
    case 503:
      return { failureClass: "general", retryAfterMs: retryAfterMsOf(errorMessage) };
    default:
      return { failureClass: "general", retryAfterMs: null };
  }
}
