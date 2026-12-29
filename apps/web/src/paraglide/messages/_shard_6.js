import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @import { __ParaglideOptions, __ParaglideMessage, __ParaglideOptionalMessage } from './_shard_types.js' */

/**
 * @template I
 * @param {string} name
 * @param {(i: I) => LocalizedString} locale0
 * @param {(i: I) => LocalizedString} locale1
 * @param {(i: I) => LocalizedString} locale2
 * @param {(i: I) => LocalizedString} locale3
 * @returns {__ParaglideMessage<I>}
 */
function __paraglideMessage(name, locale0, locale1, locale2, locale3) {
  /** @type {(inputs: I, options?: __ParaglideOptions) => LocalizedString} */
  const message = (i, options = {}) => {
    const locale = experimentalStaticLocale ?? options.locale ?? getLocale();
    if (locale === "en") return locale1(i);
    if (locale === "es") return locale2(i);
    if (locale === "ja") return locale3(i);
    return locale0(i);
  };
  Object.defineProperty(message, "name", { value: name });
  return message;
}

/**
 * @template I
 * @param {string} name
 * @param {(i: I) => LocalizedString} locale0
 * @param {(i: I) => LocalizedString} locale1
 * @param {(i: I) => LocalizedString} locale2
 * @param {(i: I) => LocalizedString} locale3
 * @returns {__ParaglideOptionalMessage<I>}
 */
function __paraglideOptionalMessage(name, locale0, locale1, locale2, locale3) {
  /** @type {(inputs?: I, options?: __ParaglideOptions) => LocalizedString} */
  const message = (i = /** @type {I} */ ({}), options = {}) => {
    const locale = experimentalStaticLocale ?? options.locale ?? getLocale();
    if (locale === "en") return locale1(i);
    if (locale === "es") return locale2(i);
    if (locale === "ja") return locale3(i);
    return locale0(i);
  };
  Object.defineProperty(message, "name", { value: name });
  return message;
}

/** @typedef {{}} Classroom_First_Topic_HintInputs */

/**
* | output |
* | --- |
* | "Pick one from the library, write your own, or let AI generate one — students can join with the invite code once it starts." |
**/
const classroom_first_topic_hint = /** @type {__ParaglideOptionalMessage<Classroom_First_Topic_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_first_topic_hint", () => /** @type {LocalizedString} */ (`從題庫挑一個、自訂一個，或讓 AI 生成；開始後學生就能用邀請碼加入討論。`), () => /** @type {LocalizedString} */ (`Pick one from the library, write your own, or let AI generate one — students can join with the invite code once it starts.`), () => /** @type {LocalizedString} */ (`Elige uno de la biblioteca, escribe el tuyo o deja que la IA lo genere; los estudiantes podrán unirse con el código cuando empiece.`), () => /** @type {LocalizedString} */ (`題材ライブラリから選ぶ、自分で書く、AI に生成させるのいずれか。開始すれば学生が招待コードで参加できます。`)));
export { classroom_first_topic_hint as "classroom_first_topic_hint" };

/** @typedef {{}} Classroom_Invite_Needs_TopicInputs */

/**
* | output |
* | --- |
* | "No topic has started yet, so students can’t join with the code." |
**/
const classroom_invite_needs_topic = /** @type {__ParaglideOptionalMessage<Classroom_Invite_Needs_TopicInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_invite_needs_topic", () => /** @type {LocalizedString} */ (`還沒有開始任何主題，學生目前無法用邀請碼加入。`), () => /** @type {LocalizedString} */ (`No topic has started yet, so students can’t join with the code.`), () => /** @type {LocalizedString} */ (`Aún no hay ningún tema iniciado; los estudiantes no pueden unirse con el código.`), () => /** @type {LocalizedString} */ (`まだ題材が開始されていないため、学生はコードで参加できません。`)));
export { classroom_invite_needs_topic as "classroom_invite_needs_topic" };

/** @typedef {{ n: NonNullable<unknown> }} Classroom_MembersInputs */

/**
* | output |
* | --- |
* | "{n} students" |
**/
const classroom_members = /** @type {__ParaglideMessage<Classroom_MembersInputs>} */ (/* @__PURE__ */ __paraglideMessage("classroom_members", i => /** @type {LocalizedString} */ (`${i?.n} 位學生`), i => /** @type {LocalizedString} */ (`${i?.n} students`), i => /** @type {LocalizedString} */ (`${i?.n} estudiantes`), i => /** @type {LocalizedString} */ (`${i?.n} 人の学生`)));
export { classroom_members as "classroom_members" };

/** @typedef {{}} Classroom_Members_LabelInputs */

/**
* | output |
* | --- |
* | "Members" |
**/
const classroom_members_label = /** @type {__ParaglideOptionalMessage<Classroom_Members_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_members_label", () => /** @type {LocalizedString} */ (`成員`), () => /** @type {LocalizedString} */ (`Members`), () => /** @type {LocalizedString} */ (`Miembros`), () => /** @type {LocalizedString} */ (`メンバー`)));
export { classroom_members_label as "classroom_members_label" };

/** @typedef {{}} Classroom_MissingInputs */

/**
* | output |
* | --- |
* | "This classroom doesn't exist or you're not a member." |
**/
const classroom_missing = /** @type {__ParaglideOptionalMessage<Classroom_MissingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_missing", () => /** @type {LocalizedString} */ (`找不到這個教室，或你不是成員。`), () => /** @type {LocalizedString} */ (`This classroom doesn't exist or you're not a member.`), () => /** @type {LocalizedString} */ (`Esta aula no existe o no eres miembro.`), () => /** @type {LocalizedString} */ (`この教室は存在しないか、あなたはメンバーではありません。`)));
export { classroom_missing as "classroom_missing" };

/** @typedef {{}} Classroom_Mode_TestInputs */

/**
* | output |
* | --- |
* | "Test mode (only you can see this activity)" |
**/
const classroom_mode_test = /** @type {__ParaglideOptionalMessage<Classroom_Mode_TestInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_mode_test", () => /** @type {LocalizedString} */ (`測試模式（只有你看得到這個活動）`), () => /** @type {LocalizedString} */ (`Test mode (only you can see this activity)`), () => /** @type {LocalizedString} */ (`Modo de prueba (solo tú ves esta actividad)`), () => /** @type {LocalizedString} */ (`テストモード（このアクティビティはあなたにしか見えません）`)));
export { classroom_mode_test as "classroom_mode_test" };

/** @typedef {{}} Classroom_Mode_Test_HintInputs */

/**
* | output |
* | --- |
* | "A test activity never shows up in student classrooms or join codes; finishing it still produces a report." |
**/
const classroom_mode_test_hint = /** @type {__ParaglideOptionalMessage<Classroom_Mode_Test_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_mode_test_hint", () => /** @type {LocalizedString} */ (`測試活動不會出現在學生的教室或邀請碼入口；結束後照常產生報告。`), () => /** @type {LocalizedString} */ (`A test activity never shows up in student classrooms or join codes; finishing it still produces a report.`), () => /** @type {LocalizedString} */ (`Una actividad de prueba nunca aparece en las aulas ni en los códigos de unión del alumnado; al finalizar se genera el informe igual.`), () => /** @type {LocalizedString} */ (`テストアクティビティは学生の教室や招待コードには現れません。終了時は通常どおりレポートが作られます。`)));
export { classroom_mode_test_hint as "classroom_mode_test_hint" };

/** @typedef {{}} Classroom_My_TopicsInputs */

/**
* | output |
* | --- |
* | "My topics" |
**/
const classroom_my_topics = /** @type {__ParaglideOptionalMessage<Classroom_My_TopicsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_my_topics", () => /** @type {LocalizedString} */ (`我的議題`), () => /** @type {LocalizedString} */ (`My topics`), () => /** @type {LocalizedString} */ (`Mis temas`), () => /** @type {LocalizedString} */ (`自分の題材`)));
export { classroom_my_topics as "classroom_my_topics" };

/** @typedef {{}} Classroom_Name_LabelInputs */

/**
* | output |
* | --- |
* | "Course name" |
**/
const classroom_name_label = /** @type {__ParaglideOptionalMessage<Classroom_Name_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_name_label", () => /** @type {LocalizedString} */ (`課程名稱`), () => /** @type {LocalizedString} */ (`Course name`), () => /** @type {LocalizedString} */ (`Nombre del curso`), () => /** @type {LocalizedString} */ (`授業名`)));
export { classroom_name_label as "classroom_name_label" };

/** @typedef {{}} Classroom_New_TopicInputs */

/**
* | output |
* | --- |
* | "Start a new topic" |
**/
const classroom_new_topic = /** @type {__ParaglideOptionalMessage<Classroom_New_TopicInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_new_topic", () => /** @type {LocalizedString} */ (`換一個主題`), () => /** @type {LocalizedString} */ (`Start a new topic`), () => /** @type {LocalizedString} */ (`Empezar un tema nuevo`), () => /** @type {LocalizedString} */ (`新しい題材を開始`)));
export { classroom_new_topic as "classroom_new_topic" };

/** @typedef {{}} Classroom_New_Topic_HintInputs */

/**
* | output |
* | --- |
* | "Starting a new topic moves students to a fresh discussion; the previous topic's report is kept." |
**/
const classroom_new_topic_hint = /** @type {__ParaglideOptionalMessage<Classroom_New_Topic_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_new_topic_hint", () => /** @type {LocalizedString} */ (`開始新主題後，學生會進入新的討論；上一個主題的報告仍然保留。`), () => /** @type {LocalizedString} */ (`Starting a new topic moves students to a fresh discussion; the previous topic's report is kept.`), () => /** @type {LocalizedString} */ (`Al empezar un tema nuevo, el alumnado pasa a una discusión nueva; el informe del tema anterior se conserva.`), () => /** @type {LocalizedString} */ (`新しい題材を開始すると学生は新しい議論に移ります。前の題材のレポートは保持されます。`)));
export { classroom_new_topic_hint as "classroom_new_topic_hint" };

/** @typedef {{}} Classroom_No_Other_ClassInputs */

/**
* | output |
* | --- |
* | "You have no other classrooms." |
**/
const classroom_no_other_class = /** @type {__ParaglideOptionalMessage<Classroom_No_Other_ClassInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_no_other_class", () => /** @type {LocalizedString} */ (`你沒有其他班級。`), () => /** @type {LocalizedString} */ (`You have no other classrooms.`), () => /** @type {LocalizedString} */ (`No tienes otras clases.`), () => /** @type {LocalizedString} */ (`他の教室はありません。`)));
export { classroom_no_other_class as "classroom_no_other_class" };

/** @typedef {{}} Classroom_No_TopicInputs */

/**
* | output |
* | --- |
* | "No topic in progress." |
**/
const classroom_no_topic = /** @type {__ParaglideOptionalMessage<Classroom_No_TopicInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_no_topic", () => /** @type {LocalizedString} */ (`目前沒有進行中的主題。`), () => /** @type {LocalizedString} */ (`No topic in progress.`), () => /** @type {LocalizedString} */ (`No hay ningún tema en curso.`), () => /** @type {LocalizedString} */ (`進行中の題材はありません。`)));
export { classroom_no_topic as "classroom_no_topic" };

/** @typedef {{}} Classroom_No_TopicsInputs */

/**
* | output |
* | --- |
* | "No topics yet. Add one to start an activity." |
**/
const classroom_no_topics = /** @type {__ParaglideOptionalMessage<Classroom_No_TopicsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_no_topics", () => /** @type {LocalizedString} */ (`尚無議題。新增一個之後就能開活動。`), () => /** @type {LocalizedString} */ (`No topics yet. Add one to start an activity.`), () => /** @type {LocalizedString} */ (`Aún no hay temas. Añade uno para iniciar una actividad.`), () => /** @type {LocalizedString} */ (`題材がまだありません。追加するとアクティビティを開始できます。`)));
export { classroom_no_topics as "classroom_no_topics" };

/** @typedef {{}} Classroom_No_Topics_Line1Inputs */

/**
* | output |
* | --- |
* | "You haven’t created any topics yet." |
**/
const classroom_no_topics_line1 = /** @type {__ParaglideOptionalMessage<Classroom_No_Topics_Line1Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_no_topics_line1", () => /** @type {LocalizedString} */ (`還沒有建立班級議題。`), () => /** @type {LocalizedString} */ (`You haven’t created any topics yet.`), () => /** @type {LocalizedString} */ (`Todavía no has creado ningún tema.`), () => /** @type {LocalizedString} */ (`まだクラス独自の題材がありません。`)));
export { classroom_no_topics_line1 as "classroom_no_topics_line1" };

/** @typedef {{}} Classroom_No_Topics_Line2Inputs */

/**
* | output |
* | --- |
* | "Add a topic in the section above." |
**/
const classroom_no_topics_line2 = /** @type {__ParaglideOptionalMessage<Classroom_No_Topics_Line2Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_no_topics_line2", () => /** @type {LocalizedString} */ (`可在上方區塊新增議題。`), () => /** @type {LocalizedString} */ (`Add a topic in the section above.`), () => /** @type {LocalizedString} */ (`Añade un tema en la sección superior.`), () => /** @type {LocalizedString} */ (`上のセクションから題材を追加できます。`)));
export { classroom_no_topics_line2 as "classroom_no_topics_line2" };

/** @typedef {{}} Classroom_Pick_ClassInputs */

/**
* | output |
* | --- |
* | "Choose a classroom" |
**/
const classroom_pick_class = /** @type {__ParaglideOptionalMessage<Classroom_Pick_ClassInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_pick_class", () => /** @type {LocalizedString} */ (`選擇班級`), () => /** @type {LocalizedString} */ (`Choose a classroom`), () => /** @type {LocalizedString} */ (`Elige una clase`), () => /** @type {LocalizedString} */ (`教室を選択`)));
export { classroom_pick_class as "classroom_pick_class" };

/** @typedef {{}} Classroom_Preview_LanguageInputs */

/**
* | output |
* | --- |
* | "Preview language" |
**/
const classroom_preview_language = /** @type {__ParaglideOptionalMessage<Classroom_Preview_LanguageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_preview_language", () => /** @type {LocalizedString} */ (`預覽語言`), () => /** @type {LocalizedString} */ (`Preview language`), () => /** @type {LocalizedString} */ (`Idioma de vista previa`), () => /** @type {LocalizedString} */ (`プレビュー言語`)));
export { classroom_preview_language as "classroom_preview_language" };

/** @typedef {{}} Classroom_RenameInputs */

/**
* | output |
* | --- |
* | "Rename course" |
**/
const classroom_rename = /** @type {__ParaglideOptionalMessage<Classroom_RenameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_rename", () => /** @type {LocalizedString} */ (`修改課程名稱`), () => /** @type {LocalizedString} */ (`Rename course`), () => /** @type {LocalizedString} */ (`Renombrar curso`), () => /** @type {LocalizedString} */ (`授業名を変更`)));
export { classroom_rename as "classroom_rename" };

/** @typedef {{}} Classroom_Review_DialogueInputs */

/**
* | output |
* | --- |
* | "Review dialogue" |
**/
const classroom_review_dialogue = /** @type {__ParaglideOptionalMessage<Classroom_Review_DialogueInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_review_dialogue", () => /** @type {LocalizedString} */ (`回顧對話`), () => /** @type {LocalizedString} */ (`Review dialogue`), () => /** @type {LocalizedString} */ (`Revisar diálogo`), () => /** @type {LocalizedString} */ (`対話を振り返る`)));
export { classroom_review_dialogue as "classroom_review_dialogue" };

/** @typedef {{}} Classroom_RunningInputs */

/**
* | output |
* | --- |
* | "In progress" |
**/
const classroom_running = /** @type {__ParaglideOptionalMessage<Classroom_RunningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_running", () => /** @type {LocalizedString} */ (`進行中`), () => /** @type {LocalizedString} */ (`In progress`), () => /** @type {LocalizedString} */ (`En curso`), () => /** @type {LocalizedString} */ (`進行中`)));
export { classroom_running as "classroom_running" };

/** @typedef {{}} Classroom_Selected_TopicInputs */

/**
* | output |
* | --- |
* | "Selected topic" |
**/
const classroom_selected_topic = /** @type {__ParaglideOptionalMessage<Classroom_Selected_TopicInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_selected_topic", () => /** @type {LocalizedString} */ (`選取的主題`), () => /** @type {LocalizedString} */ (`Selected topic`), () => /** @type {LocalizedString} */ (`Tema seleccionado`), () => /** @type {LocalizedString} */ (`選択した題材`)));
export { classroom_selected_topic as "classroom_selected_topic" };

/** @typedef {{}} Classroom_Start_TestInputs */

/**
* | output |
* | --- |
* | "Start a test activity" |
**/
const classroom_start_test = /** @type {__ParaglideOptionalMessage<Classroom_Start_TestInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_start_test", () => /** @type {LocalizedString} */ (`建立測試活動`), () => /** @type {LocalizedString} */ (`Start a test activity`), () => /** @type {LocalizedString} */ (`Empezar una actividad de prueba`), () => /** @type {LocalizedString} */ (`テストアクティビティを開始`)));
export { classroom_start_test as "classroom_start_test" };

/** @typedef {{}} Classroom_Start_TopicInputs */

/**
* | output |
* | --- |
* | "Start this topic" |
**/
const classroom_start_topic = /** @type {__ParaglideOptionalMessage<Classroom_Start_TopicInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_start_topic", () => /** @type {LocalizedString} */ (`開始這個主題`), () => /** @type {LocalizedString} */ (`Start this topic`), () => /** @type {LocalizedString} */ (`Empezar este tema`), () => /** @type {LocalizedString} */ (`この題材を開始`)));
export { classroom_start_topic as "classroom_start_topic" };

/** @typedef {{}} Classroom_Student_HintInputs */

/**
* | output |
* | --- |
* | "Choose “Join the discussion” for a one-on-one dialogue with Socrates; once the activity ends, your report appears here." |
**/
const classroom_student_hint = /** @type {__ParaglideOptionalMessage<Classroom_Student_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_student_hint", () => /** @type {LocalizedString} */ (`點「進入討論」和蘇格拉底一對一對話；活動結束後可以在這裡查看你的報告。`), () => /** @type {LocalizedString} */ (`Choose “Join the discussion” for a one-on-one dialogue with Socrates; once the activity ends, your report appears here.`), () => /** @type {LocalizedString} */ (`Elige «Entrar a la discusión» para dialogar a solas con Sócrates; al terminar la actividad verás aquí tu informe.`), () => /** @type {LocalizedString} */ (`「議論に参加」を選ぶとソクラテスと一対一で対話できます。アクティビティ終了後はここでレポートを見られます。`)));
export { classroom_student_hint as "classroom_student_hint" };

/** @typedef {{ name: NonNullable<unknown> }} Classroom_Teacher_IsInputs */

/**
* | output |
* | --- |
* | "Teacher: {name}" |
**/
const classroom_teacher_is = /** @type {__ParaglideMessage<Classroom_Teacher_IsInputs>} */ (/* @__PURE__ */ __paraglideMessage("classroom_teacher_is", i => /** @type {LocalizedString} */ (`授課老師：${i?.name}`), i => /** @type {LocalizedString} */ (`Teacher: ${i?.name}`), i => /** @type {LocalizedString} */ (`Docente: ${i?.name}`), i => /** @type {LocalizedString} */ (`担当教師：${i?.name}`)));
export { classroom_teacher_is as "classroom_teacher_is" };

/** @typedef {{}} Classroom_Teacher_LabelInputs */

/**
* | output |
* | --- |
* | "Teacher" |
**/
const classroom_teacher_label = /** @type {__ParaglideOptionalMessage<Classroom_Teacher_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_teacher_label", () => /** @type {LocalizedString} */ (`授課老師`), () => /** @type {LocalizedString} */ (`Teacher`), () => /** @type {LocalizedString} */ (`Docente`), () => /** @type {LocalizedString} */ (`教師`)));
export { classroom_teacher_label as "classroom_teacher_label" };

/** @typedef {{}} Classroom_TopicsInputs */

/**
* | output |
* | --- |
* | "Discussion topics" |
**/
const classroom_topics = /** @type {__ParaglideOptionalMessage<Classroom_TopicsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_topics", () => /** @type {LocalizedString} */ (`討論主題`), () => /** @type {LocalizedString} */ (`Discussion topics`), () => /** @type {LocalizedString} */ (`Temas de discusión`), () => /** @type {LocalizedString} */ (`議論の題材`)));
export { classroom_topics as "classroom_topics" };

/** @typedef {{}} Classroom_View_ReportInputs */

/**
* | output |
* | --- |
* | "View report" |
**/
const classroom_view_report = /** @type {__ParaglideOptionalMessage<Classroom_View_ReportInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_view_report", () => /** @type {LocalizedString} */ (`查看報告`), () => /** @type {LocalizedString} */ (`View report`), () => /** @type {LocalizedString} */ (`Ver informe`), () => /** @type {LocalizedString} */ (`レポートを見る`)));
export { classroom_view_report as "classroom_view_report" };

/** @typedef {{}} Classroom_You_TeachInputs */

/**
* | output |
* | --- |
* | "You teach this classroom" |
**/
const classroom_you_teach = /** @type {__ParaglideOptionalMessage<Classroom_You_TeachInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_you_teach", () => /** @type {LocalizedString} */ (`你是這個教室的老師`), () => /** @type {LocalizedString} */ (`You teach this classroom`), () => /** @type {LocalizedString} */ (`Eres el docente de esta aula`), () => /** @type {LocalizedString} */ (`あなたがこの教室の教師です`)));
export { classroom_you_teach as "classroom_you_teach" };

/** @typedef {{}} Classrooms_EmptyInputs */

/**
* | output |
* | --- |
* | "No classrooms yet. Join with an invite code or open your own." |
**/
const classrooms_empty = /** @type {__ParaglideOptionalMessage<Classrooms_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_empty", () => /** @type {LocalizedString} */ (`還沒有教室。輸入邀請碼加入，或自己開一間。`), () => /** @type {LocalizedString} */ (`No classrooms yet. Join with an invite code or open your own.`), () => /** @type {LocalizedString} */ (`Aún no hay clases. Únete con un código o abre la tuya.`), () => /** @type {LocalizedString} */ (`教室はまだありません。招待コードで参加するか、自分で開きましょう。`)));
export { classrooms_empty as "classrooms_empty" };

/** @typedef {{}} Classrooms_Empty_StudentInputs */

/**
* | output |
* | --- |
* | "You haven't joined any classroom yet." |
**/
const classrooms_empty_student = /** @type {__ParaglideOptionalMessage<Classrooms_Empty_StudentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_empty_student", () => /** @type {LocalizedString} */ (`還沒有加入任何教室。`), () => /** @type {LocalizedString} */ (`You haven't joined any classroom yet.`), () => /** @type {LocalizedString} */ (`Todavía no te has unido a ningún aula.`), () => /** @type {LocalizedString} */ (`まだどの教室にも参加していません。`)));
export { classrooms_empty_student as "classrooms_empty_student" };

/** @typedef {{}} Classrooms_Empty_TeacherInputs */

/**
* | output |
* | --- |
* | "No classrooms yet. Use “New class” at the top right to create one." |
**/
const classrooms_empty_teacher = /** @type {__ParaglideOptionalMessage<Classrooms_Empty_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_empty_teacher", () => /** @type {LocalizedString} */ (`還沒有教室。按右上「開課」建立第一個。`), () => /** @type {LocalizedString} */ (`No classrooms yet. Use “New class” at the top right to create one.`), () => /** @type {LocalizedString} */ (`Aún no hay aulas. Usa «Nueva clase» arriba a la derecha para crear una.`), () => /** @type {LocalizedString} */ (`教室はまだありません。右上の「授業を開く」で最初の教室を作りましょう。`)));
export { classrooms_empty_teacher as "classrooms_empty_teacher" };

/** @typedef {{}} Classrooms_EnrolledInputs */

/**
* | output |
* | --- |
* | "My courses" |
**/
const classrooms_enrolled = /** @type {__ParaglideOptionalMessage<Classrooms_EnrolledInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_enrolled", () => /** @type {LocalizedString} */ (`我選的課`), () => /** @type {LocalizedString} */ (`My courses`), () => /** @type {LocalizedString} */ (`Mis cursos`), () => /** @type {LocalizedString} */ (`受講中の授業`)));
export { classrooms_enrolled as "classrooms_enrolled" };

/** @typedef {{}} Classrooms_Eyebrow_StudentInputs */

/**
* | output |
* | --- |
* | "My learning" |
**/
const classrooms_eyebrow_student = /** @type {__ParaglideOptionalMessage<Classrooms_Eyebrow_StudentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_eyebrow_student", () => /** @type {LocalizedString} */ (`我的學習`), () => /** @type {LocalizedString} */ (`My learning`), () => /** @type {LocalizedString} */ (`Mi aprendizaje`), () => /** @type {LocalizedString} */ (`マイラーニング`)));
export { classrooms_eyebrow_student as "classrooms_eyebrow_student" };

/** @typedef {{}} Classrooms_Intro_StudentInputs */

/**
* | output |
* | --- |
* | "Enter the code from your teacher to join a classroom and take part in its discussions." |
**/
const classrooms_intro_student = /** @type {__ParaglideOptionalMessage<Classrooms_Intro_StudentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_intro_student", () => /** @type {LocalizedString} */ (`輸入老師給的邀請碼加入教室；加入後就能參加老師出的討論。`), () => /** @type {LocalizedString} */ (`Enter the code from your teacher to join a classroom and take part in its discussions.`), () => /** @type {LocalizedString} */ (`Introduce el código de tu docente para unirte a un aula y participar en sus discusiones.`), () => /** @type {LocalizedString} */ (`教師から受け取ったコードを入力して教室に参加し、議論に加わりましょう。`)));
export { classrooms_intro_student as "classrooms_intro_student" };

/** @typedef {{}} Classrooms_Intro_TeacherInputs */

/**
* | output |
* | --- |
* | "Create classrooms, invite students with a link or QR code, and follow the live panel and reports inside each classroom." |
**/
const classrooms_intro_teacher = /** @type {__ParaglideOptionalMessage<Classrooms_Intro_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_intro_teacher", () => /** @type {LocalizedString} */ (`建立教室、用連結或 QR code 邀請學生，在教室裡看即時面板與報告。`), () => /** @type {LocalizedString} */ (`Create classrooms, invite students with a link or QR code, and follow the live panel and reports inside each classroom.`), () => /** @type {LocalizedString} */ (`Crea aulas, invita al alumnado con un enlace o código QR y sigue el panel en vivo y los informes dentro de cada aula.`), () => /** @type {LocalizedString} */ (`教室を作成し、リンクや QR コードで学生を招待して、各教室のライブパネルとレポートを追跡できます。`)));
export { classrooms_intro_teacher as "classrooms_intro_teacher" };

/** @typedef {{}} Classrooms_Learning_EmptyInputs */

/**
* | output |
* | --- |
* | "You haven’t joined a class yet. Enter an invite code above." |
**/
const classrooms_learning_empty = /** @type {__ParaglideOptionalMessage<Classrooms_Learning_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_learning_empty", () => /** @type {LocalizedString} */ (`還沒有加入任何教室。在上方輸入邀請碼加入。`), () => /** @type {LocalizedString} */ (`You haven’t joined a class yet. Enter an invite code above.`), () => /** @type {LocalizedString} */ (`Aún no te has unido a ninguna clase. Escribe un código arriba.`), () => /** @type {LocalizedString} */ (`まだ授業に参加していません。上に招待コードを入力してください。`)));
export { classrooms_learning_empty as "classrooms_learning_empty" };

/** @typedef {{}} Classrooms_Learning_IntroInputs */

/**
* | output |
* | --- |
* | "Join with your teacher’s invite code, then enter discussions and see reports here." |
**/
const classrooms_learning_intro = /** @type {__ParaglideOptionalMessage<Classrooms_Learning_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_learning_intro", () => /** @type {LocalizedString} */ (`輸入老師給的邀請碼加入教室，在這裡進入討論與查看報告。`), () => /** @type {LocalizedString} */ (`Join with your teacher’s invite code, then enter discussions and see reports here.`), () => /** @type {LocalizedString} */ (`Únete con el código de tu docente y entra aquí a las discusiones e informes.`), () => /** @type {LocalizedString} */ (`教師の招待コードで参加すると、ここから議論に入りレポートも見られます。`)));
export { classrooms_learning_intro as "classrooms_learning_intro" };

/** @typedef {{}} Classrooms_ManageInputs */

/**
* | output |
* | --- |
* | "Manage classrooms" |
**/
const classrooms_manage = /** @type {__ParaglideOptionalMessage<Classrooms_ManageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_manage", () => /** @type {LocalizedString} */ (`教室管理`), () => /** @type {LocalizedString} */ (`Manage classrooms`), () => /** @type {LocalizedString} */ (`Gestionar aulas`), () => /** @type {LocalizedString} */ (`教室の管理`)));
export { classrooms_manage as "classrooms_manage" };

/** @typedef {{}} Classrooms_Teaching_EmptyInputs */

/**
* | output |
* | --- |
* | "No courses yet — use “Create course” to make your first one." |
**/
const classrooms_teaching_empty = /** @type {__ParaglideOptionalMessage<Classrooms_Teaching_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_teaching_empty", () => /** @type {LocalizedString} */ (`還沒有課程。按右上角「創建課程」建立第一門。`), () => /** @type {LocalizedString} */ (`No courses yet — use “Create course” to make your first one.`), () => /** @type {LocalizedString} */ (`Aún no hay cursos: usa «Crear curso» para crear el primero.`), () => /** @type {LocalizedString} */ (`授業はまだありません。「授業を作成」で最初の一つを作りましょう。`)));
export { classrooms_teaching_empty as "classrooms_teaching_empty" };

/** @typedef {{}} Classrooms_Teaching_IntroInputs */

/**
* | output |
* | --- |
* | "Create courses, share invite codes, start topics and read class reports." |
**/
const classrooms_teaching_intro = /** @type {__ParaglideOptionalMessage<Classrooms_Teaching_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classrooms_teaching_intro", () => /** @type {LocalizedString} */ (`創建課程、發邀請碼、開新主題，並查看全班報告。`), () => /** @type {LocalizedString} */ (`Create courses, share invite codes, start topics and read class reports.`), () => /** @type {LocalizedString} */ (`Crea cursos, comparte códigos, inicia temas y lee los informes.`), () => /** @type {LocalizedString} */ (`授業を作成し、招待コードを共有し、題材を開始して、クラスのレポートを読めます。`)));
export { classrooms_teaching_intro as "classrooms_teaching_intro" };

/** @typedef {{}} Comic_1Inputs */

/**
* | output |
* | --- |
* | "Athens, fifth century BC. Under the colonnade of the agora, a man stops passers-by all day to ask them questions." |
**/
const comic_1 = /** @type {__ParaglideOptionalMessage<Comic_1Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_1", () => /** @type {LocalizedString} */ (`西元前五世紀，雅典。廣場的柱廊下，有個人整天攔住路人問問題。`), () => /** @type {LocalizedString} */ (`Athens, fifth century BC. Under the colonnade of the agora, a man stops passers-by all day to ask them questions.`), () => /** @type {LocalizedString} */ (`Atenas, siglo V a. C. Bajo la columnata del ágora, un hombre detiene a los transeúntes para hacerles preguntas.`), () => /** @type {LocalizedString} */ (`紀元前5世紀、アテネ。アゴラの柱廊の下で、一人の男が日がな一日、通りかかる人に問いを投げかけていました。`)));
export { comic_1 as "comic_1" };

/** @typedef {{}} Comic_2Inputs */

/**
* | output |
* | --- |
* | "He takes no fee, writes no book and gives no answers. The only thing he knows, he says, is that he knows nothing." |
**/
const comic_2 = /** @type {__ParaglideOptionalMessage<Comic_2Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_2", () => /** @type {LocalizedString} */ (`他不收學費，不寫書，也不給答案。他說自己唯一知道的，就是自己一無所知。`), () => /** @type {LocalizedString} */ (`He takes no fee, writes no book and gives no answers. The only thing he knows, he says, is that he knows nothing.`), () => /** @type {LocalizedString} */ (`No cobra, no escribe libros y no da respuestas. Lo único que sabe, dice, es que no sabe nada.`), () => /** @type {LocalizedString} */ (`彼は謝礼を取らず、本も書かず、答えも出しません。自分が知っているのは、自分が何も知らないということだけだ、と彼は言います。`)));
export { comic_2 as "comic_2" };

/** @typedef {{}} Comic_3Inputs */

/**
* | output |
* | --- |
* | "They call him the gadfly — sent to sting a drowsy city awake." |
**/
const comic_3 = /** @type {__ParaglideOptionalMessage<Comic_3Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_3", () => /** @type {LocalizedString} */ (`人們叫他牛虻——專門叮醒一座昏睡的城。`), () => /** @type {LocalizedString} */ (`They call him the gadfly — sent to sting a drowsy city awake.`), () => /** @type {LocalizedString} */ (`Lo llaman el tábano: enviado para despertar a una ciudad adormecida.`), () => /** @type {LocalizedString} */ (`人々は彼を「アブ」と呼びました——眠れる都市を刺して目覚ませるために遣わされた存在です。`)));
export { comic_3 as "comic_3" };

/** @typedef {{}} Comic_4Inputs */

/**
* | output |
* | --- |
* | "After a long build, a group of engineers woke that voice again." |
**/
const comic_4 = /** @type {__ParaglideOptionalMessage<Comic_4Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_4", () => /** @type {LocalizedString} */ (`一群工程師在漫長的開發裡，重新喚醒了這個聲音。`), () => /** @type {LocalizedString} */ (`After a long build, a group of engineers woke that voice again.`), () => /** @type {LocalizedString} */ (`Tras un largo desarrollo, un grupo de ingenieros despertó de nuevo esa voz.`), () => /** @type {LocalizedString} */ (`長い開発の末、エンジニアたちがその声を再び呼び覚ました。`)));
export { comic_4 as "comic_4" };

/** @typedef {{}} Comic_5Inputs */

/**
* | output |
* | --- |
* | "Word spread. Everyone came to the colonnade carrying a question of their own." |
**/
const comic_5 = /** @type {__ParaglideOptionalMessage<Comic_5Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_5", () => /** @type {LocalizedString} */ (`消息傳開。每個人都帶著自己的問題，來到柱廊下。`), () => /** @type {LocalizedString} */ (`Word spread. Everyone came to the colonnade carrying a question of their own.`), () => /** @type {LocalizedString} */ (`Corrió la voz. Todos llegaron a la columnata con su propia pregunta.`), () => /** @type {LocalizedString} */ (`うわさは広まりました。誰もが自分の問いを抱えて柱廊にやって来たのです。`)));
export { comic_5 as "comic_5" };

/** @typedef {{}} Comic_6Inputs */

/**
* | output |
* | --- |
* | "He listened to every question." |
**/
const comic_6 = /** @type {__ParaglideOptionalMessage<Comic_6Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_6", () => /** @type {LocalizedString} */ (`他聽完了每一個問題。`), () => /** @type {LocalizedString} */ (`He listened to every question.`), () => /** @type {LocalizedString} */ (`Escuchó cada pregunta.`), () => /** @type {LocalizedString} */ (`彼はすべての問いに耳を傾けました。`)));
export { comic_6 as "comic_6" };