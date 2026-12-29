import { z } from "zod";
import {
  ClassReportSchema,
  EngagementSchema,
  normalizeViolationType,
  ReportPositionSchema,
  SoloReportContentSchema,
  SoloReportDraftSchema,
  StudentAnalysisSchema,
  ThinkingIndicatorsSchema,
  ViolationSliceSchema,
} from "./reports";
import { TopicDraftSchema } from "./topics";

const StudentReportEntryV1Schema = z.object({
  participantName: z.string(),
  pseudonym: z.string(),
  analysis: StudentAnalysisSchema.nullable(),
  indicators: ThinkingIndicatorsSchema.nullable(),
  engagement: EngagementSchema.nullable(),
  violations: z.array(ViolationSliceSchema),
  positions: z.array(ReportPositionSchema),
});
export type StudentReportEntryV1 = z.infer<typeof StudentReportEntryV1Schema>;

const StudentReportsV1Schema = z.record(z.string(), StudentReportEntryV1Schema);
export { StudentReportEntryV1Schema, StudentReportsV1Schema };

const StudentReportEntryV0Schema = z.object({
  participantName: z.string().optional(),
  pseudonym: z.string(),
  analysis: StudentAnalysisSchema.nullable(),
  indicators: ThinkingIndicatorsSchema.nullable().optional(),
  engagement: EngagementSchema.nullable().optional(),
  violations: z.array(ViolationSliceSchema),
  positions: z.array(ReportPositionSchema).optional(),
});

const TeacherReportV1Schema = z.object({
  topicTitle: z.string(),
  classReport: ClassReportSchema.omit({ emergentAxes: true }).nullable(),
});

const TeacherReportV2Schema = z.object({
  topicTitle: z.string(),
  classReport: ClassReportSchema.nullable(),
});

type TeacherReportV2 = z.infer<typeof TeacherReportV2Schema>;

function upcastTeacherReportV1(raw: unknown): TeacherReportV2 {
  const report = TeacherReportV1Schema.parse(raw);
  return {
    topicTitle: report.topicTitle,
    classReport: report.classReport === null ? null : { ...report.classReport, emergentAxes: [] },
  };
}

function versionedStoredJson<Out, Payload extends z.core.$ZodType<Out, Out>>(config: {
  version?: number;
  payload: Payload;
  upcast: (data: unknown, version: number) => Out;
  upcastLegacy: (raw: unknown) => Out;
}) {
  return z.codec(z.unknown(), config.payload, {
    decode: (raw) => {
      const envelope = z.object({ v: z.number(), data: z.unknown() }).safeParse(raw);
      if (envelope.success) {
        return config.upcast(envelope.data.data, envelope.data.v) as z.input<Payload>;
      }
      return config.upcastLegacy(raw) as z.input<Payload>;
    },
    encode: (payload) => ({ v: config.version ?? 1, data: payload }),
  });
}

export const StoredTeacherReportCodec = versionedStoredJson({
  version: 2,
  payload: TeacherReportV2Schema,
  upcast: (data, version) => {
    if (version === 1) return upcastTeacherReportV1(data);
    if (version === 2) return TeacherReportV2Schema.parse(data);
    throw new Error(`unsupported teacher_report envelope version: ${version}`);
  },
  upcastLegacy: (raw) => upcastTeacherReportV1(raw),
});

const SoloReportV1Schema = z.union([SoloReportContentSchema, SoloReportDraftSchema]);

export const StoredSoloReportCodec = versionedStoredJson({
  payload: SoloReportV1Schema,
  upcast: (data, version) => {
    if (version !== 1) throw new Error(`unsupported solo_report envelope version: ${version}`);
    return SoloReportV1Schema.parse(data);
  },
  upcastLegacy: (raw) => SoloReportV1Schema.parse(raw),
});

function normalizeViolationSliceRaw(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return raw;
  const type = Reflect.get(raw, "type");
  if (typeof type !== "string") return raw;
  return { ...raw, type: normalizeViolationType(type) };
}

function normalizeEntryViolationsRaw(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return raw;
  const violations = Reflect.get(raw, "violations");
  if (!Array.isArray(violations)) return raw;
  return { ...raw, violations: violations.map(normalizeViolationSliceRaw) };
}

function normalizeReportsViolationsRaw(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return raw;
  return Object.fromEntries(Object.entries(raw).map(([id, entry]) => [id, normalizeEntryViolationsRaw(entry)]));
}

export const StoredStudentReportsCodec = versionedStoredJson({
  payload: StudentReportsV1Schema,
  upcast: (data, version) => {
    if (version !== 1) throw new Error(`unsupported student_reports envelope version: ${version}`);
    return StudentReportsV1Schema.parse(normalizeReportsViolationsRaw(data));
  },
  upcastLegacy: (raw) =>
    Object.fromEntries(
      Object.entries(z.record(z.string(), StudentReportEntryV0Schema).parse(normalizeReportsViolationsRaw(raw))).map(
        ([id, entry]) => [id, upcastStudentReportEntryV0(entry)],
      ),
    ),
});

export function upcastStudentReportEntryV0(entry: {
  participantName?: string;
  pseudonym: string;
  analysis: z.infer<typeof StudentAnalysisSchema> | null;
  indicators?: z.infer<typeof ThinkingIndicatorsSchema> | null;
  engagement?: z.infer<typeof EngagementSchema> | null;
  violations: z.infer<typeof ViolationSliceSchema>[];
  positions?: z.infer<typeof ReportPositionSchema>[];
}): StudentReportEntryV1 {
  return StudentReportEntryV1Schema.parse({
    participantName: entry.participantName ?? entry.pseudonym,
    pseudonym: entry.pseudonym,
    analysis: entry.analysis,
    indicators: entry.indicators ?? null,
    engagement: entry.engagement ?? null,
    violations: entry.violations,
    positions: entry.positions ?? [],
  });
}

export const StoredAdminJsonCodec = versionedStoredJson({
  payload: z.record(z.string(), z.unknown()),
  upcast: (data, version) => {
    if (version !== 1) throw new Error(`unsupported admin json envelope version: ${version}`);
    return z.record(z.string(), z.unknown()).parse(data);
  },
  upcastLegacy: (raw) => z.record(z.string(), z.unknown()).parse(raw),
});

const TopicGenerationPayloadV1Schema = z.object({ direction: z.string() });
const TopicGenerationResultV1Schema = z.object({ drafts: z.array(TopicDraftSchema) });

export const StoredTopicGenerationPayloadCodec = versionedStoredJson({
  payload: TopicGenerationPayloadV1Schema,
  upcast: (data, version) => {
    if (version !== 1) throw new Error(`unsupported topic generation payload version: ${version}`);
    return TopicGenerationPayloadV1Schema.parse(data);
  },
  upcastLegacy: (raw) => TopicGenerationPayloadV1Schema.parse(raw),
});

export const StoredTopicGenerationResultCodec = versionedStoredJson({
  payload: TopicGenerationResultV1Schema,
  upcast: (data, version) => {
    if (version !== 1) throw new Error(`unsupported topic generation result version: ${version}`);
    return TopicGenerationResultV1Schema.parse(data);
  },
  upcastLegacy: (raw) => TopicGenerationResultV1Schema.parse(raw),
});

export type StoredTeacherReport = z.output<typeof StoredTeacherReportCodec>;
export type StoredStudentReports = z.output<typeof StoredStudentReportsCodec>;
export type TopicGenerationPayload = z.output<typeof StoredTopicGenerationPayloadCodec>;
export type TopicGenerationResult = z.output<typeof StoredTopicGenerationResultCodec>;
