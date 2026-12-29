import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "Sign out" |
*
*/
export const account_logout: __ParaglideOptionalMessage<Account_LogoutInputs>;
/**
* | output |
* | --- |
* | "Teachers and classmates see this name in classrooms." |
*
*/
export const account_name_hint: __ParaglideOptionalMessage<Account_Name_HintInputs>;
/**
* | output |
* | --- |
* | "Signed in as" |
*
*/
export const account_role: __ParaglideOptionalMessage<Account_RoleInputs>;
/**
* | output |
* | --- |
* | "Account" |
*
*/
export const account_title: __ParaglideOptionalMessage<Account_TitleInputs>;
/**
* | output |
* | --- |
* | "Students enter this activity code or scan the QR code to enter this exact activity. It stops working as soon as the activity finishes." |
*
*/
export const activity_code_hint: __ParaglideOptionalMessage<Activity_Code_HintInputs>;
/**
* | output |
* | --- |
* | "Activity invite code" |
*
*/
export const activity_code_title: __ParaglideOptionalMessage<Activity_Code_TitleInputs>;
/**
* | output |
* | --- |
* | "Idle threshold: {minutes} min" |
*
*/
export const activity_idle_timeout_current: __ParaglideMessage<Activity_Idle_Timeout_CurrentInputs>;
/**
* | output |
* | --- |
* | "Defaults to 5 minutes; enter a whole number from 1 to 120." |
*
*/
export const activity_idle_timeout_hint: __ParaglideOptionalMessage<Activity_Idle_Timeout_HintInputs>;
/**
* | output |
* | --- |
* | "Enter a whole number from 1 to 120." |
*
*/
export const activity_idle_timeout_invalid: __ParaglideOptionalMessage<Activity_Idle_Timeout_InvalidInputs>;
/**
* | output |
* | --- |
* | "Student idle threshold (minutes)" |
*
*/
export const activity_idle_timeout_label: __ParaglideOptionalMessage<Activity_Idle_Timeout_LabelInputs>;
/**
* | output |
* | --- |
* | "Save threshold" |
*
*/
export const activity_idle_timeout_save: __ParaglideOptionalMessage<Activity_Idle_Timeout_SaveInputs>;
/**
* | output |
* | --- |
* | "Idle threshold saved" |
*
*/
export const activity_idle_timeout_saved: __ParaglideOptionalMessage<Activity_Idle_Timeout_SavedInputs>;
/**
* | output |
* | --- |
* | "Actor" |
*
*/
export const admin_audit_actor: __ParaglideOptionalMessage<Admin_Audit_ActorInputs>;
/**
* | output |
* | --- |
* | "account deleted" |
*
*/
export const admin_audit_actor_removed: __ParaglideOptionalMessage<Admin_Audit_Actor_RemovedInputs>;
/**
* | output |
* | --- |
* | "After" |
*
*/
export const admin_audit_after: __ParaglideOptionalMessage<Admin_Audit_AfterInputs>;
/**
* | output |
* | --- |
* | "Apply filters" |
*
*/
export const admin_audit_apply: __ParaglideOptionalMessage<Admin_Audit_ApplyInputs>;
/**
* | output |
* | --- |
* | "Before" |
*
*/
export const admin_audit_before: __ParaglideOptionalMessage<Admin_Audit_BeforeInputs>;
/**
* | output |
* | --- |
* | "Clear" |
*
*/
export const admin_audit_clear: __ParaglideOptionalMessage<Admin_Audit_ClearInputs>;
/**
* | output |
* | --- |
* | "Change summary" |
*
*/
export const admin_audit_diff: __ParaglideOptionalMessage<Admin_Audit_DiffInputs>;
/**
* | output |
* | --- |
* | "No actions match the filters." |
*
*/
export const admin_audit_empty: __ParaglideOptionalMessage<Admin_Audit_EmptyInputs>;
/**
* | output |
* | --- |
* | "Load more" |
*
*/
export const admin_audit_load_more: __ParaglideOptionalMessage<Admin_Audit_Load_MoreInputs>;
/**
* | output |
* | --- |
* | "Since" |
*
*/
export const admin_audit_since: __ParaglideOptionalMessage<Admin_Audit_SinceInputs>;
/**
* | output |
* | --- |
* | "Target (prefix match)" |
*
*/
export const admin_audit_target: __ParaglideOptionalMessage<Admin_Audit_TargetInputs>;
/**
* | output |
* | --- |
* | "Until" |
*
*/
export const admin_audit_until: __ParaglideOptionalMessage<Admin_Audit_UntilInputs>;
/**
* | output |
* | --- |
* | "Admin" |
*
*/
export const admin_badge_admin: __ParaglideOptionalMessage<Admin_Badge_AdminInputs>;
/**
* | output |
* | --- |
* | "Disabled" |
*
*/
export const admin_badge_disabled: __ParaglideOptionalMessage<Admin_Badge_DisabledInputs>;
/**
* | output |
* | --- |
* | "This email is already in use" |
*
*/
export const admin_bulk_conflict: __ParaglideOptionalMessage<Admin_Bulk_ConflictInputs>;
/**
* | output |
* | --- |
* | "Paste CSV, one account per line: name,email (optional third column for a custom password, 15–128 characters). Omitted passwords are generated as temporary pa..." |
*
*/
export const admin_bulk_desc: __ParaglideOptionalMessage<Admin_Bulk_DescInputs>;
/**
* | output |
* | --- |
* | "{created} created, {failed} failed." |
*
*/
export const admin_bulk_done: __ParaglideMessage<Admin_Bulk_DoneInputs>;
/**
* | output |
* | --- |
* | "No rows to create." |
*
*/
export const admin_bulk_empty: __ParaglideOptionalMessage<Admin_Bulk_EmptyInputs>;
/**
* | output |
* | --- |
* | "Could not create this account" |
*
*/
export const admin_bulk_error: __ParaglideOptionalMessage<Admin_Bulk_ErrorInputs>;
/**
* | output |
* | --- |
* | "Line {line}" |
*
*/
export const admin_bulk_failed_line: __ParaglideMessage<Admin_Bulk_Failed_LineInputs>;
/**
* | output |
* | --- |
* | "Failed to create:" |
*
*/
export const admin_bulk_failed_rows: __ParaglideOptionalMessage<Admin_Bulk_Failed_RowsInputs>;
/**
* | output |
* | --- |
* | "Invalid line(s): {lines}." |
*
*/
export const admin_bulk_invalid: __ParaglideMessage<Admin_Bulk_InvalidInputs>;
/**
* | output |
* | --- |
* | "Create {count} accounts" |
*
*/
export const admin_bulk_submit: __ParaglideMessage<Admin_Bulk_SubmitInputs>;
/**
* | output |
* | --- |
* | "Temporary password" |
*
*/
export const admin_bulk_temp_password: __ParaglideOptionalMessage<Admin_Bulk_Temp_PasswordInputs>;
/**
* | output |
* | --- |
* | "Temporary password:" |
*
*/
export const admin_bulk_temp_password_colon: __ParaglideOptionalMessage<Admin_Bulk_Temp_Password_ColonInputs>;
/**
* | output |
* | --- |
* | "Bulk create accounts" |
*
*/
export const admin_bulk_title: __ParaglideOptionalMessage<Admin_Bulk_TitleInputs>;
/**
* | output |
* | --- |
* | "Up to {max} rows at a time." |
*
*/
export const admin_bulk_too_many: __ParaglideMessage<Admin_Bulk_Too_ManyInputs>;
/**
* | output |
* | --- |
* | "Create a sign-in account for someone. The initial password needs 15–128 characters; pass it on yourself." |
*
*/
export const admin_create_desc: __ParaglideOptionalMessage<Admin_Create_DescInputs>;
/**
* | output |
* | --- |
* | "Created {name}" |
*
*/
export const admin_create_done: __ParaglideMessage<Admin_Create_DoneInputs>;
/**
* | output |
* | --- |
* | "Email" |
*
*/
export const admin_create_email: __ParaglideOptionalMessage<Admin_Create_EmailInputs>;
/**
* | output |
* | --- |
* | "Could not create the account: this email may already be in use." |
*
*/
export const admin_create_failed: __ParaglideOptionalMessage<Admin_Create_FailedInputs>;
/**
* | output |
* | --- |
* | "Name" |
*
*/
export const admin_create_name: __ParaglideOptionalMessage<Admin_Create_NameInputs>;
/**
* | output |
* | --- |
* | "Initial password" |
*
*/
export const admin_create_password: __ParaglideOptionalMessage<Admin_Create_PasswordInputs>;
/**
* | output |
* | --- |
* | "Create" |
*
*/
export const admin_create_submit: __ParaglideOptionalMessage<Admin_Create_SubmitInputs>;
/**
* | output |
* | --- |
* | "Create an account" |
*
*/
export const admin_create_title: __ParaglideOptionalMessage<Admin_Create_TitleInputs>;
/**
* | output |
* | --- |
* | "Created {date}" |
*
*/
export const admin_created_at: __ParaglideMessage<Admin_Created_AtInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Account_LogoutInputs = {};
export type Account_Name_HintInputs = {};
export type Account_RoleInputs = {};
export type Account_TitleInputs = {};
export type Activity_Code_HintInputs = {};
export type Activity_Code_TitleInputs = {};
export type Activity_Idle_Timeout_CurrentInputs = { minutes: NonNullable<unknown> };
export type Activity_Idle_Timeout_HintInputs = {};
export type Activity_Idle_Timeout_InvalidInputs = {};
export type Activity_Idle_Timeout_LabelInputs = {};
export type Activity_Idle_Timeout_SaveInputs = {};
export type Activity_Idle_Timeout_SavedInputs = {};
export type Admin_Audit_ActorInputs = {};
export type Admin_Audit_Actor_RemovedInputs = {};
export type Admin_Audit_AfterInputs = {};
export type Admin_Audit_ApplyInputs = {};
export type Admin_Audit_BeforeInputs = {};
export type Admin_Audit_ClearInputs = {};
export type Admin_Audit_DiffInputs = {};
export type Admin_Audit_EmptyInputs = {};
export type Admin_Audit_Load_MoreInputs = {};
export type Admin_Audit_SinceInputs = {};
export type Admin_Audit_TargetInputs = {};
export type Admin_Audit_UntilInputs = {};
export type Admin_Badge_AdminInputs = {};
export type Admin_Badge_DisabledInputs = {};
export type Admin_Bulk_ConflictInputs = {};
export type Admin_Bulk_DescInputs = {};
export type Admin_Bulk_DoneInputs = { created: NonNullable<unknown>, failed: NonNullable<unknown> };
export type Admin_Bulk_EmptyInputs = {};
export type Admin_Bulk_ErrorInputs = {};
export type Admin_Bulk_Failed_LineInputs = { line: NonNullable<unknown> };
export type Admin_Bulk_Failed_RowsInputs = {};
export type Admin_Bulk_InvalidInputs = { lines: NonNullable<unknown> };
export type Admin_Bulk_SubmitInputs = { count: NonNullable<unknown> };
export type Admin_Bulk_Temp_PasswordInputs = {};
export type Admin_Bulk_Temp_Password_ColonInputs = {};
export type Admin_Bulk_TitleInputs = {};
export type Admin_Bulk_Too_ManyInputs = { max: NonNullable<unknown> };
export type Admin_Create_DescInputs = {};
export type Admin_Create_DoneInputs = { name: NonNullable<unknown> };
export type Admin_Create_EmailInputs = {};
export type Admin_Create_FailedInputs = {};
export type Admin_Create_NameInputs = {};
export type Admin_Create_PasswordInputs = {};
export type Admin_Create_SubmitInputs = {};
export type Admin_Create_TitleInputs = {};
export type Admin_Created_AtInputs = { date: NonNullable<unknown> };
