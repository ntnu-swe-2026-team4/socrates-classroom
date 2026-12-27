import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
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
* | "New flags: {n}" |
*
*/
export const live_new_flags: __ParaglideMessage<Live_New_FlagsInputs>;
/**
* | output |
* | --- |
* | "Next page" |
*
*/
export const live_next: __ParaglideOptionalMessage<Live_NextInputs>;
/**
* | output |
* | --- |
* | "No students match these filters." |
*
*/
export const live_no_matches: __ParaglideOptionalMessage<Live_No_MatchesInputs>;
/**
* | output |
* | --- |
* | "Updates every 5 seconds; students who need attention come first. The full engagement and violation summary is in the report after the activity ends." |
*
*/
export const live_note: __ParaglideOptionalMessage<Live_NoteInputs>;
/**
* | output |
* | --- |
* | "You’re offline. The roster will update when you reconnect. Showing the roster from {time}." |
*
*/
export const live_offline: __ParaglideMessage<Live_OfflineInputs>;
/**
* | output |
* | --- |
* | "Page {page} of {total}" |
*
*/
export const live_page: __ParaglideMessage<Live_PageInputs>;
/**
* | output |
* | --- |
* | "Roster pages" |
*
*/
export const live_pagination: __ParaglideOptionalMessage<Live_PaginationInputs>;
/**
* | output |
* | --- |
* | "Previous page" |
*
*/
export const live_previous: __ParaglideOptionalMessage<Live_PreviousInputs>;
/**
* | output |
* | --- |
* | "Retry" |
*
*/
export const live_retry: __ParaglideOptionalMessage<Live_RetryInputs>;
/**
* | output |
* | --- |
* | "Live student roster" |
*
*/
export const live_roster_title: __ParaglideOptionalMessage<Live_Roster_TitleInputs>;
/**
* | output |
* | --- |
* | "Search students" |
*
*/
export const live_search: __ParaglideOptionalMessage<Live_SearchInputs>;
/**
* | output |
* | --- |
* | "Your session has expired. Sign in again to view the student roster." |
*
*/
export const live_session_expired: __ParaglideOptionalMessage<Live_Session_ExpiredInputs>;
/**
* | output |
* | --- |
* | "No turns yet" |
*
*/
export const live_slot_no_utterance: __ParaglideOptionalMessage<Live_Slot_No_UtteranceInputs>;
/**
* | output |
* | --- |
* | "Open dialogue" |
*
*/
export const live_slot_open: __ParaglideOptionalMessage<Live_Slot_OpenInputs>;
/**
* | output |
* | --- |
* | "Open the dialogue for {name}" |
*
*/
export const live_slot_open_named: __ParaglideMessage<Live_Slot_Open_NamedInputs>;
/**
* | output |
* | --- |
* | "{n} rounds" |
*
*/
export const live_slot_rounds: __ParaglideMessage<Live_Slot_RoundsInputs>;
/**
* | output |
* | --- |
* | "Limit of {max} reached" |
*
*/
export const live_slots_cap: __ParaglideMessage<Live_Slots_CapInputs>;
/**
* | output |
* | --- |
* | "After adding: {n} student analyses in the report" |
*
*/
export const live_slots_cost: __ParaglideMessage<Live_Slots_CostInputs>;
/**
* | output |
* | --- |
* | "How many to add" |
*
*/
export const live_slots_count: __ParaglideOptionalMessage<Live_Slots_CountInputs>;
/**
* | output |
* | --- |
* | "Enter a whole number from 1 to {max}" |
*
*/
export const live_slots_count_invalid: __ParaglideMessage<Live_Slots_Count_InvalidInputs>;
/**
* | output |
* | --- |
* | "Add test dialogues" |
*
*/
export const live_slots_create: __ParaglideOptionalMessage<Live_Slots_CreateInputs>;
/**
* | output |
* | --- |
* | "No test dialogues yet. Add one, then open its window." |
*
*/
export const live_slots_empty: __ParaglideOptionalMessage<Live_Slots_EmptyInputs>;
/**
* | output |
* | --- |
* | "One fewer" |
*
*/
export const live_slots_fewer: __ParaglideOptionalMessage<Live_Slots_FewerInputs>;
/**
* | output |
* | --- |
* | "The activity has ended; no more test dialogues can be added. The report is generated as usual." |
*
*/
export const live_slots_finished: __ParaglideOptionalMessage<Live_Slots_FinishedInputs>;
/**
* | output |
* | --- |
* | "One more" |
*
*/
export const live_slots_more: __ParaglideOptionalMessage<Live_Slots_MoreInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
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
export type Live_New_FlagsInputs = { n: NonNullable<unknown> };
export type Live_NextInputs = {};
export type Live_No_MatchesInputs = {};
export type Live_NoteInputs = {};
export type Live_OfflineInputs = { time: NonNullable<unknown> };
export type Live_PageInputs = { page: NonNullable<unknown>, total: NonNullable<unknown> };
export type Live_PaginationInputs = {};
export type Live_PreviousInputs = {};
export type Live_RetryInputs = {};
export type Live_Roster_TitleInputs = {};
export type Live_SearchInputs = {};
export type Live_Session_ExpiredInputs = {};
export type Live_Slot_No_UtteranceInputs = {};
export type Live_Slot_OpenInputs = {};
export type Live_Slot_Open_NamedInputs = { name: NonNullable<unknown> };
export type Live_Slot_RoundsInputs = { n: NonNullable<unknown> };
export type Live_Slots_CapInputs = { max: NonNullable<unknown> };
export type Live_Slots_CostInputs = { n: NonNullable<unknown> };
export type Live_Slots_CountInputs = {};
export type Live_Slots_Count_InvalidInputs = { max: NonNullable<unknown> };
export type Live_Slots_CreateInputs = {};
export type Live_Slots_EmptyInputs = {};
export type Live_Slots_FewerInputs = {};
export type Live_Slots_FinishedInputs = {};
export type Live_Slots_MoreInputs = {};
