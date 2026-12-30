import type { Tool } from "@earendil-works/pi-ai";
import { z } from "zod";
import {
  ClassReportSchema,
  ClassReportSubmissionSchema,
  EMERGENT_AXES_MAX,
  EngagementSchema,
  ReportAxisSubmissionSchema,
  StudentAnalysisSchema,
  ThinkingIndicatorsSchema,
} from "@socrates/contract";
import { SoloReviewSchema } from "./solo-report/review";

export const SUBMIT_STUDENT_ANALYSIS = "submit_student_analysis";
export const SUBMIT_CLASS_REPORT = "submit_class_report";
export const SUBMIT_CLASS_AXES_REPORT = "submit_class_axes_report";
export const SUBMIT_STUDENT_INDICATORS = "submit_student_indicators";
export const SUBMIT_STUDENT_ENGAGEMENT = "submit_student_engagement";
export const SUBMIT_SOLO_REPORT = "submit_solo_report";
export const SUBMIT_SOLO_INDICATORS = "submit_solo_indicators";

export const ReportAxesPlanSchema = z
  .object({
    count: z.number().int().min(1).max(3),
    teacher: z.array(z.object({ name: z.string(), left: z.string(), right: z.string() })),
  })
  .refine((plan) => plan.teacher.length <= plan.count, { message: "teacher_axes_over_count" });

export type ReportAxesPlan = z.infer<typeof ReportAxesPlanSchema>;

export const PlannedClassReportSubmissionSchema = z.object({
  students: ClassReportSchema.shape.students,
  unstated: ClassReportSchema.shape.unstated,
  teacherAxes: z.array(
    z.object({
      positions: z.array(ReportAxisSubmissionSchema.shape.positions.element).min(1),
      why: z.string(),
    }),
  ),
  emergentAxes: z.array(ReportAxisSubmissionSchema).max(EMERGENT_AXES_MAX),
  overview: ClassReportSchema.shape.overview,
});

export type PlannedClassReportSubmission = z.infer<typeof PlannedClassReportSubmissionSchema>;

function submitTool(name: string, description: string, parameters: Tool["parameters"]): Tool {
  return {
    name,
    description,
    parameters,
    constrainedSampling: { type: "json_schema", strict: "prefer" },
  };
}

export const submitStudentAnalysis: Tool = submitTool(
  SUBMIT_STUDENT_ANALYSIS,
  "Submit one student's report as your final action. The report's shape is this tool's schema: stated, and for a stated position claim/reasons/tension with the student's line numbers as turns, or what they did instead. Calling it ends the turn; do not also write the report as text.",
  z.toJSONSchema(z.object({ report: StudentAnalysisSchema })),
);

export const submitClassReport: Tool = submitTool(
  SUBMIT_CLASS_REPORT,
  "Submit the class report as your final action. The report's shape is this tool's schema: per-student summaries, unstated ids, the emergent value axes discovered from the dialogue with each student's stance, and the overview. Calling it ends the turn; do not also write the report as text.",
  z.toJSONSchema(ClassReportSubmissionSchema),
);

export const submitClassAxesReport: Tool = submitTool(
  SUBMIT_CLASS_AXES_REPORT,
  "Submit the class report as your final action. The report's shape is this tool's schema: per-student summaries, unstated ids, the positions on each of the teacher's preset axes in order, the emergent value axes discovered from the dialogue with each student's stance, and the overview. Calling it ends the turn; do not also write the report as text.",
  z.toJSONSchema(PlannedClassReportSubmissionSchema),
);

export const submitStudentIndicators: Tool = submitTool(
  SUBMIT_STUDENT_INDICATORS,
  "Submit one student's six thinking indicators as your final action. The shape is this tool's schema: for each of c1, c2, s1, s2, a1, a2, a level from 0 to 3, the student's line numbers as turns, and one sentence of evidence. Calling it ends the turn; do not also write the indicators as text.",
  z.toJSONSchema(ThinkingIndicatorsSchema),
);

export const submitStudentEngagement: Tool = submitTool(
  SUBMIT_STUDENT_ENGAGEMENT,
  "Submit one student's engagement as your final action. The shape is this tool's schema: for each of substance, uptake, focus, a level from 0 to 3, the student's line numbers as turns, and one sentence of evidence. Calling it ends the turn; do not also write the engagement as text.",
  z.toJSONSchema(EngagementSchema),
);

export const submitSoloReport: Tool = submitTool(
  SUBMIT_SOLO_REPORT,
  "Submit the review of one person's thinking as your final action. The shape is this tool's schema: sufficient false alone, or sufficient true with question, settledTurn, framing, turns, reasons and openQuestions. Calling it ends the turn; do not also write the review as text.",
  z.toJSONSchema(z.object({ report: SoloReviewSchema })),
);

export const submitSoloIndicators: Tool = submitTool(
  SUBMIT_SOLO_INDICATORS,
  "Submit the six thinking indicators as your final action. The shape is this tool's schema: for each of c1, c2, s1, s2, a1, a2, a level from 0 to 3, line numbers as turns, and one sentence of evidence. Calling it ends the turn; do not also write the indicators as text.",
  z.toJSONSchema(ThinkingIndicatorsSchema),
);
