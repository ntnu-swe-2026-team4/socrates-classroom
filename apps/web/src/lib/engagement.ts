import type { Engagement } from "@socrates/contract";
import type { MessageKey } from "@/i18n";

export const ENGAGEMENT_DIMENSIONS = [
  ["substance", "report_engagement_substance"],
  ["uptake", "report_engagement_uptake"],
  ["focus", "report_engagement_focus"],
] as const satisfies ReadonlyArray<readonly [keyof Engagement, MessageKey]>;
