import { ApiError, client } from "./client";

export { ApiError, client };
export { devLogin, login, logout, signup } from "./session";
export { stt, tts, type TtsPlayback } from "./voice";
export { readTermHistory, recordTerm, readActivityId, persistActivityId } from "./local";
export type { TermQuery } from "./local";
export type { AdminActionFilters } from "./queries";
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
