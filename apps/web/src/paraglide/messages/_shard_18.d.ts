import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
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
/**
* | output |
* | --- |
* | "Group" |
*
*/
export const report_group: __ParaglideOptionalMessage<Report_GroupInputs>;
/**
* | output |
* | --- |
* | "Individual" |
*
*/
export const report_individual: __ParaglideOptionalMessage<Report_IndividualInputs>;
/**
* | output |
* | --- |
* | "No analysis available" |
*
*/
export const report_no_data: __ParaglideOptionalMessage<Report_No_DataInputs>;
/**
* | output |
* | --- |
* | "This discussion is still running. The report is created once it ends." |
*
*/
export const report_not_finished: __ParaglideOptionalMessage<Report_Not_FinishedInputs>;
/**
* | output |
* | --- |
* | "Class overview" |
*
*/
export const report_overview: __ParaglideOptionalMessage<Report_OverviewInputs>;
/**
* | output |
* | --- |
* | "The class report failed to generate (retryable); the completed individual reports follow." |
*
*/
export const report_partial: __ParaglideOptionalMessage<Report_PartialInputs>;
/**
* | output |
* | --- |
* | "Download all student reports PDF" |
*
*/
export const report_pdf_all: __ParaglideOptionalMessage<Report_Pdf_AllInputs>;
/**
* | output |
* | --- |
* | "Could not download the PDF. Try again." |
*
*/
export const report_pdf_error: __ParaglideOptionalMessage<Report_Pdf_ErrorInputs>;
/**
* | output |
* | --- |
* | "Preparing PDF…" |
*
*/
export const report_pdf_generating: __ParaglideOptionalMessage<Report_Pdf_GeneratingInputs>;
/**
* | output |
* | --- |
* | "Download group report PDF" |
*
*/
export const report_pdf_group: __ParaglideOptionalMessage<Report_Pdf_GroupInputs>;
/**
* | output |
* | --- |
* | "Page {page} of {pages}" |
*
*/
export const report_pdf_page: __ParaglideMessage<Report_Pdf_PageInputs>;
/**
* | output |
* | --- |
* | "Download student report PDF" |
*
*/
export const report_pdf_person: __ParaglideOptionalMessage<Report_Pdf_PersonInputs>;
/**
* | output |
* | --- |
* | "All student reports" |
*
*/
export const report_pdf_title_all: __ParaglideOptionalMessage<Report_Pdf_Title_AllInputs>;
/**
* | output |
* | --- |
* | "Class discussion report" |
*
*/
export const report_pdf_title_group: __ParaglideOptionalMessage<Report_Pdf_Title_GroupInputs>;
/**
* | output |
* | --- |
* | "Individual discussion report" |
*
*/
export const report_pdf_title_person: __ParaglideOptionalMessage<Report_Pdf_Title_PersonInputs>;
/**
* | output |
* | --- |
* | "Position {at}" |
*
*/
export const report_position: __ParaglideMessage<Report_PositionInputs>;
/**
* | output |
* | --- |
* | "My positions" |
*
*/
export const report_positions: __ParaglideOptionalMessage<Report_PositionsInputs>;
/**
* | output |
* | --- |
* | "{n}% generated" |
*
*/
export const report_progress: __ParaglideMessage<Report_ProgressInputs>;
/**
* | output |
* | --- |
* | "Reason" |
*
*/
export const report_reason: __ParaglideOptionalMessage<Report_ReasonInputs>;
/**
* | output |
* | --- |
* | "Regenerate report" |
*
*/
export const report_regenerate: __ParaglideOptionalMessage<Report_RegenerateInputs>;
/**
* | output |
* | --- |
* | "Retry" |
*
*/
export const report_retry: __ParaglideOptionalMessage<Report_RetryInputs>;
/**
* | output |
* | --- |
* | "Argument summary" |
*
*/
export const report_summary: __ParaglideOptionalMessage<Report_SummaryInputs>;
/**
* | output |
* | --- |
* | "Tension" |
*
*/
export const report_tension: __ParaglideOptionalMessage<Report_TensionInputs>;
/**
* | output |
* | --- |
* | "Class report" |
*
*/
export const report_title: __ParaglideOptionalMessage<Report_TitleInputs>;
/**
* | output |
* | --- |
* | "Line {turns}" |
*
*/
export const report_turn_ref: __ParaglideMessage<Report_Turn_RefInputs>;
/**
* | output |
* | --- |
* | "Not yet stated" |
*
*/
export const report_unstated: __ParaglideOptionalMessage<Report_UnstatedInputs>;
/**
* | output |
* | --- |
* | "Violations" |
*
*/
export const report_violations: __ParaglideOptionalMessage<Report_ViolationsInputs>;
/**
* | output |
* | --- |
* | "Your password has been updated. Sign in with the new password." |
*
*/
export const reset_done: __ParaglideOptionalMessage<Reset_DoneInputs>;
/**
* | output |
* | --- |
* | "This reset link is invalid or has expired." |
*
*/
export const reset_invalid: __ParaglideOptionalMessage<Reset_InvalidInputs>;
/**
* | output |
* | --- |
* | "New password" |
*
*/
export const reset_new_password: __ParaglideOptionalMessage<Reset_New_PasswordInputs>;
/**
* | output |
* | --- |
* | "Request a new link" |
*
*/
export const reset_request_again: __ParaglideOptionalMessage<Reset_Request_AgainInputs>;
/**
* | output |
* | --- |
* | "Set new password" |
*
*/
export const reset_submit: __ParaglideOptionalMessage<Reset_SubmitInputs>;
/**
* | output |
* | --- |
* | "Reset your password" |
*
*/
export const reset_title: __ParaglideOptionalMessage<Reset_TitleInputs>;
/**
* | output |
* | --- |
* | "Admin" |
*
*/
export const role_admin: __ParaglideOptionalMessage<Role_AdminInputs>;
/**
* | output |
* | --- |
* | "No other activities yet." |
*
*/
export const room_activity_empty: __ParaglideOptionalMessage<Room_Activity_EmptyInputs>;
/**
* | output |
* | --- |
* | "Activity history" |
*
*/
export const room_activity_history: __ParaglideOptionalMessage<Room_Activity_HistoryInputs>;
/**
* | output |
* | --- |
* | "Test" |
*
*/
export const room_activity_test: __ParaglideOptionalMessage<Room_Activity_TestInputs>;
/**
* | output |
* | --- |
* | "Delete this announcement?" |
*
*/
export const room_announce_delete_title: __ParaglideOptionalMessage<Room_Announce_Delete_TitleInputs>;
/**
* | output |
* | --- |
* | "No announcements yet." |
*
*/
export const room_announce_empty: __ParaglideOptionalMessage<Room_Announce_EmptyInputs>;
/**
* | output |
* | --- |
* | "Share an announcement with the class…" |
*
*/
export const room_announce_placeholder: __ParaglideOptionalMessage<Room_Announce_PlaceholderInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Report_Engagement_Share_StudentInputs = {};
export type Report_Engagement_SubstanceInputs = {};
export type Report_Engagement_UnseenInputs = {};
export type Report_Engagement_UptakeInputs = {};
export type Report_Failed_OtherInputs = {};
export type Report_Failed_StudentInputs = {};
export type Report_Failed_TimeoutInputs = {};
export type Report_GeneratingInputs = {};
export type Report_GroupInputs = {};
export type Report_IndividualInputs = {};
export type Report_No_DataInputs = {};
export type Report_Not_FinishedInputs = {};
export type Report_OverviewInputs = {};
export type Report_PartialInputs = {};
export type Report_Pdf_AllInputs = {};
export type Report_Pdf_ErrorInputs = {};
export type Report_Pdf_GeneratingInputs = {};
export type Report_Pdf_GroupInputs = {};
export type Report_Pdf_PageInputs = { page: NonNullable<unknown>, pages: NonNullable<unknown> };
export type Report_Pdf_PersonInputs = {};
export type Report_Pdf_Title_AllInputs = {};
export type Report_Pdf_Title_GroupInputs = {};
export type Report_Pdf_Title_PersonInputs = {};
export type Report_PositionInputs = { at: NonNullable<unknown> };
export type Report_PositionsInputs = {};
export type Report_ProgressInputs = { n: NonNullable<unknown> };
export type Report_ReasonInputs = {};
export type Report_RegenerateInputs = {};
export type Report_RetryInputs = {};
export type Report_SummaryInputs = {};
export type Report_TensionInputs = {};
export type Report_TitleInputs = {};
export type Report_Turn_RefInputs = { turns: NonNullable<unknown> };
export type Report_UnstatedInputs = {};
export type Report_ViolationsInputs = {};
export type Reset_DoneInputs = {};
export type Reset_InvalidInputs = {};
export type Reset_New_PasswordInputs = {};
export type Reset_Request_AgainInputs = {};
export type Reset_SubmitInputs = {};
export type Reset_TitleInputs = {};
export type Role_AdminInputs = {};
export type Room_Activity_EmptyInputs = {};
export type Room_Activity_HistoryInputs = {};
export type Room_Activity_TestInputs = {};
export type Room_Announce_Delete_TitleInputs = {};
export type Room_Announce_EmptyInputs = {};
export type Room_Announce_PlaceholderInputs = {};
