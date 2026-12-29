import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "AI routing is healthy; no provider is cooling down." |
*
*/
export const health_ledger_healthy: __ParaglideOptionalMessage<Health_Ledger_HealthyInputs>;
/**
* | output |
* | --- |
* | "AI provider routing" |
*
*/
export const health_ledger_title: __ParaglideOptionalMessage<Health_Ledger_TitleInputs>;
/**
* | output |
* | --- |
* | "Loading…" |
*
*/
export const health_loading: __ParaglideOptionalMessage<Health_LoadingInputs>;
/**
* | output |
* | --- |
* | "System health" |
*
*/
export const health_panel_title: __ParaglideOptionalMessage<Health_Panel_TitleInputs>;
/**
* | output |
* | --- |
* | "Retry" |
*
*/
export const health_retry: __ParaglideOptionalMessage<Health_RetryInputs>;
/**
* | output |
* | --- |
* | "The AI service is temporarily busy; it will recover on its own." |
*
*/
export const health_state_cooldown: __ParaglideOptionalMessage<Health_State_CooldownInputs>;
/**
* | output |
* | --- |
* | "Serving normally" |
*
*/
export const health_state_ready: __ParaglideOptionalMessage<Health_State_ReadyInputs>;
/**
* | output |
* | --- |
* | "Storage is near the D1 limit; writes will soon fail. Clean up or shard now." |
*
*/
export const health_storage_critical: __ParaglideOptionalMessage<Health_Storage_CriticalInputs>;
/**
* | output |
* | --- |
* | "Plenty of headroom." |
*
*/
export const health_storage_ok: __ParaglideOptionalMessage<Health_Storage_OkInputs>;
/**
* | output |
* | --- |
* | "Database storage (D1)" |
*
*/
export const health_storage_title: __ParaglideOptionalMessage<Health_Storage_TitleInputs>;
/**
* | output |
* | --- |
* | "Database size is temporarily unreadable." |
*
*/
export const health_storage_unknown: __ParaglideOptionalMessage<Health_Storage_UnknownInputs>;
/**
* | output |
* | --- |
* | "{used} of {limit} used ({percent})" |
*
*/
export const health_storage_usage: __ParaglideMessage<Health_Storage_UsageInputs>;
/**
* | output |
* | --- |
* | "Storage is filling up; start planning data cleanup or sharding." |
*
*/
export const health_storage_warning: __ParaglideOptionalMessage<Health_Storage_WarningInputs>;
/**
* | output |
* | --- |
* | "Join with a code" |
*
*/
export const hero_chip_join: __ParaglideOptionalMessage<Hero_Chip_JoinInputs>;
/**
* | output |
* | --- |
* | "All →" |
*
*/
export const home_all: __ParaglideOptionalMessage<Home_AllInputs>;
/**
* | output |
* | --- |
* | "Classroom activity" |
*
*/
export const home_classroom_feed: __ParaglideOptionalMessage<Home_Classroom_FeedInputs>;
/**
* | output |
* | --- |
* | "Continue →" |
*
*/
export const home_continue: __ParaglideOptionalMessage<Home_ContinueInputs>;
/**
* | output |
* | --- |
* | "Enter the classroom" |
*
*/
export const home_enter_classroom: __ParaglideOptionalMessage<Home_Enter_ClassroomInputs>;
/**
* | output |
* | --- |
* | "Welcome back" |
*
*/
export const home_eyebrow: __ParaglideOptionalMessage<Home_EyebrowInputs>;
/**
* | output |
* | --- |
* | "Go to Ask" |
*
*/
export const home_go_chat: __ParaglideOptionalMessage<Home_Go_ChatInputs>;
/**
* | output |
* | --- |
* | "Go to classrooms" |
*
*/
export const home_go_classrooms: __ParaglideOptionalMessage<Home_Go_ClassroomsInputs>;
/**
* | output |
* | --- |
* | "{greeting}, {name}" |
*
*/
export const home_greeting: __ParaglideMessage<Home_GreetingInputs>;
/**
* | output |
* | --- |
* | "Manage classrooms" |
*
*/
export const home_manage_classrooms: __ParaglideOptionalMessage<Home_Manage_ClassroomsInputs>;
/**
* | output |
* | --- |
* | "Open a new classroom" |
*
*/
export const home_open_classroom: __ParaglideOptionalMessage<Home_Open_ClassroomInputs>;
/**
* | output |
* | --- |
* | "Type a question you want to think through…" |
*
*/
export const home_placeholder: __ParaglideOptionalMessage<Home_PlaceholderInputs>;
/**
* | output |
* | --- |
* | "What would you like to question today?" |
*
*/
export const home_question: __ParaglideOptionalMessage<Home_QuestionInputs>;
/**
* | output |
* | --- |
* | "The unexamined life is not worth living." |
*
*/
export const home_quote: __ParaglideOptionalMessage<Home_QuoteInputs>;
/**
* | output |
* | --- |
* | "Recent chats" |
*
*/
export const home_recent_chats: __ParaglideOptionalMessage<Home_Recent_ChatsInputs>;
/**
* | output |
* | --- |
* | "Pick up where you left off" |
*
*/
export const home_resume: __ParaglideOptionalMessage<Home_ResumeInputs>;
/**
* | output |
* | --- |
* | "Start" |
*
*/
export const home_start: __ParaglideOptionalMessage<Home_StartInputs>;
/**
* | output |
* | --- |
* | "Chats" |
*
*/
export const home_stat_chats: __ParaglideOptionalMessage<Home_Stat_ChatsInputs>;
/**
* | output |
* | --- |
* | "Classrooms" |
*
*/
export const home_stat_classrooms: __ParaglideOptionalMessage<Home_Stat_ClassroomsInputs>;
/**
* | output |
* | --- |
* | "{n} discussions running" |
*
*/
export const home_stat_running: __ParaglideMessage<Home_Stat_RunningInputs>;
/**
* | output |
* | --- |
* | "{n} students in total" |
*
*/
export const home_stat_students: __ParaglideMessage<Home_Stat_StudentsInputs>;
/**
* | output |
* | --- |
* | "Link" |
*
*/
export const identity_bind: __ParaglideOptionalMessage<Identity_BindInputs>;
/**
* | output |
* | --- |
* | "We will send a verification email. Open its link within {minutes} minutes to finish linking; your linked third-party sign-in keeps working." |
*
*/
export const identity_bind_email_hint: __ParaglideMessage<Identity_Bind_Email_HintInputs>;
/**
* | output |
* | --- |
* | "Link email" |
*
*/
export const identity_bind_email_submit: __ParaglideOptionalMessage<Identity_Bind_Email_SubmitInputs>;
/**
* | output |
* | --- |
* | "Add email and password" |
*
*/
export const identity_bind_email_title: __ParaglideOptionalMessage<Identity_Bind_Email_TitleInputs>;
/**
* | output |
* | --- |
* | "Cancel linking" |
*
*/
export const identity_bind_pending_cancel: __ParaglideOptionalMessage<Identity_Bind_Pending_CancelInputs>;
/**
* | output |
* | --- |
* | "We sent a verification link to {email}. Open it within {minutes} minutes to finish linking; until then the address does not belong to your account." |
*
*/
export const identity_bind_pending_hint: __ParaglideMessage<Identity_Bind_Pending_HintInputs>;
/**
* | output |
* | --- |
* | "Email awaiting verification" |
*
*/
export const identity_bind_pending_title: __ParaglideOptionalMessage<Identity_Bind_Pending_TitleInputs>;
/**
* | output |
* | --- |
* | "Cancel" |
*
*/
export const identity_cancel: __ParaglideOptionalMessage<Identity_CancelInputs>;
/**
* | output |
* | --- |
* | "Change" |
*
*/
export const identity_change: __ParaglideOptionalMessage<Identity_ChangeInputs>;
/**
* | output |
* | --- |
* | "The new address receives a verification email; until it is confirmed, sign-in and password recovery on the current address keep working." |
*
*/
export const identity_change_hint: __ParaglideOptionalMessage<Identity_Change_HintInputs>;
/**
* | output |
* | --- |
* | "Verification email sent. The change takes effect once the link in the new inbox is opened." |
*
*/
export const identity_change_sent: __ParaglideOptionalMessage<Identity_Change_SentInputs>;
/**
* | output |
* | --- |
* | "Send verification email" |
*
*/
export const identity_change_submit: __ParaglideOptionalMessage<Identity_Change_SubmitInputs>;
/**
* | output |
* | --- |
* | "Change sign-in email" |
*
*/
export const identity_change_title: __ParaglideOptionalMessage<Identity_Change_TitleInputs>;
/**
* | output |
* | --- |
* | "An account can have several sign-in methods, but at least one must remain. You confirm your identity again before linking or removing one." |
*
*/
export const identity_desc: __ParaglideOptionalMessage<Identity_DescInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Health_Ledger_HealthyInputs = {};
export type Health_Ledger_TitleInputs = {};
export type Health_LoadingInputs = {};
export type Health_Panel_TitleInputs = {};
export type Health_RetryInputs = {};
export type Health_State_CooldownInputs = {};
export type Health_State_ReadyInputs = {};
export type Health_Storage_CriticalInputs = {};
export type Health_Storage_OkInputs = {};
export type Health_Storage_TitleInputs = {};
export type Health_Storage_UnknownInputs = {};
export type Health_Storage_UsageInputs = { used: NonNullable<unknown>, limit: NonNullable<unknown>, percent: NonNullable<unknown> };
export type Health_Storage_WarningInputs = {};
export type Hero_Chip_JoinInputs = {};
export type Home_AllInputs = {};
export type Home_Classroom_FeedInputs = {};
export type Home_ContinueInputs = {};
export type Home_Enter_ClassroomInputs = {};
export type Home_EyebrowInputs = {};
export type Home_Go_ChatInputs = {};
export type Home_Go_ClassroomsInputs = {};
export type Home_GreetingInputs = { greeting: NonNullable<unknown>, name: NonNullable<unknown> };
export type Home_Manage_ClassroomsInputs = {};
export type Home_Open_ClassroomInputs = {};
export type Home_PlaceholderInputs = {};
export type Home_QuestionInputs = {};
export type Home_QuoteInputs = {};
export type Home_Recent_ChatsInputs = {};
export type Home_ResumeInputs = {};
export type Home_StartInputs = {};
export type Home_Stat_ChatsInputs = {};
export type Home_Stat_ClassroomsInputs = {};
export type Home_Stat_RunningInputs = { n: NonNullable<unknown> };
export type Home_Stat_StudentsInputs = { n: NonNullable<unknown> };
export type Identity_BindInputs = {};
export type Identity_Bind_Email_HintInputs = { minutes: NonNullable<unknown> };
export type Identity_Bind_Email_SubmitInputs = {};
export type Identity_Bind_Email_TitleInputs = {};
export type Identity_Bind_Pending_CancelInputs = {};
export type Identity_Bind_Pending_HintInputs = { email: NonNullable<unknown>, minutes: NonNullable<unknown> };
export type Identity_Bind_Pending_TitleInputs = {};
export type Identity_CancelInputs = {};
export type Identity_ChangeInputs = {};
export type Identity_Change_HintInputs = {};
export type Identity_Change_SentInputs = {};
export type Identity_Change_SubmitInputs = {};
export type Identity_Change_TitleInputs = {};
export type Identity_DescInputs = {};
