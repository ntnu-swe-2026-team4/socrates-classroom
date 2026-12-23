import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "Joined {date}" |
*
*/
export const room_members_joined: __ParaglideMessage<Room_Members_JoinedInputs>;
/**
* | output |
* | --- |
* | "Remove" |
*
*/
export const room_members_remove: __ParaglideOptionalMessage<Room_Members_RemoveInputs>;
/**
* | output |
* | --- |
* | "They will lose access to this classroom. Their posts stay." |
*
*/
export const room_members_remove_body: __ParaglideOptionalMessage<Room_Members_Remove_BodyInputs>;
/**
* | output |
* | --- |
* | "Remove {name} from this classroom?" |
*
*/
export const room_members_remove_title: __ParaglideMessage<Room_Members_Remove_TitleInputs>;
/**
* | output |
* | --- |
* | "Students" |
*
*/
export const room_members_students: __ParaglideOptionalMessage<Room_Members_StudentsInputs>;
/**
* | output |
* | --- |
* | "Teacher" |
*
*/
export const room_members_teacher: __ParaglideOptionalMessage<Room_Members_TeacherInputs>;
/**
* | output |
* | --- |
* | "You" |
*
*/
export const room_members_you: __ParaglideOptionalMessage<Room_Members_YouInputs>;
/**
* | output |
* | --- |
* | "My reports" |
*
*/
export const room_my_reports: __ParaglideOptionalMessage<Room_My_ReportsInputs>;
/**
* | output |
* | --- |
* | "You don’t have any reports yet." |
*
*/
export const room_my_reports_empty: __ParaglideOptionalMessage<Room_My_Reports_EmptyInputs>;
/**
* | output |
* | --- |
* | "Remove {name}" |
*
*/
export const room_remove_named: __ParaglideMessage<Room_Remove_NamedInputs>;
/**
* | output |
* | --- |
* | "Deleted account" |
*
*/
export const room_removed_author: __ParaglideOptionalMessage<Room_Removed_AuthorInputs>;
/**
* | output |
* | --- |
* | "Try again" |
*
*/
export const room_retry: __ParaglideOptionalMessage<Room_RetryInputs>;
/**
* | output |
* | --- |
* | "Send" |
*
*/
export const room_send: __ParaglideOptionalMessage<Room_SendInputs>;
/**
* | output |
* | --- |
* | "Ctrl + Enter to send" |
*
*/
export const room_submit_hint: __ParaglideOptionalMessage<Room_Submit_HintInputs>;
/**
* | output |
* | --- |
* | "Announcements" |
*
*/
export const room_tab_announcements: __ParaglideOptionalMessage<Room_Tab_AnnouncementsInputs>;
/**
* | output |
* | --- |
* | "Discussion" |
*
*/
export const room_tab_board: __ParaglideOptionalMessage<Room_Tab_BoardInputs>;
/**
* | output |
* | --- |
* | "Calendar" |
*
*/
export const room_tab_calendar: __ParaglideOptionalMessage<Room_Tab_CalendarInputs>;
/**
* | output |
* | --- |
* | "Members" |
*
*/
export const room_tab_members: __ParaglideOptionalMessage<Room_Tab_MembersInputs>;
/**
* | output |
* | --- |
* | "Topics" |
*
*/
export const room_tab_topics: __ParaglideOptionalMessage<Room_Tab_TopicsInputs>;
/**
* | output |
* | --- |
* | "Classroom sections" |
*
*/
export const room_tabs: __ParaglideOptionalMessage<Room_TabsInputs>;
/**
* | output |
* | --- |
* | "Teacher" |
*
*/
export const room_teacher_badge: __ParaglideOptionalMessage<Room_Teacher_BadgeInputs>;
/**
* | output |
* | --- |
* | "Review the current version and what changed across releases." |
*
*/
export const settings_changelog_desc: __ParaglideOptionalMessage<Settings_Changelog_DescInputs>;
/**
* | output |
* | --- |
* | "View release notes" |
*
*/
export const settings_changelog_open: __ParaglideOptionalMessage<Settings_Changelog_OpenInputs>;
/**
* | output |
* | --- |
* | "Release notes" |
*
*/
export const settings_changelog_title: __ParaglideOptionalMessage<Settings_Changelog_TitleInputs>;
/**
* | output |
* | --- |
* | "Add a key or model" |
*
*/
export const settings_keys_add: __ParaglideOptionalMessage<Settings_Keys_AddInputs>;
/**
* | output |
* | --- |
* | "Add model entry" |
*
*/
export const settings_keys_add_model: __ParaglideOptionalMessage<Settings_Keys_Add_ModelInputs>;
/**
* | output |
* | --- |
* | "+ Add a provider" |
*
*/
export const settings_keys_add_provider: __ParaglideOptionalMessage<Settings_Keys_Add_ProviderInputs>;
/**
* | output |
* | --- |
* | "Add a provider" |
*
*/
export const settings_keys_add_title: __ParaglideOptionalMessage<Settings_Keys_Add_TitleInputs>;
/**
* | output |
* | --- |
* | "key saved" |
*
*/
export const settings_keys_added: __ParaglideOptionalMessage<Settings_Keys_AddedInputs>;
/**
* | output |
* | --- |
* | "{name} is already added — open it" |
*
*/
export const settings_keys_added_open: __ParaglideMessage<Settings_Keys_Added_OpenInputs>;
/**
* | output |
* | --- |
* | "Back" |
*
*/
export const settings_keys_back: __ParaglideOptionalMessage<Settings_Keys_BackInputs>;
/**
* | output |
* | --- |
* | "Cancel" |
*
*/
export const settings_keys_cancel: __ParaglideOptionalMessage<Settings_Keys_CancelInputs>;
/**
* | output |
* | --- |
* | "Close" |
*
*/
export const settings_keys_close: __ParaglideOptionalMessage<Settings_Keys_CloseInputs>;
/**
* | output |
* | --- |
* | "{n} at once" |
*
*/
export const settings_keys_concurrency: __ParaglideMessage<Settings_Keys_ConcurrencyInputs>;
/**
* | output |
* | --- |
* | "Follow default" |
*
*/
export const settings_keys_concurrency_default: __ParaglideOptionalMessage<Settings_Keys_Concurrency_DefaultInputs>;
/**
* | output |
* | --- |
* | "Save concurrency limit" |
*
*/
export const settings_keys_concurrency_save: __ParaglideOptionalMessage<Settings_Keys_Concurrency_SaveInputs>;
/**
* | output |
* | --- |
* | "This deletes the key and every model entry on it — their order and concurrency settings go with them, and the key must be pasted again." |
*
*/
export const settings_keys_confirm_delete_provider_message: __ParaglideOptionalMessage<Settings_Keys_Confirm_Delete_Provider_MessageInputs>;
/**
* | output |
* | --- |
* | "Remove {name}?" |
*
*/
export const settings_keys_confirm_delete_provider_title: __ParaglideMessage<Settings_Keys_Confirm_Delete_Provider_TitleInputs>;
/**
* | output |
* | --- |
* | "Remove" |
*
*/
export const settings_keys_confirm_remove: __ParaglideOptionalMessage<Settings_Keys_Confirm_RemoveInputs>;
/**
* | output |
* | --- |
* | "This model entry is removed from your chain; you can add it back later." |
*
*/
export const settings_keys_confirm_remove_model_message: __ParaglideOptionalMessage<Settings_Keys_Confirm_Remove_Model_MessageInputs>;
/**
* | output |
* | --- |
* | "Remove model {model}?" |
*
*/
export const settings_keys_confirm_remove_model_title: __ParaglideMessage<Settings_Keys_Confirm_Remove_Model_TitleInputs>;
/**
* | output |
* | --- |
* | "Delete provider" |
*
*/
export const settings_keys_delete: __ParaglideOptionalMessage<Settings_Keys_DeleteInputs>;
/**
* | output |
* | --- |
* | "“{name}” will be removed from the priority order." |
*
*/
export const settings_keys_delete_body: __ParaglideMessage<Settings_Keys_Delete_BodyInputs>;
/**
* | output |
* | --- |
* | "Delete this entry?" |
*
*/
export const settings_keys_delete_title: __ParaglideOptionalMessage<Settings_Keys_Delete_TitleInputs>;
/**
* | output |
* | --- |
* | "Your API keys take priority for solo dialogue and for dialogue and reports in classrooms you own. Add one key per provider with multiple models. Drag to chan..." |
*
*/
export const settings_keys_desc: __ParaglideOptionalMessage<Settings_Keys_DescInputs>;
/**
* | output |
* | --- |
* | "Drag to reorder — the higher one is tried first" |
*
*/
export const settings_keys_drag: __ParaglideOptionalMessage<Settings_Keys_DragInputs>;
/**
* | output |
* | --- |
* | "Drag the handle to reorder" |
*
*/
export const settings_keys_drag_hint: __ParaglideOptionalMessage<Settings_Keys_Drag_HintInputs>;
/**
* | output |
* | --- |
* | "Edit concurrency limit" |
*
*/
export const settings_keys_edit_concurrency: __ParaglideOptionalMessage<Settings_Keys_Edit_ConcurrencyInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Room_Members_JoinedInputs = { date: NonNullable<unknown> };
export type Room_Members_RemoveInputs = {};
export type Room_Members_Remove_BodyInputs = {};
export type Room_Members_Remove_TitleInputs = { name: NonNullable<unknown> };
export type Room_Members_StudentsInputs = {};
export type Room_Members_TeacherInputs = {};
export type Room_Members_YouInputs = {};
export type Room_My_ReportsInputs = {};
export type Room_My_Reports_EmptyInputs = {};
export type Room_Remove_NamedInputs = { name: NonNullable<unknown> };
export type Room_Removed_AuthorInputs = {};
export type Room_RetryInputs = {};
export type Room_SendInputs = {};
export type Room_Submit_HintInputs = {};
export type Room_Tab_AnnouncementsInputs = {};
export type Room_Tab_BoardInputs = {};
export type Room_Tab_CalendarInputs = {};
export type Room_Tab_MembersInputs = {};
export type Room_Tab_TopicsInputs = {};
export type Room_TabsInputs = {};
export type Room_Teacher_BadgeInputs = {};
export type Settings_Changelog_DescInputs = {};
export type Settings_Changelog_OpenInputs = {};
export type Settings_Changelog_TitleInputs = {};
export type Settings_Keys_AddInputs = {};
export type Settings_Keys_Add_ModelInputs = {};
export type Settings_Keys_Add_ProviderInputs = {};
export type Settings_Keys_Add_TitleInputs = {};
export type Settings_Keys_AddedInputs = {};
export type Settings_Keys_Added_OpenInputs = { name: NonNullable<unknown> };
export type Settings_Keys_BackInputs = {};
export type Settings_Keys_CancelInputs = {};
export type Settings_Keys_CloseInputs = {};
export type Settings_Keys_ConcurrencyInputs = { n: NonNullable<unknown> };
export type Settings_Keys_Concurrency_DefaultInputs = {};
export type Settings_Keys_Concurrency_SaveInputs = {};
export type Settings_Keys_Confirm_Delete_Provider_MessageInputs = {};
export type Settings_Keys_Confirm_Delete_Provider_TitleInputs = { name: NonNullable<unknown> };
export type Settings_Keys_Confirm_RemoveInputs = {};
export type Settings_Keys_Confirm_Remove_Model_MessageInputs = {};
export type Settings_Keys_Confirm_Remove_Model_TitleInputs = { model: NonNullable<unknown> };
export type Settings_Keys_DeleteInputs = {};
export type Settings_Keys_Delete_BodyInputs = { name: NonNullable<unknown> };
export type Settings_Keys_Delete_TitleInputs = {};
export type Settings_Keys_DescInputs = {};
export type Settings_Keys_DragInputs = {};
export type Settings_Keys_Drag_HintInputs = {};
export type Settings_Keys_Edit_ConcurrencyInputs = {};
