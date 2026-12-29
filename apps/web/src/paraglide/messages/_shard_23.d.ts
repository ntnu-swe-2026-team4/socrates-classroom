import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
/**
* | output |
* | --- |
* | "The value-axis setting changed. Review the current mode before starting again." |
*
*/
export const setup_axes_policy_changed: __ParaglideOptionalMessage<Setup_Axes_Policy_ChangedInputs>;
/**
* | output |
* | --- |
* | "Add an axis" |
*
*/
export const setup_axis_add: __ParaglideOptionalMessage<Setup_Axis_AddInputs>;
/**
* | output |
* | --- |
* | "Axis names must differ." |
*
*/
export const setup_axis_duplicate: __ParaglideOptionalMessage<Setup_Axis_DuplicateInputs>;
/**
* | output |
* | --- |
* | "Left end" |
*
*/
export const setup_axis_left: __ParaglideOptionalMessage<Setup_Axis_LeftInputs>;
/**
* | output |
* | --- |
* | "What this axis asks" |
*
*/
export const setup_axis_name: __ParaglideOptionalMessage<Setup_Axis_NameInputs>;
/**
* | output |
* | --- |
* | "Remove this axis" |
*
*/
export const setup_axis_remove: __ParaglideOptionalMessage<Setup_Axis_RemoveInputs>;
/**
* | output |
* | --- |
* | "Right end" |
*
*/
export const setup_axis_right: __ParaglideOptionalMessage<Setup_Axis_RightInputs>;
/**
* | output |
* | --- |
* | "Classroom name" |
*
*/
export const setup_class_label: __ParaglideOptionalMessage<Setup_Class_LabelInputs>;
/**
* | output |
* | --- |
* | "e.g. Civics · Week 4" |
*
*/
export const setup_class_placeholder: __ParaglideOptionalMessage<Setup_Class_PlaceholderInputs>;
/**
* | output |
* | --- |
* | "Copied" |
*
*/
export const setup_copied: __ParaglideOptionalMessage<Setup_CopiedInputs>;
/**
* | output |
* | --- |
* | "Copy link" |
*
*/
export const setup_copy: __ParaglideOptionalMessage<Setup_CopyInputs>;
/**
* | output |
* | --- |
* | "Create classroom" |
*
*/
export const setup_create: __ParaglideOptionalMessage<Setup_CreateInputs>;
/**
* | output |
* | --- |
* | "New class" |
*
*/
export const setup_title: __ParaglideOptionalMessage<Setup_TitleInputs>;
/**
* | output |
* | --- |
* | "Add to topics" |
*
*/
export const setup_topic_add: __ParaglideOptionalMessage<Setup_Topic_AddInputs>;
/**
* | output |
* | --- |
* | "Added to the topic set" |
*
*/
export const setup_topic_added: __ParaglideOptionalMessage<Setup_Topic_AddedInputs>;
/**
* | output |
* | --- |
* | "AI generate" |
*
*/
export const setup_topic_ai: __ParaglideOptionalMessage<Setup_Topic_AiInputs>;
/**
* | output |
* | --- |
* | "Custom" |
*
*/
export const setup_topic_custom: __ParaglideOptionalMessage<Setup_Topic_CustomInputs>;
/**
* | output |
* | --- |
* | "Topic direction" |
*
*/
export const setup_topic_direction: __ParaglideOptionalMessage<Setup_Topic_DirectionInputs>;
/**
* | output |
* | --- |
* | "Generate" |
*
*/
export const setup_topic_generate: __ParaglideOptionalMessage<Setup_Topic_GenerateInputs>;
/**
* | output |
* | --- |
* | "Topic language" |
*
*/
export const setup_topic_language: __ParaglideOptionalMessage<Setup_Topic_LanguageInputs>;
/**
* | output |
* | --- |
* | "Statement under discussion" |
*
*/
export const setup_topic_statement: __ParaglideOptionalMessage<Setup_Topic_StatementInputs>;
/**
* | output |
* | --- |
* | "System topics" |
*
*/
export const setup_topic_system: __ParaglideOptionalMessage<Setup_Topic_SystemInputs>;
/**
* | output |
* | --- |
* | "Custom topic title" |
*
*/
export const setup_topic_title: __ParaglideOptionalMessage<Setup_Topic_TitleInputs>;
/**
* | output |
* | --- |
* | "This classroom has no topics yet." |
*
*/
export const setup_topics_empty: __ParaglideOptionalMessage<Setup_Topics_EmptyInputs>;
/**
* | output |
* | --- |
* | "The page failed to load. Please refresh." |
*
*/
export const shell_failure_body: __ParaglideOptionalMessage<Shell_Failure_BodyInputs>;
/**
* | output |
* | --- |
* | "Failed to load" |
*
*/
export const shell_failure_title: __ParaglideOptionalMessage<Shell_Failure_TitleInputs>;
/**
* | output |
* | --- |
* | "Mute interface sounds" |
*
*/
export const sound_off: __ParaglideOptionalMessage<Sound_OffInputs>;
/**
* | output |
* | --- |
* | "Unmute interface sounds" |
*
*/
export const sound_on: __ParaglideOptionalMessage<Sound_OnInputs>;
/**
* | output |
* | --- |
* | "Auto" |
*
*/
export const stance_cluster_auto: __ParaglideOptionalMessage<Stance_Cluster_AutoInputs>;
/**
* | output |
* | --- |
* | "{axis}: average position {at}" |
*
*/
export const stance_cluster_axis: __ParaglideMessage<Stance_Cluster_AxisInputs>;
/**
* | output |
* | --- |
* | "{n} groups" |
*
*/
export const stance_cluster_count: __ParaglideMessage<Stance_Cluster_CountInputs>;
/**
* | output |
* | --- |
* | "Fewer than 3 students took a position on all of these axes, so they cannot be grouped." |
*
*/
export const stance_cluster_few: __ParaglideOptionalMessage<Stance_Cluster_FewInputs>;
/**
* | output |
* | --- |
* | "Too many students to group on this view." |
*
*/
export const stance_cluster_many: __ParaglideOptionalMessage<Stance_Cluster_ManyInputs>;
/**
* | output |
* | --- |
* | "{n} students" |
*
*/
export const stance_cluster_members: __ParaglideMessage<Stance_Cluster_MembersInputs>;
/**
* | output |
* | --- |
* | "Group {n}" |
*
*/
export const stance_cluster_name: __ParaglideMessage<Stance_Cluster_NameInputs>;
/**
* | output |
* | --- |
* | "None" |
*
*/
export const stance_cluster_off: __ParaglideOptionalMessage<Stance_Cluster_OffInputs>;
/**
* | output |
* | --- |
* | "Not enough students for that many groups; showing {n}." |
*
*/
export const stance_cluster_short: __ParaglideMessage<Stance_Cluster_ShortInputs>;
/**
* | output |
* | --- |
* | "Groups" |
*
*/
export const stance_clusters: __ParaglideOptionalMessage<Stance_ClustersInputs>;
/**
* | output |
* | --- |
* | "No axis picked, so everyone sits in the middle. Pick an axis to spread them out." |
*
*/
export const stance_empty: __ParaglideOptionalMessage<Stance_EmptyInputs>;
/**
* | output |
* | --- |
* | "Each dot is one student. Pick up to {max} axes and the map unfolds from a line to a plane to a cube." |
*
*/
export const stance_hint: __ParaglideMessage<Stance_HintInputs>;
/**
* | output |
* | --- |
* | "did not talk about this axis" |
*
*/
export const stance_not_on_axis: __ParaglideOptionalMessage<Stance_Not_On_AxisInputs>;
/**
* | output |
* | --- |
* | "Hollow dots: the student did not talk about one of these axes. They sit in the middle of that axis and are left out of the groups." |
*
*/
export const stance_partial_note: __ParaglideOptionalMessage<Stance_Partial_NoteInputs>;
/**
* | output |
* | --- |
* | "Axes to unfold" |
*
*/
export const stance_pick_axes: __ParaglideOptionalMessage<Stance_Pick_AxesInputs>;
/**
* | output |
* | --- |
* | "Reset view" |
*
*/
export const stance_reset_view: __ParaglideOptionalMessage<Stance_Reset_ViewInputs>;
/**
* | output |
* | --- |
* | "Drag or use the arrow keys to turn" |
*
*/
export const stance_rotate_hint: __ParaglideOptionalMessage<Stance_Rotate_HintInputs>;
/**
* | output |
* | --- |
* | "Pick a dot to read that student's thinking on each axis." |
*
*/
export const stance_select_hint: __ParaglideOptionalMessage<Stance_Select_HintInputs>;
/**
* | output |
* | --- |
* | "Selected student" |
*
*/
export const stance_selected: __ParaglideOptionalMessage<Stance_SelectedInputs>;
/**
* | output |
* | --- |
* | "Stance map: {n} students across {axes} axes" |
*
*/
export const stance_stage_label: __ParaglideMessage<Stance_Stage_LabelInputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Setup_Axes_Policy_ChangedInputs = {};
export type Setup_Axis_AddInputs = {};
export type Setup_Axis_DuplicateInputs = {};
export type Setup_Axis_LeftInputs = {};
export type Setup_Axis_NameInputs = {};
export type Setup_Axis_RemoveInputs = {};
export type Setup_Axis_RightInputs = {};
export type Setup_Class_LabelInputs = {};
export type Setup_Class_PlaceholderInputs = {};
export type Setup_CopiedInputs = {};
export type Setup_CopyInputs = {};
export type Setup_CreateInputs = {};
export type Setup_TitleInputs = {};
export type Setup_Topic_AddInputs = {};
export type Setup_Topic_AddedInputs = {};
export type Setup_Topic_AiInputs = {};
export type Setup_Topic_CustomInputs = {};
export type Setup_Topic_DirectionInputs = {};
export type Setup_Topic_GenerateInputs = {};
export type Setup_Topic_LanguageInputs = {};
export type Setup_Topic_StatementInputs = {};
export type Setup_Topic_SystemInputs = {};
export type Setup_Topic_TitleInputs = {};
export type Setup_Topics_EmptyInputs = {};
export type Shell_Failure_BodyInputs = {};
export type Shell_Failure_TitleInputs = {};
export type Sound_OffInputs = {};
export type Sound_OnInputs = {};
export type Stance_Cluster_AutoInputs = {};
export type Stance_Cluster_AxisInputs = { axis: NonNullable<unknown>, at: NonNullable<unknown> };
export type Stance_Cluster_CountInputs = { n: NonNullable<unknown> };
export type Stance_Cluster_FewInputs = {};
export type Stance_Cluster_ManyInputs = {};
export type Stance_Cluster_MembersInputs = { n: NonNullable<unknown> };
export type Stance_Cluster_NameInputs = { n: NonNullable<unknown> };
export type Stance_Cluster_OffInputs = {};
export type Stance_Cluster_ShortInputs = { n: NonNullable<unknown> };
export type Stance_ClustersInputs = {};
export type Stance_EmptyInputs = {};
export type Stance_HintInputs = { max: NonNullable<unknown> };
export type Stance_Not_On_AxisInputs = {};
export type Stance_Partial_NoteInputs = {};
export type Stance_Pick_AxesInputs = {};
export type Stance_Reset_ViewInputs = {};
export type Stance_Rotate_HintInputs = {};
export type Stance_Select_HintInputs = {};
export type Stance_SelectedInputs = {};
export type Stance_Stage_LabelInputs = { n: NonNullable<unknown>, axes: NonNullable<unknown> };
