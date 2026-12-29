import type {
  EngagementVisibility,
  EngagementDisclosure,
  ReportExcerpt,
  ParticipantKindValue,
  StoredStudentReports,
  StoredTeacherReport,
  StudentReport,
  TeacherReport,
} from "@socrates/contract";

import type { StoredTranscript } from "./services/chat-transcripts";

export interface ReportActivityContext extends Pick<TeacherReport, "topicTitle" | "translationStatus"> {
  engagementVisibility: EngagementVisibility;
  transcripts: ReadonlyMap<string, StoredTranscript>;
}

export interface TeacherReportActivityContext extends ReportActivityContext {
  participantKinds: ReadonlyMap<string, ParticipantKindValue>;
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
    students: Object.entries(reports).map(([participantId, own]) => ({
      participantId,
      participantKind: context.participantKinds.get(participantId) ?? "member",
      ...studentDetails(own, context.transcripts.get(participantId), true),
    })),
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
    ...studentDetails(own, context.transcripts.get(participantId), context.engagementVisibility.student),
  };
}

export function excerptsOf(
  messages: ReadonlyArray<{ role: "user" | "assistant"; turn: number; text: string }>,
  cited: Set<number>,
): ReportExcerpt[] {
  const excerpts: ReportExcerpt[] = [];
  let assistant: string | null = null;
  for (const message of messages) {
    if (message.role === "assistant") {
      if (message.text.trim()) assistant = message.text;
      continue;
    }
    if (cited.delete(message.turn)) excerpts.push({ turn: message.turn, assistant, student: message.text });
    assistant = null;
  }
  return excerpts;
}

function studentDetails(
  own: StoredStudentReports[string],
  transcript: StoredTranscript | undefined,
  showEngagement: boolean,
) {
  const engagement: EngagementDisclosure = showEngagement
    ? { visibility: "shown", value: own.engagement }
    : { visibility: "hidden" };
  const { analysis, indicators } = own;
  const sections = !analysis
    ? []
    : analysis.stated
      ? [analysis.claim, analysis.reasons, analysis.tension]
      : [analysis.doing];
  const cited = new Set([
    ...sections.flatMap((section) => section?.turns ?? []),
    ...Object.values(indicators ?? {}).flatMap((item) => item.turns),
    ...Object.values(engagement.visibility === "shown" ? (engagement.value ?? {}) : {}).flatMap((item) => item.turns),
  ]);
  const excerpts = excerptsOf(transcript?.messages ?? [], cited);
  return {
    participantName: own.participantName,
    pseudonym: own.pseudonym,
    analysis,
    indicators,
    engagement,
    excerpts,
    violations: own.violations,
    positions: own.positions,
  };
}
