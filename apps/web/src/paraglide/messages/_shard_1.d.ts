import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "Disable" |
*
*/
export const admin_disable: __ParaglideOptionalMessage<Admin_DisableInputs>;
/**
* | output |
* | --- |
* | "They are signed out at once and cannot sign in again. Their data is kept and the account can be restored later." |
*
*/
export const admin_disable_body: __ParaglideOptionalMessage<Admin_Disable_BodyInputs>;
/**
* | output |
* | --- |
* | "Disable the account of “{name}”?" |
*
*/
export const admin_disable_title: __ParaglideMessage<Admin_Disable_TitleInputs>;
/**
* | output |
* | --- |
* | "Restore" |
*
*/
export const admin_enable: __ParaglideOptionalMessage<Admin_EnableInputs>;
/**
* | output |
* | --- |
* | "Administration" |
*
*/
export const admin_eyebrow: __ParaglideOptionalMessage<Admin_EyebrowInputs>;
/**
* | output |
* | --- |
* | "All accounts" |
*
*/
export const admin_list_title: __ParaglideOptionalMessage<Admin_List_TitleInputs>;
/**
* | output |
* | --- |
* | "Add key" |
*
*/
export const admin_providers_add: __ParaglideOptionalMessage<Admin_Providers_AddInputs>;
/**
* | output |
* | --- |
* | "The build-time fallback chain; changes go through a providers.config.yaml PR." |
*
*/
export const admin_providers_chain_desc: __ParaglideOptionalMessage<Admin_Providers_Chain_DescInputs>;
/**
* | output |
* | --- |
* | "concurrency {concurrency} · priority {priority}" |
*
*/
export const admin_providers_chain_member: __ParaglideMessage<Admin_Providers_Chain_MemberInputs>;
/**
* | output |
* | --- |
* | "YAML platform chain (read-only)" |
*
*/
export const admin_providers_chain_title: __ParaglideOptionalMessage<Admin_Providers_Chain_TitleInputs>;
/**
* | output |
* | --- |
* | "This provider already has an admin key." |
*
*/
export const admin_providers_conflict: __ParaglideOptionalMessage<Admin_Providers_ConflictInputs>;
/**
* | output |
* | --- |
* | "Delete" |
*
*/
export const admin_providers_delete: __ParaglideOptionalMessage<Admin_Providers_DeleteInputs>;
/**
* | output |
* | --- |
* | "Its members leave the chain immediately; usage records are kept." |
*
*/
export const admin_providers_delete_body: __ParaglideOptionalMessage<Admin_Providers_Delete_BodyInputs>;
/**
* | output |
* | --- |
* | "Delete the {provider} admin key?" |
*
*/
export const admin_providers_delete_title: __ParaglideMessage<Admin_Providers_Delete_TitleInputs>;
/**
* | output |
* | --- |
* | "Key (stored encrypted; only the last four show afterwards)" |
*
*/
export const admin_providers_key: __ParaglideOptionalMessage<Admin_Providers_KeyInputs>;
/**
* | output |
* | --- |
* | "This month {cost} / {tokens} tokens" |
*
*/
export const admin_providers_month_usage: __ParaglideMessage<Admin_Providers_Month_UsageInputs>;
/**
* | output |
* | --- |
* | "Runtime keyed members of the platform pool: add keys, set quotas, and approve ZDR — no deploy needed." |
*
*/
export const admin_providers_pool_desc: __ParaglideOptionalMessage<Admin_Providers_Pool_DescInputs>;
/**
* | output |
* | --- |
* | "No admin keys yet." |
*
*/
export const admin_providers_pool_empty: __ParaglideOptionalMessage<Admin_Providers_Pool_EmptyInputs>;
/**
* | output |
* | --- |
* | "Platform pool admin keys" |
*
*/
export const admin_providers_pool_title: __ParaglideOptionalMessage<Admin_Providers_Pool_TitleInputs>;
/**
* | output |
* | --- |
* | "Quota {n} USD" |
*
*/
export const admin_providers_quota: __ParaglideMessage<Admin_Providers_QuotaInputs>;
/**
* | output |
* | --- |
* | "Quota {n}%" |
*
*/
export const admin_providers_quota_level: __ParaglideMessage<Admin_Providers_Quota_LevelInputs>;
/**
* | output |
* | --- |
* | "Quota USD (optional)" |
*
*/
export const admin_providers_quota_optional: __ParaglideOptionalMessage<Admin_Providers_Quota_OptionalInputs>;
/**
* | output |
* | --- |
* | "Every account's own keys: usage, quota watermark, and managed suspension (a suspended member leaves that teacher's chain; the teacher still sees the setting)." |
*
*/
export const admin_providers_teacher_desc: __ParaglideOptionalMessage<Admin_Providers_Teacher_DescInputs>;
/**
* | output |
* | --- |
* | "Suspend" |
*
*/
export const admin_providers_teacher_disable: __ParaglideOptionalMessage<Admin_Providers_Teacher_DisableInputs>;
/**
* | output |
* | --- |
* | "The member leaves this teacher's chain immediately; the setting is kept and can be restored." |
*
*/
export const admin_providers_teacher_disable_body: __ParaglideOptionalMessage<Admin_Providers_Teacher_Disable_BodyInputs>;
/**
* | output |
* | --- |
* | "Suspend {name}'s {provider} key?" |
*
*/
export const admin_providers_teacher_disable_title: __ParaglideMessage<Admin_Providers_Teacher_Disable_TitleInputs>;
/**
* | output |
* | --- |
* | "Suspended" |
*
*/
export const admin_providers_teacher_disabled: __ParaglideOptionalMessage<Admin_Providers_Teacher_DisabledInputs>;
/**
* | output |
* | --- |
* | "No teacher has set a key yet." |
*
*/
export const admin_providers_teacher_empty: __ParaglideOptionalMessage<Admin_Providers_Teacher_EmptyInputs>;
/**
* | output |
* | --- |
* | "Restore" |
*
*/
export const admin_providers_teacher_enable: __ParaglideOptionalMessage<Admin_Providers_Teacher_EnableInputs>;
/**
* | output |
* | --- |
* | "The member rejoins this teacher's chain." |
*
*/
export const admin_providers_teacher_enable_body: __ParaglideOptionalMessage<Admin_Providers_Teacher_Enable_BodyInputs>;
/**
* | output |
* | --- |
* | "Restore {name}'s {provider} key?" |
*
*/
export const admin_providers_teacher_enable_title: __ParaglideMessage<Admin_Providers_Teacher_Enable_TitleInputs>;
/**
* | output |
* | --- |
* | "Teacher keys survey" |
*
*/
export const admin_providers_teacher_title: __ParaglideOptionalMessage<Admin_Providers_Teacher_TitleInputs>;
/**
* | output |
* | --- |
* | "Approve ZDR" |
*
*/
export const admin_providers_zdr_approve: __ParaglideOptionalMessage<Admin_Providers_Zdr_ApproveInputs>;
/**
* | output |
* | --- |
* | "ZDR approved" |
*
*/
export const admin_providers_zdr_approved: __ParaglideOptionalMessage<Admin_Providers_Zdr_ApprovedInputs>;
/**
* | output |
* | --- |
* | "Paste the official data-retention page; the member joins the provider chain only after approval." |
*
*/
export const admin_providers_zdr_desc: __ParaglideOptionalMessage<Admin_Providers_Zdr_DescInputs>;
/**
* | output |
* | --- |
* | "Student traffic only rides fresh, ZDR-verified platform members; unapproved or stale keys serve nothing." |
*
*/
export const admin_providers_zdr_note: __ParaglideOptionalMessage<Admin_Providers_Zdr_NoteInputs>;
/**
* | output |
* | --- |
* | "Official retention statement URL" |
*
*/
export const admin_providers_zdr_source: __ParaglideOptionalMessage<Admin_Providers_Zdr_SourceInputs>;
/**
* | output |
* | --- |
* | "ZDR verification stale" |
*
*/
export const admin_providers_zdr_stale: __ParaglideOptionalMessage<Admin_Providers_Zdr_StaleInputs>;
/**
* | output |
* | --- |
* | "Approve ZDR for {provider}" |
*
*/
export const admin_providers_zdr_title: __ParaglideMessage<Admin_Providers_Zdr_TitleInputs>;
/**
* | output |
* | --- |
* | "ZDR unverified" |
*
*/
export const admin_providers_zdr_unverified: __ParaglideOptionalMessage<Admin_Providers_Zdr_UnverifiedInputs>;
/**
* | output |
* | --- |
* | "Verified on {date}" |
*
*/
export const admin_providers_zdr_verified: __ParaglideMessage<Admin_Providers_Zdr_VerifiedInputs>;
/**
* | output |
* | --- |
* | "Classrooms" |
*
*/
export const admin_stat_classrooms: __ParaglideOptionalMessage<Admin_Stat_ClassroomsInputs>;
/**
* | output |
* | --- |
* | "Activities running" |
*
*/
export const admin_stat_running: __ParaglideOptionalMessage<Admin_Stat_RunningInputs>;
/**
* | output |
* | --- |
* | "Registered accounts" |
*
*/
export const admin_stat_users: __ParaglideOptionalMessage<Admin_Stat_UsersInputs>;
/**
* | output |
* | --- |
* | "Audit log" |
*
*/
export const admin_tab_audit: __ParaglideOptionalMessage<Admin_Tab_AuditInputs>;
/**
* | output |
* | --- |
* | "Notices" |
*
*/
export const admin_tab_notify: __ParaglideOptionalMessage<Admin_Tab_NotifyInputs>;
/**
* | output |
* | --- |
* | "Overview" |
*
*/
export const admin_tab_overview: __ParaglideOptionalMessage<Admin_Tab_OverviewInputs>;
/**
* | output |
* | --- |
* | "Providers" |
*
*/
export const admin_tab_providers: __ParaglideOptionalMessage<Admin_Tab_ProvidersInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Admin_DisableInputs = {};
export type Admin_Disable_BodyInputs = {};
export type Admin_Disable_TitleInputs = { name: NonNullable<unknown> };
export type Admin_EnableInputs = {};
export type Admin_EyebrowInputs = {};
export type Admin_List_TitleInputs = {};
export type Admin_Providers_AddInputs = {};
export type Admin_Providers_Chain_DescInputs = {};
export type Admin_Providers_Chain_MemberInputs = { concurrency: NonNullable<unknown>, priority: NonNullable<unknown> };
export type Admin_Providers_Chain_TitleInputs = {};
export type Admin_Providers_ConflictInputs = {};
export type Admin_Providers_DeleteInputs = {};
export type Admin_Providers_Delete_BodyInputs = {};
export type Admin_Providers_Delete_TitleInputs = { provider: NonNullable<unknown> };
export type Admin_Providers_KeyInputs = {};
export type Admin_Providers_Month_UsageInputs = { cost: NonNullable<unknown>, tokens: NonNullable<unknown> };
export type Admin_Providers_Pool_DescInputs = {};
export type Admin_Providers_Pool_EmptyInputs = {};
export type Admin_Providers_Pool_TitleInputs = {};
export type Admin_Providers_QuotaInputs = { n: NonNullable<unknown> };
export type Admin_Providers_Quota_LevelInputs = { n: NonNullable<unknown> };
export type Admin_Providers_Quota_OptionalInputs = {};
export type Admin_Providers_Teacher_DescInputs = {};
export type Admin_Providers_Teacher_DisableInputs = {};
export type Admin_Providers_Teacher_Disable_BodyInputs = {};
export type Admin_Providers_Teacher_Disable_TitleInputs = { name: NonNullable<unknown>, provider: NonNullable<unknown> };
export type Admin_Providers_Teacher_DisabledInputs = {};
export type Admin_Providers_Teacher_EmptyInputs = {};
export type Admin_Providers_Teacher_EnableInputs = {};
export type Admin_Providers_Teacher_Enable_BodyInputs = {};
export type Admin_Providers_Teacher_Enable_TitleInputs = { name: NonNullable<unknown>, provider: NonNullable<unknown> };
export type Admin_Providers_Teacher_TitleInputs = {};
export type Admin_Providers_Zdr_ApproveInputs = {};
export type Admin_Providers_Zdr_ApprovedInputs = {};
export type Admin_Providers_Zdr_DescInputs = {};
export type Admin_Providers_Zdr_NoteInputs = {};
export type Admin_Providers_Zdr_SourceInputs = {};
export type Admin_Providers_Zdr_StaleInputs = {};
export type Admin_Providers_Zdr_TitleInputs = { provider: NonNullable<unknown> };
export type Admin_Providers_Zdr_UnverifiedInputs = {};
export type Admin_Providers_Zdr_VerifiedInputs = { date: NonNullable<unknown> };
export type Admin_Stat_ClassroomsInputs = {};
export type Admin_Stat_RunningInputs = {};
export type Admin_Stat_UsersInputs = {};
export type Admin_Tab_AuditInputs = {};
export type Admin_Tab_NotifyInputs = {};
export type Admin_Tab_OverviewInputs = {};
export type Admin_Tab_ProvidersInputs = {};
