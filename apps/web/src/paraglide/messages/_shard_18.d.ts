import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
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
/**
* | output |
* | --- |
* | "Post" |
*
*/
export const room_announce_publish: __ParaglideOptionalMessage<Room_Announce_PublishInputs>;
/**
* | output |
* | --- |
* | "Delete this reply?" |
*
*/
export const room_board_delete_reply_title: __ParaglideOptionalMessage<Room_Board_Delete_Reply_TitleInputs>;
/**
* | output |
* | --- |
* | "All of its replies will be deleted too. This can't be undone." |
*
*/
export const room_board_delete_thread_body: __ParaglideOptionalMessage<Room_Board_Delete_Thread_BodyInputs>;
/**
* | output |
* | --- |
* | "Delete this thread?" |
*
*/
export const room_board_delete_thread_title: __ParaglideOptionalMessage<Room_Board_Delete_Thread_TitleInputs>;
/**
* | output |
* | --- |
* | "No discussions yet — start the first one." |
*
*/
export const room_board_empty: __ParaglideOptionalMessage<Room_Board_EmptyInputs>;
/**
* | output |
* | --- |
* | "Hide replies" |
*
*/
export const room_board_hide_replies: __ParaglideOptionalMessage<Room_Board_Hide_RepliesInputs>;
/**
* | output |
* | --- |
* | "Ask a question or share an idea with the class…" |
*
*/
export const room_board_placeholder: __ParaglideOptionalMessage<Room_Board_PlaceholderInputs>;
/**
* | output |
* | --- |
* | "Post" |
*
*/
export const room_board_post: __ParaglideOptionalMessage<Room_Board_PostInputs>;
/**
* | output |
* | --- |
* | "{n} replies" |
*
*/
export const room_board_replies: __ParaglideMessage<Room_Board_RepliesInputs>;
/**
* | output |
* | --- |
* | "Reply" |
*
*/
export const room_board_reply: __ParaglideOptionalMessage<Room_Board_ReplyInputs>;
/**
* | output |
* | --- |
* | "Write a reply…" |
*
*/
export const room_board_reply_placeholder: __ParaglideOptionalMessage<Room_Board_Reply_PlaceholderInputs>;
/**
* | output |
* | --- |
* | "Couldn’t copy the link. Select it above to copy it manually." |
*
*/
export const room_copy_failed: __ParaglideOptionalMessage<Room_Copy_FailedInputs>;
/**
* | output |
* | --- |
* | "Delete" |
*
*/
export const room_delete: __ParaglideOptionalMessage<Room_DeleteInputs>;
/**
* | output |
* | --- |
* | "This can't be undone." |
*
*/
export const room_delete_body: __ParaglideOptionalMessage<Room_Delete_BodyInputs>;
/**
* | output |
* | --- |
* | "Join classroom" |
*
*/
export const room_invite_accept_classroom: __ParaglideOptionalMessage<Room_Invite_Accept_ClassroomInputs>;
/**
* | output |
* | --- |
* | "Join classroom and activity" |
*
*/
export const room_invite_accept_combined: __ParaglideOptionalMessage<Room_Invite_Accept_CombinedInputs>;
/**
* | output |
* | --- |
* | "Activity" |
*
*/
export const room_invite_activity: __ParaglideOptionalMessage<Room_Invite_ActivityInputs>;
/**
* | output |
* | --- |
* | "Join the classroom" |
*
*/
export const room_invite_classroom: __ParaglideOptionalMessage<Room_Invite_ClassroomInputs>;
/**
* | output |
* | --- |
* | "Join the classroom and activity" |
*
*/
export const room_invite_classroom_activity: __ParaglideOptionalMessage<Room_Invite_Classroom_ActivityInputs>;
/**
* | output |
* | --- |
* | "Expired" |
*
*/
export const room_invite_expired: __ParaglideOptionalMessage<Room_Invite_ExpiredInputs>;
/**
* | output |
* | --- |
* | "Expires {date}" |
*
*/
export const room_invite_expires: __ParaglideMessage<Room_Invite_ExpiresInputs>;
/**
* | output |
* | --- |
* | "Join the activity as a guest" |
*
*/
export const room_invite_guest: __ParaglideOptionalMessage<Room_Invite_GuestInputs>;
/**
* | output |
* | --- |
* | "Start a live activity to create an invitation for it." |
*
*/
export const room_invite_no_activity: __ParaglideOptionalMessage<Room_Invite_No_ActivityInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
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
export type Room_Announce_PublishInputs = {};
export type Room_Board_Delete_Reply_TitleInputs = {};
export type Room_Board_Delete_Thread_BodyInputs = {};
export type Room_Board_Delete_Thread_TitleInputs = {};
export type Room_Board_EmptyInputs = {};
export type Room_Board_Hide_RepliesInputs = {};
export type Room_Board_PlaceholderInputs = {};
export type Room_Board_PostInputs = {};
export type Room_Board_RepliesInputs = { n: NonNullable<unknown> };
export type Room_Board_ReplyInputs = {};
export type Room_Board_Reply_PlaceholderInputs = {};
export type Room_Copy_FailedInputs = {};
export type Room_DeleteInputs = {};
export type Room_Delete_BodyInputs = {};
export type Room_Invite_Accept_ClassroomInputs = {};
export type Room_Invite_Accept_CombinedInputs = {};
export type Room_Invite_ActivityInputs = {};
export type Room_Invite_ClassroomInputs = {};
export type Room_Invite_Classroom_ActivityInputs = {};
export type Room_Invite_ExpiredInputs = {};
export type Room_Invite_ExpiresInputs = { date: NonNullable<unknown> };
export type Room_Invite_GuestInputs = {};
export type Room_Invite_No_ActivityInputs = {};
