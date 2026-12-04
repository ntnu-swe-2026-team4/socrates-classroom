/**
 * Failure classification for the gateway cooldown (#473).
 *
 * Data-source inventory (pi-ai 1.5.0, verified against dist): keyed legs span pi-ai's provider
 * APIs per model catalog (`openai-completions`, `openai-responses`, `anthropic-messages`,
 * `google-generative-ai`, `mistral-conversations`, …). Each failure path composes
 * `errorMessage` free text — `formatProviderError(normalizeProviderError(error))` gives
 * `"<status>: <body>"` (error-body.js:118) or its prefixed variant
 * `"${provider} API error (NNN): …"` (openai-responses.js:176 passes a prefix;
 * error-body.js:114-117), `"Mistral API error (NNN): …"` (formatMistralError,
 * mistral-conversations.js:54), or the raw SDK message (anthropic-messages.js:704) — plus
 * OpenRouter's `\nmetadata.raw` line. STATUS_SHAPES below cover that composition family;
 * anything else is unparseable. Headers never survive on the failure path: `onResponse` fires only
 * after a successful request, and `onProviderStreamEvent` fires per chunk once the response
 * has begun but carries stream chunks, not headers, so Retry-After is parseable only when
 * the upstream body itself said so. Classification therefore matches strict documented
 * shapes; an unparseable failure is honestly `"general"`.
 */
export const FAILURE_CLASSES = ["rate_limit", "quota", "credit", "general"] as const;
export type FailureClass = (typeof FAILURE_CLASSES)[number];

/** The signal pi surfaces on an upstream failure; `rawStopReason` is a completion-stop code, not an HTTP failure signal. */
export interface FailureSignal {
  readonly errorMessage?: string;
}

export interface FailureClassification {
  readonly failureClass: FailureClass;
  /** Retry-After parsed from the error text (ms), or null when the body did not say so. */
  readonly retryAfterMs: number | null;
}

/** formatProviderError's compositions plus the raw SDK status wording. */
const STATUS_SHAPES = [/\((\d{3})\):\s/, /(?:^|\s)(\d{3}):\s/, /(?:^|\s)(\d{3}) status code(?: \(no body\))?/];

const CREDIT_SHAPES = [/\binsufficient\s+(?:credits?|balance)\b/i, /\bcredit balance\b/i];
const QUOTA_SHAPES = [/\bquota\b/i, /\bbilling\b/i];
const RATE_LIMIT_SHAPES = [/\brate[- ]?limit\b/i, /\btoo many requests\b/i];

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

/**
 * Classify one upstream failure from the composed pi error text. Body wording beats a bare
 * status: quota/credit exhaustion can arrive under 429 (OpenAI's insufficient_quota), and a
 * money condition outlives any per-request ladder.
 */
export function classifyFailure(signal: FailureSignal): FailureClassification {
  const message = signal.errorMessage ?? "";
  let status: number | null = null;
  for (const shape of STATUS_SHAPES) {
    const match = shape.exec(message);
    if (!match) continue;
    status = Number.parseInt(match[1] ?? "", 10);
    break;
  }
  if (status === 402 || CREDIT_SHAPES.some((shape) => shape.test(message))) {
    return { failureClass: "credit", retryAfterMs: null };
  }
  if (QUOTA_SHAPES.some((shape) => shape.test(message))) {
    return { failureClass: "quota", retryAfterMs: null };
  }
  const retryAfterMs = retryAfterMsOf(message);
  if (status === 429 || RATE_LIMIT_SHAPES.some((shape) => shape.test(message))) {
    return { failureClass: "rate_limit", retryAfterMs };
  }
  return { failureClass: "general", retryAfterMs };
}
