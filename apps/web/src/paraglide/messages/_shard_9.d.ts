import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "Lifted by {actor} · {time}" |
*
*/
export const disposition_revoked: __ParaglideMessage<Disposition_RevokedInputs>;
/**
* | output |
* | --- |
* | "Classroom: {classroom}" |
*
*/
export const disposition_scope: __ParaglideMessage<Disposition_ScopeInputs>;
/**
* | output |
* | --- |
* | "Active" |
*
*/
export const disposition_status_active: __ParaglideOptionalMessage<Disposition_Status_ActiveInputs>;
/**
* | output |
* | --- |
* | "Expired" |
*
*/
export const disposition_status_expired: __ParaglideOptionalMessage<Disposition_Status_ExpiredInputs>;
/**
* | output |
* | --- |
* | "Revoked" |
*
*/
export const disposition_status_revoked: __ParaglideOptionalMessage<Disposition_Status_RevokedInputs>;
/**
* | output |
* | --- |
* | "Mute until" |
*
*/
export const disposition_until: __ParaglideOptionalMessage<Disposition_UntilInputs>;
/**
* | output |
* | --- |
* | "End discussion" |
*
*/
export const dlg_conclude: __ParaglideOptionalMessage<Dlg_ConcludeInputs>;
/**
* | output |
* | --- |
* | "The discussion has reached a natural close. You can end it now." |
*
*/
export const dlg_conclude_hint: __ParaglideOptionalMessage<Dlg_Conclude_HintInputs>;
/**
* | output |
* | --- |
* | "The discussion has ended; the dialogue is closed." |
*
*/
export const dlg_concluded: __ParaglideOptionalMessage<Dlg_ConcludedInputs>;
/**
* | output |
* | --- |
* | "Connecting…" |
*
*/
export const dlg_connecting: __ParaglideOptionalMessage<Dlg_ConnectingInputs>;
/**
* | output |
* | --- |
* | "Diagram" |
*
*/
export const dlg_diagram_alt: __ParaglideOptionalMessage<Dlg_Diagram_AltInputs>;
/**
* | output |
* | --- |
* | "You are banned from participating in this classroom." |
*
*/
export const dlg_err_banned: __ParaglideOptionalMessage<Dlg_Err_BannedInputs>;
/**
* | output |
* | --- |
* | "The activity has ended; the dialogue is closed." |
*
*/
export const dlg_err_finished: __ParaglideOptionalMessage<Dlg_Err_FinishedInputs>;
/**
* | output |
* | --- |
* | "You are muted. You can read the dialogue but cannot send messages." |
*
*/
export const dlg_err_muted: __ParaglideOptionalMessage<Dlg_Err_MutedInputs>;
/**
* | output |
* | --- |
* | "This session has expired. Reload the page to continue." |
*
*/
export const dlg_err_reload: __ParaglideOptionalMessage<Dlg_Err_ReloadInputs>;
/**
* | output |
* | --- |
* | "The response was interrupted. Please try again." |
*
*/
export const dlg_error: __ParaglideOptionalMessage<Dlg_ErrorInputs>;
/**
* | output |
* | --- |
* | "Hold to talk" |
*
*/
export const dlg_hold_to_talk: __ParaglideOptionalMessage<Dlg_Hold_To_TalkInputs>;
/**
* | output |
* | --- |
* | "or type…" |
*
*/
export const dlg_input_placeholder: __ParaglideOptionalMessage<Dlg_Input_PlaceholderInputs>;
/**
* | output |
* | --- |
* | "Read the question below, then say your first judgment and the reason behind it. There are no standard answers here and nothing is graded — Socrates will keep..." |
*
*/
export const dlg_intro_guidance: __ParaglideOptionalMessage<Dlg_Intro_GuidanceInputs>;
/**
* | output |
* | --- |
* | "The question" |
*
*/
export const dlg_intro_statement_label: __ParaglideOptionalMessage<Dlg_Intro_Statement_LabelInputs>;
/**
* | output |
* | --- |
* | "Listening…" |
*
*/
export const dlg_listening: __ParaglideOptionalMessage<Dlg_ListeningInputs>;
/**
* | output |
* | --- |
* | "Load earlier messages" |
*
*/
export const dlg_load_earlier: __ParaglideOptionalMessage<Dlg_Load_EarlierInputs>;
/**
* | output |
* | --- |
* | "Load missing messages" |
*
*/
export const dlg_load_missing: __ParaglideOptionalMessage<Dlg_Load_MissingInputs>;
/**
* | output |
* | --- |
* | "You didn't take part in this activity, so there is no dialogue to review." |
*
*/
export const dlg_not_participated: __ParaglideOptionalMessage<Dlg_Not_ParticipatedInputs>;
/**
* | output |
* | --- |
* | "Connection lost — the conversation resumes once it reconnects" |
*
*/
export const dlg_offline: __ParaglideOptionalMessage<Dlg_OfflineInputs>;
/**
* | output |
* | --- |
* | "Reconnect" |
*
*/
export const dlg_reconnect: __ParaglideOptionalMessage<Dlg_ReconnectInputs>;
/**
* | output |
* | --- |
* | "Replay" |
*
*/
export const dlg_replay: __ParaglideOptionalMessage<Dlg_ReplayInputs>;
/**
* | output |
* | --- |
* | "Retry" |
*
*/
export const dlg_retry: __ParaglideOptionalMessage<Dlg_RetryInputs>;
/**
* | output |
* | --- |
* | "Socrates" |
*
*/
export const dlg_socrates: __ParaglideOptionalMessage<Dlg_SocratesInputs>;
/**
* | output |
* | --- |
* | "Speaking…" |
*
*/
export const dlg_speaking: __ParaglideOptionalMessage<Dlg_SpeakingInputs>;
/**
* | output |
* | --- |
* | "Writing the reply…" |
*
*/
export const dlg_streaming: __ParaglideOptionalMessage<Dlg_StreamingInputs>;
/**
* | output |
* | --- |
* | "Tap to interrupt" |
*
*/
export const dlg_tap_to_interrupt: __ParaglideOptionalMessage<Dlg_Tap_To_InterruptInputs>;
/**
* | output |
* | --- |
* | "Type instead" |
*
*/
export const dlg_text_mode: __ParaglideOptionalMessage<Dlg_Text_ModeInputs>;
/**
* | output |
* | --- |
* | "Thinking…" |
*
*/
export const dlg_thinking: __ParaglideOptionalMessage<Dlg_ThinkingInputs>;
/**
* | output |
* | --- |
* | "Dialogue" |
*
*/
export const dlg_title: __ParaglideOptionalMessage<Dlg_TitleInputs>;
/**
* | output |
* | --- |
* | "Classroom dialogue" |
*
*/
export const dlg_topic_eyebrow: __ParaglideOptionalMessage<Dlg_Topic_EyebrowInputs>;
/**
* | output |
* | --- |
* | "Transcribing…" |
*
*/
export const dlg_transcribing: __ParaglideOptionalMessage<Dlg_TranscribingInputs>;
/**
* | output |
* | --- |
* | "Audio playback failed." |
*
*/
export const dlg_tts_failed: __ParaglideOptionalMessage<Dlg_Tts_FailedInputs>;
/**
* | output |
* | --- |
* | "Something else is being read aloud, so this reply wasn’t spoken." |
*
*/
export const dlg_tts_skipped: __ParaglideOptionalMessage<Dlg_Tts_SkippedInputs>;
/**
* | output |
* | --- |
* | "Voice mode" |
*
*/
export const dlg_voice_mode: __ParaglideOptionalMessage<Dlg_Voice_ModeInputs>;
/**
* | output |
* | --- |
* | "Teacher tools" |
*
*/
export const eyebrow_teacher: __ParaglideOptionalMessage<Eyebrow_TeacherInputs>;
/**
* | output |
* | --- |
* | "Enter the email you signed up with and we will send you a link to reset your password." |
*
*/
export const forgot_hint: __ParaglideOptionalMessage<Forgot_HintInputs>;
/**
* | output |
* | --- |
* | "If an account uses this email, we have sent a reset link. It expires in {minutes} minutes." |
*
*/
export const forgot_sent: __ParaglideMessage<Forgot_SentInputs>;
/**
* | output |
* | --- |
* | "Send reset link" |
*
*/
export const forgot_submit: __ParaglideOptionalMessage<Forgot_SubmitInputs>;
/**
* | output |
* | --- |
* | "Forgot your password?" |
*
*/
export const forgot_title: __ParaglideOptionalMessage<Forgot_TitleInputs>;
/**
* | output |
* | --- |
* | "Good afternoon" |
*
*/
export const greet_afternoon: __ParaglideOptionalMessage<Greet_AfternoonInputs>;
/**
* | output |
* | --- |
* | "Good evening" |
*
*/
export const greet_evening: __ParaglideOptionalMessage<Greet_EveningInputs>;
/**
* | output |
* | --- |
* | "Good morning" |
*
*/
export const greet_morning: __ParaglideOptionalMessage<Greet_MorningInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Disposition_RevokedInputs = { actor: NonNullable<unknown>, time: NonNullable<unknown> };
export type Disposition_ScopeInputs = { classroom: NonNullable<unknown> };
export type Disposition_Status_ActiveInputs = {};
export type Disposition_Status_ExpiredInputs = {};
export type Disposition_Status_RevokedInputs = {};
export type Disposition_UntilInputs = {};
export type Dlg_ConcludeInputs = {};
export type Dlg_Conclude_HintInputs = {};
export type Dlg_ConcludedInputs = {};
export type Dlg_ConnectingInputs = {};
export type Dlg_Diagram_AltInputs = {};
export type Dlg_Err_BannedInputs = {};
export type Dlg_Err_FinishedInputs = {};
export type Dlg_Err_MutedInputs = {};
export type Dlg_Err_ReloadInputs = {};
export type Dlg_ErrorInputs = {};
export type Dlg_Hold_To_TalkInputs = {};
export type Dlg_Input_PlaceholderInputs = {};
export type Dlg_Intro_GuidanceInputs = {};
export type Dlg_Intro_Statement_LabelInputs = {};
export type Dlg_ListeningInputs = {};
export type Dlg_Load_EarlierInputs = {};
export type Dlg_Load_MissingInputs = {};
export type Dlg_Not_ParticipatedInputs = {};
export type Dlg_OfflineInputs = {};
export type Dlg_ReconnectInputs = {};
export type Dlg_ReplayInputs = {};
export type Dlg_RetryInputs = {};
export type Dlg_SocratesInputs = {};
export type Dlg_SpeakingInputs = {};
export type Dlg_StreamingInputs = {};
export type Dlg_Tap_To_InterruptInputs = {};
export type Dlg_Text_ModeInputs = {};
export type Dlg_ThinkingInputs = {};
export type Dlg_TitleInputs = {};
export type Dlg_Topic_EyebrowInputs = {};
export type Dlg_TranscribingInputs = {};
export type Dlg_Tts_FailedInputs = {};
export type Dlg_Tts_SkippedInputs = {};
export type Dlg_Voice_ModeInputs = {};
export type Eyebrow_TeacherInputs = {};
export type Forgot_HintInputs = {};
export type Forgot_SentInputs = { minutes: NonNullable<unknown> };
export type Forgot_SubmitInputs = {};
export type Forgot_TitleInputs = {};
export type Greet_AfternoonInputs = {};
export type Greet_EveningInputs = {};
export type Greet_MorningInputs = {};
