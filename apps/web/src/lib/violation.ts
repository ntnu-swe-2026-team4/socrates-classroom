import type { LiveFlag, ViolationType } from "@socrates/contract";
import type { MessageKey } from "@/i18n";

export type ViolationSeverity = "standard" | "severe" | "care";

export const VIOLATION_LABEL_KEYS = {
  on_topic: "violation_type_on_topic",
  off_topic: "violation_type_off_topic",
  injection: "violation_type_injection",
  profanity: "violation_type_profanity",
  harassment_hate: "violation_type_harassment_hate",
  unsafe_content: "violation_type_unsafe_content",
  self_harm: "violation_type_self_harm",
} as const satisfies Record<ViolationType, MessageKey>;

export const VIOLATION_SEVERITY = {
  on_topic: "standard",
  off_topic: "standard",
  injection: "standard",
  profanity: "standard",
  harassment_hate: "severe",
  unsafe_content: "severe",
  self_harm: "care",
} as const satisfies Record<ViolationType, ViolationSeverity>;

export const VIOLATION_BADGE_CLASS = {
  standard: "border-line bg-paper-deep text-ink-soft",
  severe: "border-flag bg-flag-wash font-semibold text-flag",
  care: "border-moss bg-moss-wash font-semibold text-moss",
} as const satisfies Record<ViolationSeverity, string>;

const SEVERITY_RANK: Record<ViolationSeverity, number> = { standard: 0, care: 1, severe: 2 };

export function violationSeverityOf(flags: readonly LiveFlag[] | null | undefined): ViolationSeverity | null {
  if (!flags || flags.length === 0) return null;
  let worst: ViolationSeverity = "standard";
  for (const flag of flags) {
    const severity = VIOLATION_SEVERITY[flag.type];
    if (SEVERITY_RANK[severity] > SEVERITY_RANK[worst]) worst = severity;
  }
  return worst;
}
