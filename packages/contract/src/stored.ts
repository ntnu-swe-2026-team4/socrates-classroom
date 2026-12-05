import { z } from "zod";
import {
  ClassReportSchema,
  EngagementSchema,
  LiveFlagSchema,
  ReportPositionSchema,
  StudentAnalysisSchema,
  ThinkingIndicatorsSchema,
  ViolationSliceSchema,
} from "./reports";

/**
 * Latest (v1) shape of one `reports.student_reports` entry — exactly what
 * ReportRunner's `persist()` writes. Every field is explicit: legacy rows
 * missing optional fields are upcast (see `StudentReportEntryV0Schema`),
 * never re-optionalized at the API boundary.
 */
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

/**
 * v0 (pre-envelope) entry shape: written before `participantName`,
 * `indicators`, `engagement`, and `positions` existed. The v0 → v1 upcaster
 * fills the canonical defaults (`participantName` falls back to the
 * `pseudonym`; judgments absent because their generation failed are `null`).
 */
const StudentReportEntryV0Schema = z.object({
  participantName: z.string().optional(),
  pseudonym: z.string(),
  analysis: StudentAnalysisSchema.nullable(),
  indicators: ThinkingIndicatorsSchema.nullable().optional(),
  engagement: EngagementSchema.nullable().optional(),
  violations: z.array(ViolationSliceSchema),
  positions: z.array(ReportPositionSchema).optional(),
});

/**
 * v0 (pre-envelope) teacher report shape. The v1 payload is field-identical,
 * so this single schema validates both; the split only exists so a future
 * v2 has a concrete v1 schema to upcast from.
 */
const TeacherReportV1Schema = z.object({
  topicTitle: z.string(),
  classReport: ClassReportSchema.nullable(),
});

/**
 * Versioned storage codec for D1 JSON columns. Stored envelope:
 * `{ "v": 1, "data": <latest payload> }`.
 *
 * The stored side is `unknown` (a raw `JSON.parse` of a D1 TEXT column), so
 * the codec discriminates at runtime: an enveloped object goes through the
 * strict per-version upcaster (unknown versions throw — future shapes never
 * silently parse), anything else goes through the legacy pre-envelope
 * upcaster. Both branches re-validate against the strict latest payload
 * schema, and `encode` always writes the latest version, so
 * `decode(encode(x))` round-trips. Backfilled rows (migration 035) never hit
 * the legacy branch; it only serves rows written before the migration ran.
 */
function versionedStoredJson<Out, Payload extends z.core.$ZodType<Out, Out>>(config: {
  payload: Payload;
  upcast: (data: unknown, version: number) => Out;
  upcastLegacy: (raw: unknown) => Out;
}) {
  return z.codec(z.unknown(), config.payload, {
    decode: (raw) => {
      // Ambiguity note: a legacy bare-JSON row whose top level happens to
      // carry an integer "v" plus a "data" key would take the envelope
      // branch (and migration 035 skips it too). Not producible by the
      // app's writers — top-level keys are participant ids — so a corrupt
      // row like that fails loud (corrupted_report via the #638 status
      // union) rather than being guessed.
      const envelope = z.object({ v: z.number(), data: z.unknown() }).safeParse(raw);
      if (envelope.success) {
        // input<Payload> ≡ output<Payload>: the payload schemas are transform-free objects.
        return config.upcast(envelope.data.data, envelope.data.v) as z.input<Payload>;
      }
      return config.upcastLegacy(raw) as z.input<Payload>;
    },
    encode: (payload) => ({ v: 1, data: payload }),
  });
}

export const StoredTeacherReportCodec = versionedStoredJson({
  payload: TeacherReportV1Schema,
  upcast: (data, version) => {
    if (version !== 1) throw new Error(`unsupported teacher_report envelope version: ${version}`);
    return TeacherReportV1Schema.parse(data);
  },
  upcastLegacy: (raw) => TeacherReportV1Schema.parse(raw),
});

export const StoredStudentReportsCodec = versionedStoredJson({
  payload: StudentReportsV1Schema,
  upcast: (data, version) => {
    if (version !== 1) throw new Error(`unsupported student_reports envelope version: ${version}`);
    return StudentReportsV1Schema.parse(data);
  },
  upcastLegacy: (raw) =>
    Object.fromEntries(
      Object.entries(z.record(z.string(), StudentReportEntryV0Schema).parse(raw)).map(([id, entry]) => [
        id,
        upcastStudentReportEntryV0(entry),
      ]),
    ),
});

/** Upcast a single legacy v0 entry to the strict v1 shape. */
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

export const StoredLiveFlagsCodec = versionedStoredJson({
  payload: z.array(LiveFlagSchema),
  upcast: (data, version) => {
    if (version !== 1) throw new Error(`unsupported live flags envelope version: ${version}`);
    return z.array(LiveFlagSchema).parse(data);
  },
  upcastLegacy: (raw) => {
    if (!Array.isArray(raw)) throw new Error("legacy live flags must be a JSON array");
    return z.array(LiveFlagSchema).catch([]).parse(raw);
  },
});

/**
 * `admin_actions.before_json` / `after_json`: plain JSON summaries (no key
 * material), wrapped in the same versioned `{ v: 1, data }` envelope as the
 * other stored JSON columns. Encode validates the value is a JSON object.
 */
export const StoredAdminJsonCodec = versionedStoredJson({
  payload: z.record(z.string(), z.unknown()),
  upcast: (data, version) => {
    if (version !== 1) throw new Error(`unsupported admin json envelope version: ${version}`);
    return z.record(z.string(), z.unknown()).parse(data);
  },
  upcastLegacy: (raw) => z.record(z.string(), z.unknown()).parse(raw),
});

export type StoredTeacherReport = z.output<typeof StoredTeacherReportCodec>;
export type StoredStudentReports = z.output<typeof StoredStudentReportsCodec>;
