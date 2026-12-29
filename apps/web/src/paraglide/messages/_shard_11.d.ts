import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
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
/**
* | output |
* | --- |
* | "Activity invite" |
*
*/
export const invite_eyebrow: __ParaglideOptionalMessage<Invite_EyebrowInputs>;
/**
* | output |
* | --- |
* | "The activity is over, so you can no longer join." |
*
*/
export const invite_finished_hint: __ParaglideOptionalMessage<Invite_Finished_HintInputs>;
/**
* | output |
* | --- |
* | "This activity has ended" |
*
*/
export const invite_finished_title: __ParaglideOptionalMessage<Invite_Finished_TitleInputs>;
/**
* | output |
* | --- |
* | "This activity invite link is invalid or no longer active." |
*
*/
export const invite_invalid: __ParaglideOptionalMessage<Invite_InvalidInputs>;
/**
* | output |
* | --- |
* | "You'll join as “{name}”" |
*
*/
export const join_as: __ParaglideMessage<Join_AsInputs>;
/**
* | output |
* | --- |
* | "How do you want to join this classroom?" |
*
*/
export const join_choose: __ParaglideOptionalMessage<Join_ChooseInputs>;
/**
* | output |
* | --- |
* | "Choose again" |
*
*/
export const join_choose_again: __ParaglideOptionalMessage<Join_Choose_AgainInputs>;
/**
* | output |
* | --- |
* | "Join classroom" |
*
*/
export const join_code_go: __ParaglideOptionalMessage<Join_Code_GoInputs>;
/**
* | output |
* | --- |
* | "Enter your invite code" |
*
*/
export const join_code_label: __ParaglideOptionalMessage<Join_Code_LabelInputs>;
/**
* | output |
* | --- |
* | "Invite code" |
*
*/
export const join_code_placeholder: __ParaglideOptionalMessage<Join_Code_PlaceholderInputs>;
/**
* | output |
* | --- |
* | "This classroom’s activity has ended and can no longer be joined." |
*
*/
export const join_err_finished: __ParaglideOptionalMessage<Join_Err_FinishedInputs>;
/**
* | output |
* | --- |
* | "That name is already taken — pick another and join again." |
*
*/
export const join_err_name_taken: __ParaglideOptionalMessage<Join_Err_Name_TakenInputs>;
/**
* | output |
* | --- |
* | "Your account name is already taken in this classroom — switch accounts or contact your teacher." |
*
*/
export const join_err_name_taken_account: __ParaglideOptionalMessage<Join_Err_Name_Taken_AccountInputs>;
/**
* | output |
* | --- |
* | "Failed to join. Please try again later." |
*
*/
export const join_failed: __ParaglideOptionalMessage<Join_FailedInputs>;
/**
* | output |
* | --- |
* | "Invalid or expired join code" |
*
*/
export const join_invalid: __ParaglideOptionalMessage<Join_InvalidInputs>;
/**
* | output |
* | --- |
* | "Your name" |
*
*/
export const join_name_label: __ParaglideOptionalMessage<Join_Name_LabelInputs>;
/**
* | output |
* | --- |
* | "Shown to your teacher" |
*
*/
export const join_name_placeholder: __ParaglideOptionalMessage<Join_Name_PlaceholderInputs>;
/**
* | output |
* | --- |
* | "Use my account" |
*
*/
export const join_option_account: __ParaglideOptionalMessage<Join_Option_AccountInputs>;
/**
* | output |
* | --- |
* | "Sign in or register (email or Google) — your history stays with your account" |
*
*/
export const join_option_account_hint: __ParaglideOptionalMessage<Join_Option_Account_HintInputs>;
/**
* | output |
* | --- |
* | "Join as a guest" |
*
*/
export const join_option_guest: __ParaglideOptionalMessage<Join_Option_GuestInputs>;
/**
* | output |
* | --- |
* | "Join just this activity, no sign-up. Expires 24 hours after the activity ends." |
*
*/
export const join_option_guest_hint: __ParaglideOptionalMessage<Join_Option_Guest_HintInputs>;
/**
* | output |
* | --- |
* | "Choose an activity to join" |
*
*/
export const join_pick_activity: __ParaglideOptionalMessage<Join_Pick_ActivityInputs>;
/**
* | output |
* | --- |
* | "This classroom has several active activities. Choose which one to join first." |
*
*/
export const join_pick_activity_hint: __ParaglideOptionalMessage<Join_Pick_Activity_HintInputs>;
/**
* | output |
* | --- |
* | "Start the dialogue" |
*
*/
export const join_start: __ParaglideOptionalMessage<Join_StartInputs>;
/**
* | output |
* | --- |
* | "Go to your classroom" |
*
*/
export const join_teacher_goto: __ParaglideOptionalMessage<Join_Teacher_GotoInputs>;
/**
* | output |
* | --- |
* | "Teachers don't join their own classroom with an invite code — you are not counted as a student." |
*
*/
export const join_teacher_hint: __ParaglideOptionalMessage<Join_Teacher_HintInputs>;
/**
* | output |
* | --- |
* | "This is your own classroom" |
*
*/
export const join_teacher_title: __ParaglideOptionalMessage<Join_Teacher_TitleInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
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
export type Invite_EyebrowInputs = {};
export type Invite_Finished_HintInputs = {};
export type Invite_Finished_TitleInputs = {};
export type Invite_InvalidInputs = {};
export type Join_AsInputs = { name: NonNullable<unknown> };
export type Join_ChooseInputs = {};
export type Join_Choose_AgainInputs = {};
export type Join_Code_GoInputs = {};
export type Join_Code_LabelInputs = {};
export type Join_Code_PlaceholderInputs = {};
export type Join_Err_FinishedInputs = {};
export type Join_Err_Name_TakenInputs = {};
export type Join_Err_Name_Taken_AccountInputs = {};
export type Join_FailedInputs = {};
export type Join_InvalidInputs = {};
export type Join_Name_LabelInputs = {};
export type Join_Name_PlaceholderInputs = {};
export type Join_Option_AccountInputs = {};
export type Join_Option_Account_HintInputs = {};
export type Join_Option_GuestInputs = {};
export type Join_Option_Guest_HintInputs = {};
export type Join_Pick_ActivityInputs = {};
export type Join_Pick_Activity_HintInputs = {};
export type Join_StartInputs = {};
export type Join_Teacher_GotoInputs = {};
export type Join_Teacher_HintInputs = {};
export type Join_Teacher_TitleInputs = {};
