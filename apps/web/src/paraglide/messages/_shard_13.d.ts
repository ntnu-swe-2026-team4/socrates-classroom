import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "Read the" |
*
*/
export const legal_read_before: __ParaglideOptionalMessage<Legal_Read_BeforeInputs>;
/**
* | output |
* | --- |
* | "Terms of Service" |
*
*/
export const legal_terms_link: __ParaglideOptionalMessage<Legal_Terms_LinkInputs>;
/**
* | output |
* | --- |
* | "Dismiss" |
*
*/
export const live_alert_dismiss: __ParaglideOptionalMessage<Live_Alert_DismissInputs>;
/**
* | output |
* | --- |
* | "{name} was flagged" |
*
*/
export const live_alert_flag: __ParaglideMessage<Live_Alert_FlagInputs>;
/**
* | output |
* | --- |
* | "All statuses" |
*
*/
export const live_all_statuses: __ParaglideOptionalMessage<Live_All_StatusesInputs>;
/**
* | output |
* | --- |
* | "Back to classrooms" |
*
*/
export const live_back_classrooms: __ParaglideOptionalMessage<Live_Back_ClassroomsInputs>;
/**
* | output |
* | --- |
* | "Disposition" |
*
*/
export const live_col_disposition: __ParaglideOptionalMessage<Live_Col_DispositionInputs>;
/**
* | output |
* | --- |
* | "Flags" |
*
*/
export const live_col_flags: __ParaglideOptionalMessage<Live_Col_FlagsInputs>;
/**
* | output |
* | --- |
* | "Last message" |
*
*/
export const live_col_last: __ParaglideOptionalMessage<Live_Col_LastInputs>;
/**
* | output |
* | --- |
* | "Student" |
*
*/
export const live_col_name: __ParaglideOptionalMessage<Live_Col_NameInputs>;
/**
* | output |
* | --- |
* | "Rounds" |
*
*/
export const live_col_rounds: __ParaglideOptionalMessage<Live_Col_RoundsInputs>;
/**
* | output |
* | --- |
* | "Status" |
*
*/
export const live_col_status: __ParaglideOptionalMessage<Live_Col_StatusInputs>;
/**
* | output |
* | --- |
* | "Tone" |
*
*/
export const live_col_tone: __ParaglideOptionalMessage<Live_Col_ToneInputs>;
/**
* | output |
* | --- |
* | "Banned" |
*
*/
export const live_disposition_banned: __ParaglideOptionalMessage<Live_Disposition_BannedInputs>;
/**
* | output |
* | --- |
* | "Muted until {time}" |
*
*/
export const live_disposition_muted: __ParaglideMessage<Live_Disposition_MutedInputs>;
/**
* | output |
* | --- |
* | "No students have joined this topic yet." |
*
*/
export const live_empty: __ParaglideOptionalMessage<Live_EmptyInputs>;
/**
* | output |
* | --- |
* | "Activity ended" |
*
*/
export const live_ended: __ParaglideOptionalMessage<Live_EndedInputs>;
/**
* | output |
* | --- |
* | "Flagged only" |
*
*/
export const live_filter_flagged: __ParaglideOptionalMessage<Live_Filter_FlaggedInputs>;
/**
* | output |
* | --- |
* | "Finish & view report" |
*
*/
export const live_finish: __ParaglideOptionalMessage<Live_FinishInputs>;
/**
* | output |
* | --- |
* | "Students will no longer be able to send messages. The report will begin generating." |
*
*/
export const live_finish_body: __ParaglideOptionalMessage<Live_Finish_BodyInputs>;
/**
* | output |
* | --- |
* | "End this activity?" |
*
*/
export const live_finish_title: __ParaglideOptionalMessage<Live_Finish_TitleInputs>;
/**
* | output |
* | --- |
* | "Coding homework" |
*
*/
export const live_flag_coding: __ParaglideOptionalMessage<Live_Flag_CodingInputs>;
/**
* | output |
* | --- |
* | "{n} flagged" |
*
*/
export const live_flag_count: __ParaglideMessage<Live_Flag_CountInputs>;
/**
* | output |
* | --- |
* | "Prompt injection" |
*
*/
export const live_flag_injection: __ParaglideOptionalMessage<Live_Flag_InjectionInputs>;
/**
* | output |
* | --- |
* | "Math homework" |
*
*/
export const live_flag_math: __ParaglideOptionalMessage<Live_Flag_MathInputs>;
/**
* | output |
* | --- |
* | "Other off-topic" |
*
*/
export const live_flag_other: __ParaglideOptionalMessage<Live_Flag_OtherInputs>;
/**
* | output |
* | --- |
* | "Your AI key ({providers}) has used up its monthly quota; top it up or adjust your settings." |
*
*/
export const live_health_byok_exhausted: __ParaglideMessage<Live_Health_Byok_ExhaustedInputs>;
/**
* | output |
* | --- |
* | "Your AI key ({providers}) is close to its monthly quota; top it up or adjust your settings." |
*
*/
export const live_health_byok_warning: __ParaglideMessage<Live_Health_Byok_WarningInputs>;
/**
* | output |
* | --- |
* | "The platform AI service is responding unreliably ({providers}); student replies may be delayed or fail." |
*
*/
export const live_health_platform: __ParaglideMessage<Live_Health_PlatformInputs>;
/**
* | output |
* | --- |
* | "Expected to recover after {time}" |
*
*/
export const live_health_retry: __ParaglideMessage<Live_Health_RetryInputs>;
/**
* | output |
* | --- |
* | "Your AI key ({providers}) is temporarily unavailable; conversations may fall back to another key or the platform pool." |
*
*/
export const live_health_teacher_key: __ParaglideMessage<Live_Health_Teacher_KeyInputs>;
/**
* | output |
* | --- |
* | "Spoke at {time}" |
*
*/
export const live_last_at: __ParaglideMessage<Live_Last_AtInputs>;
/**
* | output |
* | --- |
* | "Spoke just now" |
*
*/
export const live_last_just_now: __ParaglideOptionalMessage<Live_Last_Just_NowInputs>;
/**
* | output |
* | --- |
* | "Spoke {n} min ago" |
*
*/
export const live_last_minutes: __ParaglideMessage<Live_Last_MinutesInputs>;
/**
* | output |
* | --- |
* | "No messages yet" |
*
*/
export const live_last_never: __ParaglideOptionalMessage<Live_Last_NeverInputs>;
/**
* | output |
* | --- |
* | "Sent a message in the last {minutes} minutes." |
*
*/
export const live_legend_active: __ParaglideMessage<Live_Legend_ActiveInputs>;
/**
* | output |
* | --- |
* | "The student ended this discussion." |
*
*/
export const live_legend_concluded: __ParaglideOptionalMessage<Live_Legend_ConcludedInputs>;
/**
* | output |
* | --- |
* | "Has spoken, but not in the last {minutes} minutes." |
*
*/
export const live_legend_idle: __ParaglideMessage<Live_Legend_IdleInputs>;
/**
* | output |
* | --- |
* | "The dialogue proposed to end and is waiting for the student to confirm." |
*
*/
export const live_legend_proposed: __ParaglideOptionalMessage<Live_Legend_ProposedInputs>;
/**
* | output |
* | --- |
* | "Joined but has not sent a message yet." |
*
*/
export const live_legend_silent: __ParaglideOptionalMessage<Live_Legend_SilentInputs>;
/**
* | output |
* | --- |
* | "How is status decided?" |
*
*/
export const live_legend_toggle: __ParaglideOptionalMessage<Live_Legend_ToggleInputs>;
/**
* | output |
* | --- |
* | "This student's data is still being prepared and will update shortly." |
*
*/
export const live_legend_unknown: __ParaglideOptionalMessage<Live_Legend_UnknownInputs>;
/**
* | output |
* | --- |
* | "Live activity" |
*
*/
export const live_live_badge: __ParaglideOptionalMessage<Live_Live_BadgeInputs>;
/**
* | output |
* | --- |
* | "The student roster is unavailable right now." |
*
*/
export const live_load_failed: __ParaglideOptionalMessage<Live_Load_FailedInputs>;
/**
* | output |
* | --- |
* | "Loading the student roster…" |
*
*/
export const live_loading: __ParaglideOptionalMessage<Live_LoadingInputs>;
/**
* | output |
* | --- |
* | "Challenging" |
*
*/
export const live_mode_challenging: __ParaglideOptionalMessage<Live_Mode_ChallengingInputs>;
/**
* | output |
* | --- |
* | "Confirming" |
*
*/
export const live_mode_confirming: __ParaglideOptionalMessage<Live_Mode_ConfirmingInputs>;
/**
* | output |
* | --- |
* | "Lookup" |
*
*/
export const live_mode_lookup: __ParaglideOptionalMessage<Live_Mode_LookupInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Legal_Read_BeforeInputs = {};
export type Legal_Terms_LinkInputs = {};
export type Live_Alert_DismissInputs = {};
export type Live_Alert_FlagInputs = { name: NonNullable<unknown> };
export type Live_All_StatusesInputs = {};
export type Live_Back_ClassroomsInputs = {};
export type Live_Col_DispositionInputs = {};
export type Live_Col_FlagsInputs = {};
export type Live_Col_LastInputs = {};
export type Live_Col_NameInputs = {};
export type Live_Col_RoundsInputs = {};
export type Live_Col_StatusInputs = {};
export type Live_Col_ToneInputs = {};
export type Live_Disposition_BannedInputs = {};
export type Live_Disposition_MutedInputs = { time: NonNullable<unknown> };
export type Live_EmptyInputs = {};
export type Live_EndedInputs = {};
export type Live_Filter_FlaggedInputs = {};
export type Live_FinishInputs = {};
export type Live_Finish_BodyInputs = {};
export type Live_Finish_TitleInputs = {};
export type Live_Flag_CodingInputs = {};
export type Live_Flag_CountInputs = { n: NonNullable<unknown> };
export type Live_Flag_InjectionInputs = {};
export type Live_Flag_MathInputs = {};
export type Live_Flag_OtherInputs = {};
export type Live_Health_Byok_ExhaustedInputs = { providers: NonNullable<unknown> };
export type Live_Health_Byok_WarningInputs = { providers: NonNullable<unknown> };
export type Live_Health_PlatformInputs = { providers: NonNullable<unknown> };
export type Live_Health_RetryInputs = { time: NonNullable<unknown> };
export type Live_Health_Teacher_KeyInputs = { providers: NonNullable<unknown> };
export type Live_Last_AtInputs = { time: NonNullable<unknown> };
export type Live_Last_Just_NowInputs = {};
export type Live_Last_MinutesInputs = { n: NonNullable<unknown> };
export type Live_Last_NeverInputs = {};
export type Live_Legend_ActiveInputs = { minutes: NonNullable<unknown> };
export type Live_Legend_ConcludedInputs = {};
export type Live_Legend_IdleInputs = { minutes: NonNullable<unknown> };
export type Live_Legend_ProposedInputs = {};
export type Live_Legend_SilentInputs = {};
export type Live_Legend_ToggleInputs = {};
export type Live_Legend_UnknownInputs = {};
export type Live_Live_BadgeInputs = {};
export type Live_Load_FailedInputs = {};
export type Live_LoadingInputs = {};
export type Live_Mode_ChallengingInputs = {};
export type Live_Mode_ConfirmingInputs = {};
export type Live_Mode_LookupInputs = {};
