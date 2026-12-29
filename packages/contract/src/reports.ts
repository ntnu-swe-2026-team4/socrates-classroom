import { z } from "zod";

const turns = z.array(z.number().int().min(1)).min(1);

export const ReportExcerptSchema = z.object({
  turn: z.number().int().positive(),
  assistant: z.string().nullable(),
  student: z.string(),
});
export type ReportExcerpt = z.infer<typeof ReportExcerptSchema>;

const position = z.object({
  id: z.string(),
  turns,
  view: z.string(),
  end: z.enum(["low", "middle", "high"]),
  at: z.number().int().min(0).max(100),
});

export const VIOLATION_TYPES = [
  "on_topic",
  "off_topic",
  "injection",
  "profanity",
  "harassment_hate",
  "unsafe_content",
  "self_harm",
] as const;
export type ViolationType = (typeof VIOLATION_TYPES)[number];

export const FLAGGABLE_VIOLATION_TYPES = [
  "off_topic",
  "injection",
  "profanity",
  "harassment_hate",
  "unsafe_content",
  "self_harm",
] as const satisfies readonly ViolationType[];

export const LEGACY_VIOLATION_TYPES = ["math", "coding", "other"] as const;

export function normalizeViolationType(value: unknown): ViolationType {
  if (typeof value !== "string") return "off_topic";
  return VIOLATION_TYPES.find((type) => type === value) ?? "off_topic";
}

export const LiveFlagSchema = z.object({
  id: z.string(),
  type: z.enum(FLAGGABLE_VIOLATION_TYPES),
});
export type LiveFlag = z.infer<typeof LiveFlagSchema>;

export const LiveToneSchema = z.enum(["engaged", "neutral", "confused", "dismissive"]);
export type LiveTone = z.infer<typeof LiveToneSchema>;

export const ViolationSliceSchema = z.object({
  turn: z.number().int(),
  type: z.enum(VIOLATION_TYPES),
  excerpt: z.string(),
});
export type ViolationSlice = z.infer<typeof ViolationSliceSchema>;

export const ReportPositionSchema = z.object({
  axis: z.string(),
  view: z.string(),
  end: z.enum(["low", "middle", "high"]),
  at: z.number().int().min(0).max(100),
});
export type ReportPosition = z.infer<typeof ReportPositionSchema>;

export const EMERGENT_AXES_MAX = 3;

export const ClassReportAxisSchema = z.object({
  name: z.string(),
  low: z.string(),
  high: z.string(),
  positions: z.array(position).min(1),
  why: z.string(),
});

export type ClassReportAxis = z.infer<typeof ClassReportAxisSchema>;

export const ClassReportSchema = z.object({
  students: z.array(
    z.object({
      id: z.string(),
      summary: z.array(z.object({ step: z.string(), turns })).min(1),
    }),
  ),
  unstated: z.array(z.string()),
  axes: z.array(ClassReportAxisSchema),
  emergentAxes: z.array(ClassReportAxisSchema),
  overview: z.array(z.string()).min(1),
});

export type ClassReport = z.infer<typeof ClassReportSchema>;

export const ReportAxisSubmissionSchema = z.object({
  name: z.string(),
  left: z.string(),
  right: z.string(),
  positions: z
    .array(
      z.object({
        id: z.string(),
        turns,
        view: z.string(),
        side: z.enum(["left", "middle", "right"]),
        strength: z.number().int().min(1).max(5),
      }),
    )
    .min(1),
  why: z.string(),
});

export type ReportAxisSubmission = z.infer<typeof ReportAxisSubmissionSchema>;

export const ClassReportSubmissionSchema = z.object({
  students: ClassReportSchema.shape.students,
  unstated: ClassReportSchema.shape.unstated,
  emergentAxes: z.array(ReportAxisSubmissionSchema).max(EMERGENT_AXES_MAX),
  overview: ClassReportSchema.shape.overview,
});

export type ClassReportSubmission = z.infer<typeof ClassReportSubmissionSchema>;

export const StudentAnalysisSchema = z.union([
  z.object({
    stated: z.literal(true),
    claim: z.object({ text: z.string(), turns }),
    reasons: z.object({ text: z.string(), turns }),
    tension: z.union([z.object({ text: z.string(), turns }), z.null()]),
  }),
  z.object({
    stated: z.literal(false),
    doing: z.object({ text: z.string(), turns }),
  }),
]);

export type StudentAnalysis = z.infer<typeof StudentAnalysisSchema>;

export const IndicatorSchema = z.object({
  level: z.literal([0, 1, 2, 3]),
  turns: z.array(z.number().int().min(1)),
  evidence: z.string(),
});

export type Indicator = z.infer<typeof IndicatorSchema>;

export const ThinkingIndicatorsSchema = z.object({
  c1: IndicatorSchema,
  c2: IndicatorSchema,
  s1: IndicatorSchema,
  s2: IndicatorSchema,
  a1: IndicatorSchema,
  a2: IndicatorSchema,
});

export type ThinkingIndicators = z.infer<typeof ThinkingIndicatorsSchema>;

export const EngagementSchema = z.object({
  substance: IndicatorSchema,
  uptake: IndicatorSchema,
  focus: IndicatorSchema,
});

export type Engagement = z.infer<typeof EngagementSchema>;

export const EngagementVisibilitySchema = z.object({
  classReport: z.boolean(),
  student: z.boolean(),
});

export type EngagementVisibility = z.infer<typeof EngagementVisibilitySchema>;

export const TopicGenSchema = z.object({
  topics: z
    .array(
      z.object({
        title: z.string().max(120),
        statement: z.string().max(2000),
        prompts: z.array(z.string().max(160)).min(1).max(6),
      }),
    )
    .min(1)
    .max(6),
});

export type TopicGen = z.infer<typeof TopicGenSchema>;

export const SoloJourneySchema = z.union([
  z.object({ sufficient: z.literal(false) }),
  z.object({
    sufficient: z.literal(true),
    question: z.string().min(1),
    settledTurn: z.number().int().min(1),
    framing: z.object({ text: z.string().min(1), turns }).nullable(),
    journey: z.array(
      z.object({ turn: z.number().int().min(1), stance: z.string().min(1), prompt: z.string().min(1).nullable() }),
    ),
    reasons: z.array(z.object({ text: z.string().min(1), turns })),
    openQuestions: z.array(z.string().min(1)).max(2),
    currentPosition: z.string().min(1).nullable().optional(),
  }),
]);

export type SoloJourney = z.infer<typeof SoloJourneySchema>;

export const SoloReportContentSchema = z.union([
  SoloJourneySchema.options[0],
  SoloJourneySchema.options[1].extend({
    indicators: ThinkingIndicatorsSchema,
  }),
]);

export type SoloReportContent = z.infer<typeof SoloReportContentSchema>;

export const SoloReportDraftSchema = SoloJourneySchema.options[1];
export type SoloReportDraft = z.infer<typeof SoloReportDraftSchema>;

export const SoloReportStateSchema = z.union([
  z.object({ status: z.literal("none") }),
  z.object({
    status: z.enum(["pending", "generating"]),
    turns: z.number().int().nonnegative(),
    draft: SoloReportDraftSchema.optional(),
    excerpts: z.array(ReportExcerptSchema).optional(),
  }),
  z.object({
    status: z.literal("ready"),
    content: SoloReportContentSchema,
    excerpts: z.array(ReportExcerptSchema),
  }),
  z.object({
    status: z.literal("failed"),
    error: z.object({ code: z.enum(["generation_failed", "generation_timeout", "corrupted_report"]) }),
  }),
]);

export type SoloReportState = z.infer<typeof SoloReportStateSchema>;
