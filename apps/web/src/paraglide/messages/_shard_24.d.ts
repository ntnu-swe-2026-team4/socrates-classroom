import type { __ParaglideMessage, __ParaglideOptionalMessage } from "./_shard_types.js";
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
/**
* | output |
* | --- |
* | "Stance map" |
*
*/
export const stance_title: __ParaglideOptionalMessage<Stance_TitleInputs>;
/**
* | output |
* | --- |
* | "Ready to be questioned?" |
*
*/
export const story_end_title: __ParaglideOptionalMessage<Story_End_TitleInputs>;
/**
* | output |
* | --- |
* | "Your teacher manages your name and password — ask them to reset it if you forget." |
*
*/
export const student_profile_hint: __ParaglideOptionalMessage<Student_Profile_HintInputs>;
/**
* | output |
* | --- |
* | "Back to" |
*
*/
export const term_back_to: __ParaglideOptionalMessage<Term_Back_ToInputs>;
/**
* | output |
* | --- |
* | "Select a word in the dialogue or the explanation to look it up. Your queries stay here." |
*
*/
export const term_hint: __ParaglideOptionalMessage<Term_HintInputs>;
/**
* | output |
* | --- |
* | "Query history" |
*
*/
export const term_history: __ParaglideOptionalMessage<Term_HistoryInputs>;
/**
* | output |
* | --- |
* | "Look up" |
*
*/
export const term_lookup: __ParaglideOptionalMessage<Term_LookupInputs>;
/**
* | output |
* | --- |
* | "No queries yet" |
*
*/
export const term_no_query: __ParaglideOptionalMessage<Term_No_QueryInputs>;
/**
* | output |
* | --- |
* | "Lookup" |
*
*/
export const term_panel: __ParaglideOptionalMessage<Term_PanelInputs>;
/**
* | output |
* | --- |
* | "Look up again" |
*
*/
export const term_retry: __ParaglideOptionalMessage<Term_RetryInputs>;
/**
* | output |
* | --- |
* | "Socrates' replies are generated by AI and may be wrong, incomplete or factually incorrect; report summaries, indicators and stance readings are likewise gene..." |
*
*/
export const terms_ai_body: __ParaglideOptionalMessage<Terms_Ai_BodyInputs>;
/**
* | output |
* | --- |
* | "Nature of AI replies" |
*
*/
export const terms_ai_title: __ParaglideOptionalMessage<Terms_Ai_TitleInputs>;
/**
* | output |
* | --- |
* | "Verify important judgements with your teacher or the original sources." |
*
*/
export const terms_ai_verify: __ParaglideOptionalMessage<Terms_Ai_VerifyInputs>;
/**
* | output |
* | --- |
* | "When these terms change, we will update this page and revise the effective date; material changes will also be announced through system announcements. Contin..." |
*
*/
export const terms_changes_body: __ParaglideOptionalMessage<Terms_Changes_BodyInputs>;
/**
* | output |
* | --- |
* | "Changes to these terms" |
*
*/
export const terms_changes_title: __ParaglideOptionalMessage<Terms_Changes_TitleInputs>;
/**
* | output |
* | --- |
* | "For questions about these terms or the service, email {email}, or reach out through your teacher." |
*
*/
export const terms_contact_body: __ParaglideMessage<Terms_Contact_BodyInputs>;
/**
* | output |
* | --- |
* | "Contact" |
*
*/
export const terms_contact_title: __ParaglideOptionalMessage<Terms_Contact_TitleInputs>;
/**
* | output |
* | --- |
* | "These terms govern how you use this service (Enji · Socratic Dialogue Classroom). By starting to use it — including joining as a guest — you confirm that you..." |
*
*/
export const terms_intro: __ParaglideOptionalMessage<Terms_IntroInputs>;
/**
* | output |
* | --- |
* | "Using the service to write homework or code, or treating it as a test target." |
*
*/
export const terms_prohibited_1: __ParaglideOptionalMessage<Terms_Prohibited_1Inputs>;
/**
* | output |
* | --- |
* | "Disrupting or breaking the normal operation of the service, including automated bulk requests or attempts to bypass system limits." |
*
*/
export const terms_prohibited_2: __ParaglideOptionalMessage<Terms_Prohibited_2Inputs>;
/**
* | output |
* | --- |
* | "Submitting unlawful content, content that infringes others' rights, content unrelated to the classroom, or impersonating another person." |
*
*/
export const terms_prohibited_3: __ParaglideOptionalMessage<Terms_Prohibited_3Inputs>;
/**
* | output |
* | --- |
* | "Accessing other accounts or data that is not yours without authorization." |
*
*/
export const terms_prohibited_4: __ParaglideOptionalMessage<Terms_Prohibited_4Inputs>;
export type LocalizedString = import("../runtime.js").LocalizedString;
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
export type Stance_TitleInputs = {};
export type Story_End_TitleInputs = {};
export type Student_Profile_HintInputs = {};
export type Term_Back_ToInputs = {};
export type Term_HintInputs = {};
export type Term_HistoryInputs = {};
export type Term_LookupInputs = {};
export type Term_No_QueryInputs = {};
export type Term_PanelInputs = {};
export type Term_RetryInputs = {};
export type Terms_Ai_BodyInputs = {};
export type Terms_Ai_TitleInputs = {};
export type Terms_Ai_VerifyInputs = {};
export type Terms_Changes_BodyInputs = {};
export type Terms_Changes_TitleInputs = {};
export type Terms_Contact_BodyInputs = { email: NonNullable<unknown> };
export type Terms_Contact_TitleInputs = {};
export type Terms_IntroInputs = {};
export type Terms_Prohibited_1Inputs = {};
export type Terms_Prohibited_2Inputs = {};
export type Terms_Prohibited_3Inputs = {};
export type Terms_Prohibited_4Inputs = {};
