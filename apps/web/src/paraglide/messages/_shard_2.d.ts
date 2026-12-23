import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "Delete" |
*
*/
export const admin_topic_delete: __ParaglideOptionalMessage<Admin_Topic_DeleteInputs>;
/**
* | output |
* | --- |
* | "Delete topic" |
*
*/
export const admin_topic_delete_confirm: __ParaglideOptionalMessage<Admin_Topic_Delete_ConfirmInputs>;
/**
* | output |
* | --- |
* | "This removes the topic from the topic pool. Existing activities and reports remain available." |
*
*/
export const admin_topic_delete_detail: __ParaglideOptionalMessage<Admin_Topic_Delete_DetailInputs>;
/**
* | output |
* | --- |
* | "Delete {title}" |
*
*/
export const admin_topic_delete_label: __ParaglideMessage<Admin_Topic_Delete_LabelInputs>;
/**
* | output |
* | --- |
* | "Delete {title}?" |
*
*/
export const admin_topic_delete_title: __ParaglideMessage<Admin_Topic_Delete_TitleInputs>;
/**
* | output |
* | --- |
* | "Deleting topic" |
*
*/
export const admin_topic_deleting: __ParaglideOptionalMessage<Admin_Topic_DeletingInputs>;
/**
* | output |
* | --- |
* | "Edit system topic" |
*
*/
export const admin_topic_edit: __ParaglideOptionalMessage<Admin_Topic_EditInputs>;
/**
* | output |
* | --- |
* | "Edit" |
*
*/
export const admin_topic_edit_action: __ParaglideOptionalMessage<Admin_Topic_Edit_ActionInputs>;
/**
* | output |
* | --- |
* | "Edit {title}" |
*
*/
export const admin_topic_edit_label: __ParaglideMessage<Admin_Topic_Edit_LabelInputs>;
/**
* | output |
* | --- |
* | "There are no system topics yet." |
*
*/
export const admin_topic_empty: __ParaglideOptionalMessage<Admin_Topic_EmptyInputs>;
/**
* | output |
* | --- |
* | "Prompt {number}" |
*
*/
export const admin_topic_prompt: __ParaglideMessage<Admin_Topic_PromptInputs>;
/**
* | output |
* | --- |
* | "Discussion prompts" |
*
*/
export const admin_topic_prompts: __ParaglideOptionalMessage<Admin_Topic_PromptsInputs>;
/**
* | output |
* | --- |
* | "Remove prompt {number}" |
*
*/
export const admin_topic_remove_prompt: __ParaglideMessage<Admin_Topic_Remove_PromptInputs>;
/**
* | output |
* | --- |
* | "System topic deleted." |
*
*/
export const admin_topic_removed: __ParaglideOptionalMessage<Admin_Topic_RemovedInputs>;
/**
* | output |
* | --- |
* | "Translation queued." |
*
*/
export const admin_topic_retried: __ParaglideOptionalMessage<Admin_Topic_RetriedInputs>;
/**
* | output |
* | --- |
* | "Retry translation" |
*
*/
export const admin_topic_retry: __ParaglideOptionalMessage<Admin_Topic_RetryInputs>;
/**
* | output |
* | --- |
* | "Retry translation for {title}" |
*
*/
export const admin_topic_retry_label: __ParaglideMessage<Admin_Topic_Retry_LabelInputs>;
/**
* | output |
* | --- |
* | "There are no translations to retry." |
*
*/
export const admin_topic_retry_not_needed: __ParaglideOptionalMessage<Admin_Topic_Retry_Not_NeededInputs>;
/**
* | output |
* | --- |
* | "Same as topic" |
*
*/
export const admin_topic_same_language: __ParaglideOptionalMessage<Admin_Topic_Same_LanguageInputs>;
/**
* | output |
* | --- |
* | "Save topic" |
*
*/
export const admin_topic_save: __ParaglideOptionalMessage<Admin_Topic_SaveInputs>;
/**
* | output |
* | --- |
* | "System topic saved." |
*
*/
export const admin_topic_saved: __ParaglideOptionalMessage<Admin_Topic_SavedInputs>;
/**
* | output |
* | --- |
* | "Statement" |
*
*/
export const admin_topic_statement: __ParaglideOptionalMessage<Admin_Topic_StatementInputs>;
/**
* | output |
* | --- |
* | "Failed" |
*
*/
export const admin_topic_status_failed: __ParaglideOptionalMessage<Admin_Topic_Status_FailedInputs>;
/**
* | output |
* | --- |
* | "Pending" |
*
*/
export const admin_topic_status_pending: __ParaglideOptionalMessage<Admin_Topic_Status_PendingInputs>;
/**
* | output |
* | --- |
* | "Ready" |
*
*/
export const admin_topic_status_ready: __ParaglideOptionalMessage<Admin_Topic_Status_ReadyInputs>;
/**
* | output |
* | --- |
* | "Not queued" |
*
*/
export const admin_topic_status_unqueued: __ParaglideOptionalMessage<Admin_Topic_Status_UnqueuedInputs>;
/**
* | output |
* | --- |
* | "Summary" |
*
*/
export const admin_topic_summary: __ParaglideOptionalMessage<Admin_Topic_SummaryInputs>;
/**
* | output |
* | --- |
* | "Topic title" |
*
*/
export const admin_topic_title: __ParaglideOptionalMessage<Admin_Topic_TitleInputs>;
/**
* | output |
* | --- |
* | "Translation status" |
*
*/
export const admin_topic_translations: __ParaglideOptionalMessage<Admin_Topic_TranslationsInputs>;
/**
* | output |
* | --- |
* | "This account is disabled. Contact an administrator." |
*
*/
export const api_err_account_disabled: __ParaglideOptionalMessage<Api_Err_Account_DisabledInputs>;
/**
* | output |
* | --- |
* | "This activity has finished." |
*
*/
export const api_err_activity_finished: __ParaglideOptionalMessage<Api_Err_Activity_FinishedInputs>;
/**
* | output |
* | --- |
* | "A classroom you own still has a running activity. Finish it before deleting your account." |
*
*/
export const api_err_activity_running: __ParaglideOptionalMessage<Api_Err_Activity_RunningInputs>;
/**
* | output |
* | --- |
* | "This model cannot call tools, so ending a discussion, violation reports and report generation would not work. Choose another model." |
*
*/
export const api_err_byok_model_no_tools: __ParaglideOptionalMessage<Api_Err_Byok_Model_No_ToolsInputs>;
/**
* | output |
* | --- |
* | "This provider is not supported." |
*
*/
export const api_err_byok_provider_invalid: __ParaglideOptionalMessage<Api_Err_Byok_Provider_InvalidInputs>;
/**
* | output |
* | --- |
* | "This email-change cancellation link is invalid or has expired." |
*
*/
export const api_err_cancel_token_invalid: __ParaglideOptionalMessage<Api_Err_Cancel_Token_InvalidInputs>;
/**
* | output |
* | --- |
* | "This password has appeared in breach lists. Choose another one." |
*
*/
export const api_err_common_password: __ParaglideOptionalMessage<Api_Err_Common_PasswordInputs>;
/**
* | output |
* | --- |
* | "That conflicts with the current state." |
*
*/
export const api_err_conflict: __ParaglideOptionalMessage<Api_Err_ConflictInputs>;
/**
* | output |
* | --- |
* | "This account already has an email sign-in method. Change the email or password instead." |
*
*/
export const api_err_email_already_linked: __ParaglideOptionalMessage<Api_Err_Email_Already_LinkedInputs>;
/**
* | output |
* | --- |
* | "This account has no email to verify." |
*
*/
export const api_err_email_not_set: __ParaglideOptionalMessage<Api_Err_Email_Not_SetInputs>;
/**
* | output |
* | --- |
* | "This email is already registered. Please sign in instead." |
*
*/
export const api_err_email_taken: __ParaglideOptionalMessage<Api_Err_Email_TakenInputs>;
/**
* | output |
* | --- |
* | "Verify your email first: we sent you a verification link; click it to continue." |
*
*/
export const api_err_email_unverified: __ParaglideOptionalMessage<Api_Err_Email_UnverifiedInputs>;
/**
* | output |
* | --- |
* | "You are not allowed to do that." |
*
*/
export const api_err_forbidden: __ParaglideOptionalMessage<Api_Err_ForbiddenInputs>;
/**
* | output |
* | --- |
* | "This sign-in method is not on your account." |
*
*/
export const api_err_identity_not_found: __ParaglideOptionalMessage<Api_Err_Identity_Not_FoundInputs>;
/**
* | output |
* | --- |
* | "That account is already linked to another user." |
*
*/
export const api_err_identity_taken: __ParaglideOptionalMessage<Api_Err_Identity_TakenInputs>;
/**
* | output |
* | --- |
* | "Something went wrong on the server." |
*
*/
export const api_err_internal_error: __ParaglideOptionalMessage<Api_Err_Internal_ErrorInputs>;
/**
* | output |
* | --- |
* | "That password is not correct." |
*
*/
export const api_err_invalid_credentials: __ParaglideOptionalMessage<Api_Err_Invalid_CredentialsInputs>;
/**
* | output |
* | --- |
* | "This activity invite link has expired." |
*
*/
export const api_err_invite_expired: __ParaglideOptionalMessage<Api_Err_Invite_ExpiredInputs>;
/**
* | output |
* | --- |
* | "This activity invite link is not valid." |
*
*/
export const api_err_invite_invalid: __ParaglideOptionalMessage<Api_Err_Invite_InvalidInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Admin_Topic_DeleteInputs = {};
export type Admin_Topic_Delete_ConfirmInputs = {};
export type Admin_Topic_Delete_DetailInputs = {};
export type Admin_Topic_Delete_LabelInputs = { title: NonNullable<unknown> };
export type Admin_Topic_Delete_TitleInputs = { title: NonNullable<unknown> };
export type Admin_Topic_DeletingInputs = {};
export type Admin_Topic_EditInputs = {};
export type Admin_Topic_Edit_ActionInputs = {};
export type Admin_Topic_Edit_LabelInputs = { title: NonNullable<unknown> };
export type Admin_Topic_EmptyInputs = {};
export type Admin_Topic_PromptInputs = { number: NonNullable<unknown> };
export type Admin_Topic_PromptsInputs = {};
export type Admin_Topic_Remove_PromptInputs = { number: NonNullable<unknown> };
export type Admin_Topic_RemovedInputs = {};
export type Admin_Topic_RetriedInputs = {};
export type Admin_Topic_RetryInputs = {};
export type Admin_Topic_Retry_LabelInputs = { title: NonNullable<unknown> };
export type Admin_Topic_Retry_Not_NeededInputs = {};
export type Admin_Topic_Same_LanguageInputs = {};
export type Admin_Topic_SaveInputs = {};
export type Admin_Topic_SavedInputs = {};
export type Admin_Topic_StatementInputs = {};
export type Admin_Topic_Status_FailedInputs = {};
export type Admin_Topic_Status_PendingInputs = {};
export type Admin_Topic_Status_ReadyInputs = {};
export type Admin_Topic_Status_UnqueuedInputs = {};
export type Admin_Topic_SummaryInputs = {};
export type Admin_Topic_TitleInputs = {};
export type Admin_Topic_TranslationsInputs = {};
export type Api_Err_Account_DisabledInputs = {};
export type Api_Err_Activity_FinishedInputs = {};
export type Api_Err_Activity_RunningInputs = {};
export type Api_Err_Byok_Model_No_ToolsInputs = {};
export type Api_Err_Byok_Provider_InvalidInputs = {};
export type Api_Err_Cancel_Token_InvalidInputs = {};
export type Api_Err_Common_PasswordInputs = {};
export type Api_Err_ConflictInputs = {};
export type Api_Err_Email_Already_LinkedInputs = {};
export type Api_Err_Email_Not_SetInputs = {};
export type Api_Err_Email_TakenInputs = {};
export type Api_Err_Email_UnverifiedInputs = {};
export type Api_Err_ForbiddenInputs = {};
export type Api_Err_Identity_Not_FoundInputs = {};
export type Api_Err_Identity_TakenInputs = {};
export type Api_Err_Internal_ErrorInputs = {};
export type Api_Err_Invalid_CredentialsInputs = {};
export type Api_Err_Invite_ExpiredInputs = {};
export type Api_Err_Invite_InvalidInputs = {};
