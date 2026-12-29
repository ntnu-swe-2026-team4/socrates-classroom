import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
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
* | "Make admin" |
*
*/
export const admin_promote: __ParaglideOptionalMessage<Admin_PromoteInputs>;
/**
* | output |
* | --- |
* | "They can manage every account, provider key, and platform setting." |
*
*/
export const admin_promote_body: __ParaglideOptionalMessage<Admin_Promote_BodyInputs>;
/**
* | output |
* | --- |
* | "Restore the account before making it an admin." |
*
*/
export const admin_promote_disabled: __ParaglideOptionalMessage<Admin_Promote_DisabledInputs>;
/**
* | output |
* | --- |
* | "Make {name} an admin" |
*
*/
export const admin_promote_label: __ParaglideMessage<Admin_Promote_LabelInputs>;
/**
* | output |
* | --- |
* | "Make “{name}” an admin?" |
*
*/
export const admin_promote_title: __ParaglideMessage<Admin_Promote_TitleInputs>;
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
* | "No accounts match." |
*
*/
export const admin_search_empty: __ParaglideOptionalMessage<Admin_Search_EmptyInputs>;
/**
* | output |
* | --- |
* | "Search accounts" |
*
*/
export const admin_search_users: __ParaglideOptionalMessage<Admin_Search_UsersInputs>;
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
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Admin_EnableInputs = {};
export type Admin_EyebrowInputs = {};
export type Admin_List_TitleInputs = {};
export type Admin_PromoteInputs = {};
export type Admin_Promote_BodyInputs = {};
export type Admin_Promote_DisabledInputs = {};
export type Admin_Promote_LabelInputs = { name: NonNullable<unknown> };
export type Admin_Promote_TitleInputs = { name: NonNullable<unknown> };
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
export type Admin_Search_EmptyInputs = {};
export type Admin_Search_UsersInputs = {};
export type Admin_Stat_ClassroomsInputs = {};
export type Admin_Stat_RunningInputs = {};
export type Admin_Stat_UsersInputs = {};
