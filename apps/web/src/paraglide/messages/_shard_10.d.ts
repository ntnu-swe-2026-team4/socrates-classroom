import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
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
* | "We will send a verification email. Until you verify it, email + password cannot be used to sign in; your linked third-party sign-in keeps working." |
*
*/
export const identity_bind_email_hint: __ParaglideOptionalMessage<Identity_Bind_Email_HintInputs>;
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
/**
* | output |
* | --- |
* | "Email and password" |
*
*/
export const identity_email: __ParaglideOptionalMessage<Identity_EmailInputs>;
/**
* | output |
* | --- |
* | "Email" |
*
*/
export const identity_email_label: __ParaglideOptionalMessage<Identity_Email_LabelInputs>;
/**
* | output |
* | --- |
* | "That did not work. Please try again." |
*
*/
export const identity_err_generic: __ParaglideOptionalMessage<Identity_Err_GenericInputs>;
/**
* | output |
* | --- |
* | "That account is already linked to another user." |
*
*/
export const identity_err_identity_taken: __ParaglideOptionalMessage<Identity_Err_Identity_TakenInputs>;
/**
* | output |
* | --- |
* | "You have already linked this sign-in method." |
*
*/
export const identity_err_provider_already_linked: __ParaglideOptionalMessage<Identity_Err_Provider_Already_LinkedInputs>;
/**
* | output |
* | --- |
* | "The account you verified with is not the account that is signed in." |
*
*/
export const identity_err_reauth_identity_mismatch: __ParaglideOptionalMessage<Identity_Err_Reauth_Identity_MismatchInputs>;
/**
* | output |
* | --- |
* | "Confirm your identity again first." |
*
*/
export const identity_err_reauth_required: __ParaglideOptionalMessage<Identity_Err_Reauth_RequiredInputs>;
/**
* | output |
* | --- |
* | "This is your only sign-in method right now — at least one must remain." |
*
*/
export const identity_last_method_hint: __ParaglideOptionalMessage<Identity_Last_Method_HintInputs>;
/**
* | output |
* | --- |
* | "Linked {date}" |
*
*/
export const identity_linked_at: __ParaglideMessage<Identity_Linked_AtInputs>;
/**
* | output |
* | --- |
* | "Loading sign-in methods…" |
*
*/
export const identity_loading: __ParaglideOptionalMessage<Identity_LoadingInputs>;
/**
* | output |
* | --- |
* | "Not linked" |
*
*/
export const identity_not_linked: __ParaglideOptionalMessage<Identity_Not_LinkedInputs>;
/**
* | output |
* | --- |
* | "{name} is linked." |
*
*/
export const identity_notice_linked: __ParaglideMessage<Identity_Notice_LinkedInputs>;
/**
* | output |
* | --- |
* | "Identity confirmed. You can change sign-in methods now." |
*
*/
export const identity_notice_reauth: __ParaglideOptionalMessage<Identity_Notice_ReauthInputs>;
/**
* | output |
* | --- |
* | "Confirm password" |
*
*/
export const identity_password_confirm: __ParaglideOptionalMessage<Identity_Password_ConfirmInputs>;
/**
* | output |
* | --- |
* | "Password" |
*
*/
export const identity_password_label: __ParaglideOptionalMessage<Identity_Password_LabelInputs>;
/**
* | output |
* | --- |
* | "The two passwords do not match." |
*
*/
export const identity_password_mismatch: __ParaglideOptionalMessage<Identity_Password_MismatchInputs>;
/**
* | output |
* | --- |
* | "Cancel change" |
*
*/
export const identity_pending_cancel: __ParaglideOptionalMessage<Identity_Pending_CancelInputs>;
/**
* | output |
* | --- |
* | "The new address {email} is not verified yet; the current address keeps working until then." |
*
*/
export const identity_pending_hint: __ParaglideMessage<Identity_Pending_HintInputs>;
/**
* | output |
* | --- |
* | "Email change pending" |
*
*/
export const identity_pending_title: __ParaglideOptionalMessage<Identity_Pending_TitleInputs>;
/**
* | output |
* | --- |
* | "Before changing a sign-in method, confirm it is you with your current password or a linked SSO provider (valid for 10 minutes)." |
*
*/
export const identity_reauth_desc: __ParaglideOptionalMessage<Identity_Reauth_DescInputs>;
/**
* | output |
* | --- |
* | "Confirm your identity first" |
*
*/
export const identity_reauth_first: __ParaglideOptionalMessage<Identity_Reauth_FirstInputs>;
/**
* | output |
* | --- |
* | "Current password" |
*
*/
export const identity_reauth_password: __ParaglideOptionalMessage<Identity_Reauth_PasswordInputs>;
/**
* | output |
* | --- |
* | "Confirm with {name}" |
*
*/
export const identity_reauth_sso: __ParaglideMessage<Identity_Reauth_SsoInputs>;
/**
* | output |
* | --- |
* | "Confirm" |
*
*/
export const identity_reauth_submit: __ParaglideOptionalMessage<Identity_Reauth_SubmitInputs>;
/**
* | output |
* | --- |
* | "Confirm your identity" |
*
*/
export const identity_reauth_title: __ParaglideOptionalMessage<Identity_Reauth_TitleInputs>;
/**
* | output |
* | --- |
* | "Confirmed; you can change sign-in methods until {time}." |
*
*/
export const identity_reauth_until: __ParaglideMessage<Identity_Reauth_UntilInputs>;
/**
* | output |
* | --- |
* | "Sign-in methods" |
*
*/
export const identity_title: __ParaglideOptionalMessage<Identity_TitleInputs>;
/**
* | output |
* | --- |
* | "Remove" |
*
*/
export const identity_unbind: __ParaglideOptionalMessage<Identity_UnbindInputs>;
/**
* | output |
* | --- |
* | "You will no longer be able to sign in this way. If it is your last sign-in method, the request is refused." |
*
*/
export const identity_unbind_confirm_message: __ParaglideOptionalMessage<Identity_Unbind_Confirm_MessageInputs>;
/**
* | output |
* | --- |
* | "Remove {name}?" |
*
*/
export const identity_unbind_confirm_title: __ParaglideMessage<Identity_Unbind_Confirm_TitleInputs>;
/**
* | output |
* | --- |
* | "Not verified" |
*
*/
export const identity_unverified: __ParaglideOptionalMessage<Identity_UnverifiedInputs>;
/**
* | output |
* | --- |
* | "Verified" |
*
*/
export const identity_verified: __ParaglideOptionalMessage<Identity_VerifiedInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Home_StartInputs = {};
export type Home_Stat_ChatsInputs = {};
export type Home_Stat_ClassroomsInputs = {};
export type Home_Stat_RunningInputs = { n: NonNullable<unknown> };
export type Home_Stat_StudentsInputs = { n: NonNullable<unknown> };
export type Identity_BindInputs = {};
export type Identity_Bind_Email_HintInputs = {};
export type Identity_Bind_Email_SubmitInputs = {};
export type Identity_Bind_Email_TitleInputs = {};
export type Identity_CancelInputs = {};
export type Identity_ChangeInputs = {};
export type Identity_Change_HintInputs = {};
export type Identity_Change_SentInputs = {};
export type Identity_Change_SubmitInputs = {};
export type Identity_Change_TitleInputs = {};
export type Identity_DescInputs = {};
export type Identity_EmailInputs = {};
export type Identity_Email_LabelInputs = {};
export type Identity_Err_GenericInputs = {};
export type Identity_Err_Identity_TakenInputs = {};
export type Identity_Err_Provider_Already_LinkedInputs = {};
export type Identity_Err_Reauth_Identity_MismatchInputs = {};
export type Identity_Err_Reauth_RequiredInputs = {};
export type Identity_Last_Method_HintInputs = {};
export type Identity_Linked_AtInputs = { date: NonNullable<unknown> };
export type Identity_LoadingInputs = {};
export type Identity_Not_LinkedInputs = {};
export type Identity_Notice_LinkedInputs = { name: NonNullable<unknown> };
export type Identity_Notice_ReauthInputs = {};
export type Identity_Password_ConfirmInputs = {};
export type Identity_Password_LabelInputs = {};
export type Identity_Password_MismatchInputs = {};
export type Identity_Pending_CancelInputs = {};
export type Identity_Pending_HintInputs = { email: NonNullable<unknown> };
export type Identity_Pending_TitleInputs = {};
export type Identity_Reauth_DescInputs = {};
export type Identity_Reauth_FirstInputs = {};
export type Identity_Reauth_PasswordInputs = {};
export type Identity_Reauth_SsoInputs = { name: NonNullable<unknown> };
export type Identity_Reauth_SubmitInputs = {};
export type Identity_Reauth_TitleInputs = {};
export type Identity_Reauth_UntilInputs = { time: NonNullable<unknown> };
export type Identity_TitleInputs = {};
export type Identity_UnbindInputs = {};
export type Identity_Unbind_Confirm_MessageInputs = {};
export type Identity_Unbind_Confirm_TitleInputs = { name: NonNullable<unknown> };
export type Identity_UnverifiedInputs = {};
export type Identity_VerifiedInputs = {};
