import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "AI services: the platform dialogue chain uses zero-data-retention (ZDR) providers (Cloudflare Workers AI and others); conversation content is sent to them to..." |
*
*/
export const privacy_tp_ai: __ParaglideOptionalMessage<Privacy_Tp_AiInputs>;
/**
* | output |
* | --- |
* | "Cloudflare (Workers, D1, R2, Durable Objects): infrastructure and storage." |
*
*/
export const privacy_tp_cloudflare: __ParaglideOptionalMessage<Privacy_Tp_CloudflareInputs>;
/**
* | output |
* | --- |
* | "System emails (verification, password reset, quota alerts) are sent through Cloudflare Email Service." |
*
*/
export const privacy_tp_email: __ParaglideOptionalMessage<Privacy_Tp_EmailInputs>;
/**
* | output |
* | --- |
* | "Google/Facebook: when you use third-party sign-in, those platforms process the sign-in data under their own privacy policies." |
*
*/
export const privacy_tp_sso: __ParaglideOptionalMessage<Privacy_Tp_SsoInputs>;
/**
* | output |
* | --- |
* | "Providers with teacher-supplied keys: when a teacher configures Teacher keys, conversation content is sent to that provider per their configuration; its rete..." |
*
*/
export const privacy_tp_teacher_keys: __ParaglideOptionalMessage<Privacy_Tp_Teacher_KeysInputs>;
/**
* | output |
* | --- |
* | "Voice: speech recognition (Cloudflare Workers AI Whisper) and speech synthesis (the TTS model) receive the current audio or text; recordings are not retained..." |
*
*/
export const privacy_tp_voice: __ParaglideOptionalMessage<Privacy_Tp_VoiceInputs>;
/**
* | output |
* | --- |
* | "Background colour" |
*
*/
export const profile_avatar: __ParaglideOptionalMessage<Profile_AvatarInputs>;
/**
* | output |
* | --- |
* | "Apply crop" |
*
*/
export const profile_avatar_apply: __ParaglideOptionalMessage<Profile_Avatar_ApplyInputs>;
/**
* | output |
* | --- |
* | "Discard image" |
*
*/
export const profile_avatar_discard: __ParaglideOptionalMessage<Profile_Avatar_DiscardInputs>;
/**
* | output |
* | --- |
* | "This image could not be read. Try another one." |
*
*/
export const profile_avatar_error: __ParaglideOptionalMessage<Profile_Avatar_ErrorInputs>;
/**
* | output |
* | --- |
* | "Graphite" |
*
*/
export const profile_avatar_graphite: __ParaglideOptionalMessage<Profile_Avatar_GraphiteInputs>;
/**
* | output |
* | --- |
* | "Ink black" |
*
*/
export const profile_avatar_ink: __ParaglideOptionalMessage<Profile_Avatar_InkInputs>;
/**
* | output |
* | --- |
* | "Moss green" |
*
*/
export const profile_avatar_moss: __ParaglideOptionalMessage<Profile_Avatar_MossInputs>;
/**
* | output |
* | --- |
* | "Ochre" |
*
*/
export const profile_avatar_ochre: __ParaglideOptionalMessage<Profile_Avatar_OchreInputs>;
/**
* | output |
* | --- |
* | "Avatar crop preview" |
*
*/
export const profile_avatar_preview: __ParaglideOptionalMessage<Profile_Avatar_PreviewInputs>;
/**
* | output |
* | --- |
* | "Remove image" |
*
*/
export const profile_avatar_remove: __ParaglideOptionalMessage<Profile_Avatar_RemoveInputs>;
/**
* | output |
* | --- |
* | "Upload image" |
*
*/
export const profile_avatar_upload: __ParaglideOptionalMessage<Profile_Avatar_UploadInputs>;
/**
* | output |
* | --- |
* | "Vermilion" |
*
*/
export const profile_avatar_vermilion: __ParaglideOptionalMessage<Profile_Avatar_VermilionInputs>;
/**
* | output |
* | --- |
* | "Zoom" |
*
*/
export const profile_avatar_zoom: __ParaglideOptionalMessage<Profile_Avatar_ZoomInputs>;
/**
* | output |
* | --- |
* | "Your name and avatar appear in the sidebar, the account menu, and what others see; class rosters and past activities keep the name they were given." |
*
*/
export const profile_desc: __ParaglideOptionalMessage<Profile_DescInputs>;
/**
* | output |
* | --- |
* | "Saving failed. Please try again." |
*
*/
export const profile_error: __ParaglideOptionalMessage<Profile_ErrorInputs>;
/**
* | output |
* | --- |
* | "Display name" |
*
*/
export const profile_name: __ParaglideOptionalMessage<Profile_NameInputs>;
/**
* | output |
* | --- |
* | "Saved" |
*
*/
export const profile_saved: __ParaglideOptionalMessage<Profile_SavedInputs>;
/**
* | output |
* | --- |
* | "Profile" |
*
*/
export const profile_title: __ParaglideOptionalMessage<Profile_TitleInputs>;
/**
* | output |
* | --- |
* | "Classroom invite QR code" |
*
*/
export const qr_alt: __ParaglideOptionalMessage<Qr_AltInputs>;
/**
* | output |
* | --- |
* | "Check the email format; passwords need 15–128 characters." |
*
*/
export const register_err_validation: __ParaglideOptionalMessage<Register_Err_ValidationInputs>;
/**
* | output |
* | --- |
* | "Display name" |
*
*/
export const register_name: __ParaglideOptionalMessage<Register_NameInputs>;
/**
* | output |
* | --- |
* | "Create account" |
*
*/
export const register_submit: __ParaglideOptionalMessage<Register_SubmitInputs>;
/**
* | output |
* | --- |
* | "Register" |
*
*/
export const register_title: __ParaglideOptionalMessage<Register_TitleInputs>;
/**
* | output |
* | --- |
* | "Stance distribution" |
*
*/
export const report_axes: __ParaglideOptionalMessage<Report_AxesInputs>;
/**
* | output |
* | --- |
* | "Claim" |
*
*/
export const report_claim: __ParaglideOptionalMessage<Report_ClaimInputs>;
/**
* | output |
* | --- |
* | "What they did" |
*
*/
export const report_doing: __ParaglideOptionalMessage<Report_DoingInputs>;
/**
* | output |
* | --- |
* | "Engagement" |
*
*/
export const report_engagement: __ParaglideOptionalMessage<Report_EngagementInputs>;
/**
* | output |
* | --- |
* | "Focus" |
*
*/
export const report_engagement_focus: __ParaglideOptionalMessage<Report_Engagement_FocusInputs>;
/**
* | output |
* | --- |
* | "Judged from this conversation only. 0 means it did not show here; it is not a verdict on the student's attitude." |
*
*/
export const report_engagement_hint: __ParaglideOptionalMessage<Report_Engagement_HintInputs>;
/**
* | output |
* | --- |
* | "{level}/3" |
*
*/
export const report_engagement_level: __ParaglideMessage<Report_Engagement_LevelInputs>;
/**
* | output |
* | --- |
* | "Pseudonym" |
*
*/
export const report_engagement_pseudonym: __ParaglideOptionalMessage<Report_Engagement_PseudonymInputs>;
/**
* | output |
* | --- |
* | "Also show engagement in" |
*
*/
export const report_engagement_share: __ParaglideOptionalMessage<Report_Engagement_ShareInputs>;
/**
* | output |
* | --- |
* | "The group report" |
*
*/
export const report_engagement_share_class: __ParaglideOptionalMessage<Report_Engagement_Share_ClassInputs>;
/**
* | output |
* | --- |
* | "Couldn't save. Try again." |
*
*/
export const report_engagement_share_failed: __ParaglideOptionalMessage<Report_Engagement_Share_FailedInputs>;
/**
* | output |
* | --- |
* | "Each student's own report" |
*
*/
export const report_engagement_share_student: __ParaglideOptionalMessage<Report_Engagement_Share_StudentInputs>;
/**
* | output |
* | --- |
* | "Substance" |
*
*/
export const report_engagement_substance: __ParaglideOptionalMessage<Report_Engagement_SubstanceInputs>;
/**
* | output |
* | --- |
* | "Not seen in this conversation" |
*
*/
export const report_engagement_unseen: __ParaglideOptionalMessage<Report_Engagement_UnseenInputs>;
/**
* | output |
* | --- |
* | "Uptake" |
*
*/
export const report_engagement_uptake: __ParaglideOptionalMessage<Report_Engagement_UptakeInputs>;
/**
* | output |
* | --- |
* | "Report generation failed — the model's response could not be parsed, or something else went wrong." |
*
*/
export const report_failed_other: __ParaglideOptionalMessage<Report_Failed_OtherInputs>;
/**
* | output |
* | --- |
* | "Report generation failed — ask your teacher to run it again." |
*
*/
export const report_failed_student: __ParaglideOptionalMessage<Report_Failed_StudentInputs>;
/**
* | output |
* | --- |
* | "Report generation timed out — the model did not respond in time." |
*
*/
export const report_failed_timeout: __ParaglideOptionalMessage<Report_Failed_TimeoutInputs>;
/**
* | output |
* | --- |
* | "Generating the report — check back in a moment…" |
*
*/
export const report_generating: __ParaglideOptionalMessage<Report_GeneratingInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Privacy_Tp_AiInputs = {};
export type Privacy_Tp_CloudflareInputs = {};
export type Privacy_Tp_EmailInputs = {};
export type Privacy_Tp_SsoInputs = {};
export type Privacy_Tp_Teacher_KeysInputs = {};
export type Privacy_Tp_VoiceInputs = {};
export type Profile_AvatarInputs = {};
export type Profile_Avatar_ApplyInputs = {};
export type Profile_Avatar_DiscardInputs = {};
export type Profile_Avatar_ErrorInputs = {};
export type Profile_Avatar_GraphiteInputs = {};
export type Profile_Avatar_InkInputs = {};
export type Profile_Avatar_MossInputs = {};
export type Profile_Avatar_OchreInputs = {};
export type Profile_Avatar_PreviewInputs = {};
export type Profile_Avatar_RemoveInputs = {};
export type Profile_Avatar_UploadInputs = {};
export type Profile_Avatar_VermilionInputs = {};
export type Profile_Avatar_ZoomInputs = {};
export type Profile_DescInputs = {};
export type Profile_ErrorInputs = {};
export type Profile_NameInputs = {};
export type Profile_SavedInputs = {};
export type Profile_TitleInputs = {};
export type Qr_AltInputs = {};
export type Register_Err_ValidationInputs = {};
export type Register_NameInputs = {};
export type Register_SubmitInputs = {};
export type Register_TitleInputs = {};
export type Report_AxesInputs = {};
export type Report_ClaimInputs = {};
export type Report_DoingInputs = {};
export type Report_EngagementInputs = {};
export type Report_Engagement_FocusInputs = {};
export type Report_Engagement_HintInputs = {};
export type Report_Engagement_LevelInputs = { level: NonNullable<unknown> };
export type Report_Engagement_PseudonymInputs = {};
export type Report_Engagement_ShareInputs = {};
export type Report_Engagement_Share_ClassInputs = {};
export type Report_Engagement_Share_FailedInputs = {};
export type Report_Engagement_Share_StudentInputs = {};
export type Report_Engagement_SubstanceInputs = {};
export type Report_Engagement_UnseenInputs = {};
export type Report_Engagement_UptakeInputs = {};
export type Report_Failed_OtherInputs = {};
export type Report_Failed_StudentInputs = {};
export type Report_Failed_TimeoutInputs = {};
export type Report_GeneratingInputs = {};
