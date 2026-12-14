import { httpApi, type Api } from "./http";

export const api: Api = httpApi;
export { ApiError } from "./http";
export type { Api } from "./http";
export type {
  ActivityInfo,
  ActivityInvite,
  ActivityMode,
  ActivitySlot,
  ActivitySlots,
  ActivityStarted,
  AdminUser,
  ClassroomCreated,
  ClassroomSummary,
  DevAccount,
  DevAccountClassroom,
  DevAccounts,
  Engagement,
  EngagementVisibility,
  GuestSoloSession,
  InviteInfo,
  InviteJoined,
  JoinInfo,
  JoinResult,
  Report,
  ReportPosition,
  ReportStatusResponse,
  ReportRetryResult,
  StudentAnalysis,
  StudentLive,
  TeacherReport,
  TermExplanation,
  Topic,
  TopicDraft,
  User,
  ViolationSlice,
} from "@socrates/contract";
export { readTermHistory, recordTerm, readActivityId, persistActivityId } from "./local";
export type { AdminActionFilters } from "./http";
export type { TermQuery } from "./local";
