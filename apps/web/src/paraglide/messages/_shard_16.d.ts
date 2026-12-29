import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "Once sent, every account sees it under the bell." |
*
*/
export const notify_admin_desc: __ParaglideOptionalMessage<Notify_Admin_DescInputs>;
/**
* | output |
* | --- |
* | "Notifications" |
*
*/
export const notify_bell: __ParaglideOptionalMessage<Notify_BellInputs>;
/**
* | output |
* | --- |
* | "Notifications, {n} unread" |
*
*/
export const notify_bell_unread: __ParaglideMessage<Notify_Bell_UnreadInputs>;
/**
* | output |
* | --- |
* | "Announcements" |
*
*/
export const notify_board: __ParaglideOptionalMessage<Notify_BoardInputs>;
/**
* | output |
* | --- |
* | "Close notifications" |
*
*/
export const notify_close: __ParaglideOptionalMessage<Notify_CloseInputs>;
/**
* | output |
* | --- |
* | "No notices yet." |
*
*/
export const notify_empty: __ParaglideOptionalMessage<Notify_EmptyInputs>;
/**
* | output |
* | --- |
* | "Message (optional)" |
*
*/
export const notify_field_body: __ParaglideOptionalMessage<Notify_Field_BodyInputs>;
/**
* | output |
* | --- |
* | "Title" |
*
*/
export const notify_field_title: __ParaglideOptionalMessage<Notify_Field_TitleInputs>;
/**
* | output |
* | --- |
* | "Send notice" |
*
*/
export const notify_send: __ParaglideOptionalMessage<Notify_SendInputs>;
/**
* | output |
* | --- |
* | "System notices" |
*
*/
export const notify_title: __ParaglideOptionalMessage<Notify_TitleInputs>;
/**
* | output |
* | --- |
* | "Collapse panel" |
*
*/
export const panel_collapse: __ParaglideOptionalMessage<Panel_CollapseInputs>;
/**
* | output |
* | --- |
* | "Expand panel" |
*
*/
export const panel_expand: __ParaglideOptionalMessage<Panel_ExpandInputs>;
/**
* | output |
* | --- |
* | "Password updated." |
*
*/
export const password_changed: __ParaglideOptionalMessage<Password_ChangedInputs>;
/**
* | output |
* | --- |
* | "Old password" |
*
*/
export const password_current: __ParaglideOptionalMessage<Password_CurrentInputs>;
/**
* | output |
* | --- |
* | "Changing the password signs out every other device; this one stays signed in." |
*
*/
export const password_desc: __ParaglideOptionalMessage<Password_DescInputs>;
/**
* | output |
* | --- |
* | "The current password is not correct." |
*
*/
export const password_err_current: __ParaglideOptionalMessage<Password_Err_CurrentInputs>;
/**
* | output |
* | --- |
* | "This password has appeared in large data breaches. Choose another one." |
*
*/
export const password_err_pwned: __ParaglideOptionalMessage<Password_Err_PwnedInputs>;
/**
* | output |
* | --- |
* | "This password is too easy to guess (a common password, keyboard pattern, or repetition). Choose another one." |
*
*/
export const password_err_weak: __ParaglideOptionalMessage<Password_Err_WeakInputs>;
/**
* | output |
* | --- |
* | "Hide" |
*
*/
export const password_hide: __ParaglideOptionalMessage<Password_HideInputs>;
/**
* | output |
* | --- |
* | "Password must be {min}–{max} characters" |
*
*/
export const password_length_hint: __ParaglideMessage<Password_Length_HintInputs>;
/**
* | output |
* | --- |
* | "New password" |
*
*/
export const password_new: __ParaglideOptionalMessage<Password_NewInputs>;
/**
* | output |
* | --- |
* | "Show" |
*
*/
export const password_show: __ParaglideOptionalMessage<Password_ShowInputs>;
/**
* | output |
* | --- |
* | "Password" |
*
*/
export const password_title: __ParaglideOptionalMessage<Password_TitleInputs>;
/**
* | output |
* | --- |
* | "Administrators: when needed for operation, security and abuse prevention." |
*
*/
export const privacy_access_admin: __ParaglideOptionalMessage<Privacy_Access_AdminInputs>;
/**
* | output |
* | --- |
* | "Who can see your data:" |
*
*/
export const privacy_access_intro: __ParaglideOptionalMessage<Privacy_Access_IntroInputs>;
/**
* | output |
* | --- |
* | "Other students: only display names within the classroom and the de-identified (pseudonymous) class report." |
*
*/
export const privacy_access_students: __ParaglideOptionalMessage<Privacy_Access_StudentsInputs>;
/**
* | output |
* | --- |
* | "Teachers of your classroom: the member list, conversation records and reports of their classroom; class reports show pseudonyms, while the teacher's per-stud..." |
*
*/
export const privacy_access_teacher: __ParaglideOptionalMessage<Privacy_Access_TeacherInputs>;
/**
* | output |
* | --- |
* | "When this policy changes, we will update this page and revise the effective date; material changes will also be announced through system announcements. Pleas..." |
*
*/
export const privacy_changes_body: __ParaglideOptionalMessage<Privacy_Changes_BodyInputs>;
/**
* | output |
* | --- |
* | "Updates to this policy" |
*
*/
export const privacy_changes_title: __ParaglideOptionalMessage<Privacy_Changes_TitleInputs>;
/**
* | output |
* | --- |
* | "Account data: display name, email, password (stored as a one-way hash only), interface language, and the avatar image you optionally upload." |
*
*/
export const privacy_collect_account: __ParaglideOptionalMessage<Privacy_Collect_AccountInputs>;
/**
* | output |
* | --- |
* | "Cookies and local storage: session cookie (about 30 days), guest participation cookie (expires about 24 hours after the activity), OAuth state cookie (about ..." |
*
*/
export const privacy_collect_cookies: __ParaglideOptionalMessage<Privacy_Collect_CookiesInputs>;
/**
* | output |
* | --- |
* | "Conversation records: what you say to the AI Socrates (including voice-transcribed text), the classroom and topic it belongs to, and the reports generated fr..." |
*
*/
export const privacy_collect_dialogue: __ParaglideOptionalMessage<Privacy_Collect_DialogueInputs>;
/**
* | output |
* | --- |
* | "Depending on how you use the service, we may process the following categories of personal data:" |
*
*/
export const privacy_collect_intro: __ParaglideOptionalMessage<Privacy_Collect_IntroInputs>;
/**
* | output |
* | --- |
* | "IP address: used only as short-lived rate-limit counters for traffic control and abuse prevention." |
*
*/
export const privacy_collect_ip: __ParaglideOptionalMessage<Privacy_Collect_IpInputs>;
/**
* | output |
* | --- |
* | "Third-party sign-in (Google/Facebook): the user id, name and email returned by that platform; the access token used for sign-in is discarded immediately and ..." |
*
*/
export const privacy_collect_sso: __ParaglideOptionalMessage<Privacy_Collect_SsoInputs>;
/**
* | output |
* | --- |
* | "What data we collect" |
*
*/
export const privacy_collect_title: __ParaglideOptionalMessage<Privacy_Collect_TitleInputs>;
/**
* | output |
* | --- |
* | "Usage records: time, provider, model, tokens and cost of model requests (no conversation content), plus violation and off-topic flags." |
*
*/
export const privacy_collect_usage: __ParaglideOptionalMessage<Privacy_Collect_UsageInputs>;
/**
* | output |
* | --- |
* | "Voice: a push-to-talk recording is sent for speech recognition in real time and is not kept after transcription; read-aloud sends the reply text out for spee..." |
*
*/
export const privacy_collect_voice: __ParaglideOptionalMessage<Privacy_Collect_VoiceInputs>;
/**
* | output |
* | --- |
* | "To delete your account and related personal data: sign in and open the Delete account card in the Account section of Settings, complete re-authentication and..." |
*
*/
export const privacy_delete_body: __ParaglideMessage<Privacy_Delete_BodyInputs>;
/**
* | output |
* | --- |
* | "Conversations and reports inside a classroom: ask the teacher, or request by email." |
*
*/
export const privacy_delete_classroom: __ParaglideOptionalMessage<Privacy_Delete_ClassroomInputs>;
/**
* | output |
* | --- |
* | "Google/Facebook users: you can also revoke the authorization on each platform. Afterwards you can no longer sign in that way; deletion of the data we store s..." |
*
*/
export const privacy_delete_sso: __ParaglideOptionalMessage<Privacy_Delete_SsoInputs>;
/**
* | output |
* | --- |
* | "How to request deletion" |
*
*/
export const privacy_delete_title: __ParaglideOptionalMessage<Privacy_Delete_TitleInputs>;
/**
* | output |
* | --- |
* | "This policy describes what personal data this service collects, how it is used and stored, and your rights." |
*
*/
export const privacy_intro: __ParaglideOptionalMessage<Privacy_IntroInputs>;
/**
* | output |
* | --- |
* | "This service is designed for classroom teaching; minors are encouraged to use it with the knowledge of their teacher and legal guardian. Guardians may reques..." |
*
*/
export const privacy_minors_body: __ParaglideOptionalMessage<Privacy_Minors_BodyInputs>;
/**
* | output |
* | --- |
* | "Use by minors" |
*
*/
export const privacy_minors_title: __ParaglideOptionalMessage<Privacy_Minors_TitleInputs>;
/**
* | output |
* | --- |
* | "This service is built and operated by the Enji (Socratic Dialogue Classroom) operations team at socrates.g36maid.dev." |
*
*/
export const privacy_operator_body: __ParaglideOptionalMessage<Privacy_Operator_BodyInputs>;
/**
* | output |
* | --- |
* | "For any question about this policy or your personal data, email {email}, or reach out through your teacher." |
*
*/
export const privacy_operator_contact: __ParaglideMessage<Privacy_Operator_ContactInputs>;
/**
* | output |
* | --- |
* | "Operator and contact" |
*
*/
export const privacy_operator_title: __ParaglideOptionalMessage<Privacy_Operator_TitleInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Notify_Admin_DescInputs = {};
export type Notify_BellInputs = {};
export type Notify_Bell_UnreadInputs = { n: NonNullable<unknown> };
export type Notify_BoardInputs = {};
export type Notify_CloseInputs = {};
export type Notify_EmptyInputs = {};
export type Notify_Field_BodyInputs = {};
export type Notify_Field_TitleInputs = {};
export type Notify_SendInputs = {};
export type Notify_TitleInputs = {};
export type Panel_CollapseInputs = {};
export type Panel_ExpandInputs = {};
export type Password_ChangedInputs = {};
export type Password_CurrentInputs = {};
export type Password_DescInputs = {};
export type Password_Err_CurrentInputs = {};
export type Password_Err_PwnedInputs = {};
export type Password_Err_WeakInputs = {};
export type Password_HideInputs = {};
export type Password_Length_HintInputs = { min: NonNullable<unknown>, max: NonNullable<unknown> };
export type Password_NewInputs = {};
export type Password_ShowInputs = {};
export type Password_TitleInputs = {};
export type Privacy_Access_AdminInputs = {};
export type Privacy_Access_IntroInputs = {};
export type Privacy_Access_StudentsInputs = {};
export type Privacy_Access_TeacherInputs = {};
export type Privacy_Changes_BodyInputs = {};
export type Privacy_Changes_TitleInputs = {};
export type Privacy_Collect_AccountInputs = {};
export type Privacy_Collect_CookiesInputs = {};
export type Privacy_Collect_DialogueInputs = {};
export type Privacy_Collect_IntroInputs = {};
export type Privacy_Collect_IpInputs = {};
export type Privacy_Collect_SsoInputs = {};
export type Privacy_Collect_TitleInputs = {};
export type Privacy_Collect_UsageInputs = {};
export type Privacy_Collect_VoiceInputs = {};
export type Privacy_Delete_BodyInputs = { email: NonNullable<unknown> };
export type Privacy_Delete_ClassroomInputs = {};
export type Privacy_Delete_SsoInputs = {};
export type Privacy_Delete_TitleInputs = {};
export type Privacy_IntroInputs = {};
export type Privacy_Minors_BodyInputs = {};
export type Privacy_Minors_TitleInputs = {};
export type Privacy_Operator_BodyInputs = {};
export type Privacy_Operator_ContactInputs = { email: NonNullable<unknown> };
export type Privacy_Operator_TitleInputs = {};
