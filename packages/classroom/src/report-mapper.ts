import type {
  ClassroomDispositionRecord,
  EngagementVisibility,
  ParticipantKindValue,
  StoredStudentReports,
  StoredTeacherReport,
  StudentReport,
  TeacherReport,
} from "@socrates/contract";

export interface ReportActivityContext extends Pick<TeacherReport, "topicTitle" | "translationStatus"> {
  engagementVisibility: EngagementVisibility;
}

export interface TeacherReportActivityContext extends ReportActivityContext {
  participantKinds: ReadonlyMap<string, ParticipantKindValue>;
  dispositions?: ReadonlyMap<string, ClassroomDispositionRecord[]>;
}

export function toApiTeacherReport(
  stored: StoredTeacherReport,
  reports: StoredStudentReports,
  context: TeacherReportActivityContext,
): TeacherReport {
  return {
    role: "teacher",
    topicTitle: context.topicTitle,
    translationStatus: context.translationStatus,
    classReport: stored.classReport,
    engagementVisibility: context.engagementVisibility,
    students: Object.entries(reports).map(([participantId, own]) =>
      toApiStudentEntry(
        participantId,
        own,
        context.participantKinds.get(participantId) ?? "member",
        context.dispositions?.get(participantId),
      ),
    ),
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
    role: "student",
    topicTitle: context.topicTitle,
    translationStatus: context.translationStatus,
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
  participantKind: ParticipantKindValue,
  dispositions?: ClassroomDispositionRecord[],
): TeacherReport["students"][number] {
  return {
    participantId,
    participantName: own.participantName,
    participantKind,
    pseudonym: own.pseudonym,
    analysis: own.analysis,
    indicators: own.indicators,
    engagement: { visibility: "shown", value: own.engagement },
    violations: own.violations,
    positions: own.positions,
    ...(dispositions === undefined ? {} : { dispositions }),
  };
}
