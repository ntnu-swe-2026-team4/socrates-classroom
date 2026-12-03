import type { EngagementVisibility, StudentReport, TeacherReport } from "@socrates/contract";
import type { StoredStudentReports, StoredTeacherReport } from "@socrates/contract";

export interface ReportActivityContext {
  topicTitle: string;
  engagementVisibility: EngagementVisibility;
}

/**
 * Sole Stored* → API normalization boundary: one stored teacher report and
 * one stored student-reports map become the API shapes exactly once, so no
 * route re-derives defaults (`?? null`, `?? []`, name fallbacks) ad hoc.
 */
export function toApiTeacherReport(
  stored: StoredTeacherReport,
  reports: StoredStudentReports,
  context: ReportActivityContext,
): TeacherReport {
  return {
    topicTitle: context.topicTitle,
    classReport: stored.classReport,
    engagementVisibility: context.engagementVisibility,
    students: Object.entries(reports).map(([participantId, own]) => toApiStudentEntry(participantId, own)),
  };
}

export function toApiStudentReport(
  participantId: string,
  reports: StoredStudentReports,
  context: ReportActivityContext,
): StudentReport {
  const own = reports[participantId];
  if (!own) throw new Error(`missing student report entry: ${participantId}`);
  return {
    topicTitle: context.topicTitle,
    participantName: own.participantName,
    pseudonym: own.pseudonym,
    analysis: own.analysis,
    indicators: own.indicators,
    engagement: context.engagementVisibility.student
      ? { visibility: "shown", value: own.engagement }
      : { visibility: "hidden" },
    violations: own.violations,
    positions: own.positions,
  };
}

function toApiStudentEntry(
  participantId: string,
  own: StoredStudentReports[string],
): TeacherReport["students"][number] {
  return {
    participantId,
    participantName: own.participantName,
    pseudonym: own.pseudonym,
    analysis: own.analysis,
    indicators: own.indicators,
    engagement: { visibility: "shown", value: own.engagement },
    violations: own.violations,
    positions: own.positions,
  };
}
