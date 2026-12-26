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

/** @typedef {{}} Classroom_Activity_Invite_HintInputs */

/**
* | output |
* | --- |
* | "For people without an account: scanning or opening the link joins the current activity only and does not add them to the roster." |
**/
const classroom_activity_invite_hint = /** @type {__ParaglideOptionalMessage<Classroom_Activity_Invite_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_activity_invite_hint", () => /** @type {LocalizedString} */ (`給沒有帳號的參與者：掃碼或點連結就能加入目前這個活動，不會進入班級名冊。`), () => /** @type {LocalizedString} */ (`For people without an account: scanning or opening the link joins the current activity only and does not add them to the roster.`), () => /** @type {LocalizedString} */ (`Para quien no tiene cuenta: al escanear o abrir el enlace se une solo a la actividad actual y no entra en la lista de la clase.`), () => /** @type {LocalizedString} */ (`アカウントのない方向け：リンクを開くかスキャンすると、現在のアクティビティにのみ参加でき、名簿には追加されません。`)));
export { classroom_activity_invite_hint as "classroom_activity_invite_hint" };

/** @typedef {{}} Classroom_Activity_Invite_TitleInputs */

/**
* | output |
* | --- |
* | "One-activity invite" |
**/
const classroom_activity_invite_title = /** @type {__ParaglideOptionalMessage<Classroom_Activity_Invite_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_activity_invite_title", () => /** @type {LocalizedString} */ (`單次活動邀請`), () => /** @type {LocalizedString} */ (`One-activity invite`), () => /** @type {LocalizedString} */ (`Invitación a una actividad`), () => /** @type {LocalizedString} */ (`単発アクティビティの招待`)));
export { classroom_activity_invite_title as "classroom_activity_invite_title" };

/** @typedef {{}} Classroom_Add_TopicInputs */

/**
* | output |
* | --- |
* | "Add a topic" |
**/
const classroom_add_topic = /** @type {__ParaglideOptionalMessage<Classroom_Add_TopicInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_add_topic", () => /** @type {LocalizedString} */ (`新增議題`), () => /** @type {LocalizedString} */ (`Add a topic`), () => /** @type {LocalizedString} */ (`Añadir un tema`), () => /** @type {LocalizedString} */ (`題材を追加`)));
export { classroom_add_topic as "classroom_add_topic" };

/** @typedef {{}} Classroom_BackInputs */

/**
* | output |
* | --- |
* | "Back to classrooms" |
**/
const classroom_back = /** @type {__ParaglideOptionalMessage<Classroom_BackInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_back", () => /** @type {LocalizedString} */ (`回到教室`), () => /** @type {LocalizedString} */ (`Back to classrooms`), () => /** @type {LocalizedString} */ (`Volver a las aulas`), () => /** @type {LocalizedString} */ (`クラスルーム一覧へ戻る`)));
export { classroom_back as "classroom_back" };

/** @typedef {{}} Classroom_Back_To_RoomInputs */

/**
* | output |
* | --- |
* | "Back to classroom" |
**/
const classroom_back_to_room = /** @type {__ParaglideOptionalMessage<Classroom_Back_To_RoomInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_back_to_room", () => /** @type {LocalizedString} */ (`回到教室`), () => /** @type {LocalizedString} */ (`Back to classroom`), () => /** @type {LocalizedString} */ (`Volver a la clase`), () => /** @type {LocalizedString} */ (`教室に戻る`)));
export { classroom_back_to_room as "classroom_back_to_room" };

/** @typedef {{}} Classroom_Code_CopyInputs */

/**
* | output |
* | --- |
* | "Copy code" |
**/
const classroom_code_copy = /** @type {__ParaglideOptionalMessage<Classroom_Code_CopyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_copy", () => /** @type {LocalizedString} */ (`複製邀請碼`), () => /** @type {LocalizedString} */ (`Copy code`), () => /** @type {LocalizedString} */ (`Copiar código`), () => /** @type {LocalizedString} */ (`コードをコピー`)));
export { classroom_code_copy as "classroom_code_copy" };

/** @typedef {{}} Classroom_Code_Copy_FailedInputs */

/**
* | output |
* | --- |
* | "Couldn’t copy the code. Select it on screen to copy it manually." |
**/
const classroom_code_copy_failed = /** @type {__ParaglideOptionalMessage<Classroom_Code_Copy_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_copy_failed", () => /** @type {LocalizedString} */ (`無法複製，請直接選取畫面上的邀請碼。`), () => /** @type {LocalizedString} */ (`Couldn’t copy the code. Select it on screen to copy it manually.`), () => /** @type {LocalizedString} */ (`No se pudo copiar el código. Selecciónalo en pantalla para copiarlo.`), () => /** @type {LocalizedString} */ (`コピーできませんでした。画面上のコードを手動で選択してください。`)));
export { classroom_code_copy_failed as "classroom_code_copy_failed" };

/** @typedef {{}} Classroom_Code_HintInputs */

/**
* | output |
* | --- |
* | "Students can enter this code or scan the QR code to join the current activity." |
**/
const classroom_code_hint = /** @type {__ParaglideOptionalMessage<Classroom_Code_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_hint", () => /** @type {LocalizedString} */ (`學生輸入這組邀請碼或掃描 QR code 即可加入目前活動。`), () => /** @type {LocalizedString} */ (`Students can enter this code or scan the QR code to join the current activity.`), () => /** @type {LocalizedString} */ (`Los estudiantes pueden introducir este código o escanear el código QR para unirse a la actividad actual.`), () => /** @type {LocalizedString} */ (`学生はこのコードを入力するか QR コードをスキャンして、現在のアクティビティに参加できます。`)));
export { classroom_code_hint as "classroom_code_hint" };

/** @typedef {{}} Classroom_Code_LabelInputs */

/**
* | output |
* | --- |
* | "Invite code" |
**/
const classroom_code_label = /** @type {__ParaglideOptionalMessage<Classroom_Code_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_label", () => /** @type {LocalizedString} */ (`邀請碼`), () => /** @type {LocalizedString} */ (`Invite code`), () => /** @type {LocalizedString} */ (`Código de invitación`), () => /** @type {LocalizedString} */ (`招待コード`)));
export { classroom_code_label as "classroom_code_label" };

/** @typedef {{}} Classroom_Code_QrInputs */

/**
* | output |
* | --- |
* | "QR & links" |
**/
const classroom_code_qr = /** @type {__ParaglideOptionalMessage<Classroom_Code_QrInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_qr", () => /** @type {LocalizedString} */ (`QR 與連結`), () => /** @type {LocalizedString} */ (`QR & links`), () => /** @type {LocalizedString} */ (`QR y enlaces`), () => /** @type {LocalizedString} */ (`QR とリンク`)));
export { classroom_code_qr as "classroom_code_qr" };

/** @typedef {{}} Classroom_Code_TitleInputs */

/**
* | output |
* | --- |
* | "Classroom invite code" |
**/
const classroom_code_title = /** @type {__ParaglideOptionalMessage<Classroom_Code_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_title", () => /** @type {LocalizedString} */ (`教室邀請碼`), () => /** @type {LocalizedString} */ (`Classroom invite code`), () => /** @type {LocalizedString} */ (`Código de invitación del aula`), () => /** @type {LocalizedString} */ (`クラスルームの招待コード`)));
export { classroom_code_title as "classroom_code_title" };

/** @typedef {{}} Classroom_Code_Use_Link_HintInputs */

/**
* | output |
* | --- |
* | "To invite students into the classroom before starting a topic, use an invitation link below." |
**/
const classroom_code_use_link_hint = /** @type {__ParaglideOptionalMessage<Classroom_Code_Use_Link_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_use_link_hint", () => /** @type {LocalizedString} */ (`若要先讓學生加入班級，請改用下方的「邀請連結」。`), () => /** @type {LocalizedString} */ (`To invite students into the classroom before starting a topic, use an invitation link below.`), () => /** @type {LocalizedString} */ (`Para invitar estudiantes al aula antes de iniciar un tema, usa un enlace de invitación abajo.`), () => /** @type {LocalizedString} */ (`題材を開始する前に学生をクラスルームに招待したい場合は、下の「招待リンク」を使ってください。`)));
export { classroom_code_use_link_hint as "classroom_code_use_link_hint" };

/** @typedef {{}} Classroom_Copy_FromInputs */

/**
* | output |
* | --- |
* | "Copy an existing topic" |
**/
const classroom_copy_from = /** @type {__ParaglideOptionalMessage<Classroom_Copy_FromInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_copy_from", () => /** @type {LocalizedString} */ (`複製既有議題`), () => /** @type {LocalizedString} */ (`Copy an existing topic`), () => /** @type {LocalizedString} */ (`Copiar un tema existente`), () => /** @type {LocalizedString} */ (`既存の題材をコピー`)));
export { classroom_copy_from as "classroom_copy_from" };

/** @typedef {{}} Classroom_Copy_Other_ClassInputs */

/**
* | output |
* | --- |
* | "Topics from another classroom" |
**/
const classroom_copy_other_class = /** @type {__ParaglideOptionalMessage<Classroom_Copy_Other_ClassInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_copy_other_class", () => /** @type {LocalizedString} */ (`其他班級的議題`), () => /** @type {LocalizedString} */ (`Topics from another classroom`), () => /** @type {LocalizedString} */ (`Temas de otra clase`), () => /** @type {LocalizedString} */ (`他のクラスの題材`)));
export { classroom_copy_other_class as "classroom_copy_other_class" };

/** @typedef {{}} Classroom_Created_LabelInputs */

/**
* | output |
* | --- |
* | "Opened on" |
**/
const classroom_created_label = /** @type {__ParaglideOptionalMessage<Classroom_Created_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_created_label", () => /** @type {LocalizedString} */ (`開課日期`), () => /** @type {LocalizedString} */ (`Opened on`), () => /** @type {LocalizedString} */ (`Abierta el`), () => /** @type {LocalizedString} */ (`開設日`)));
export { classroom_created_label as "classroom_created_label" };

/** @typedef {{}} Classroom_CurrentInputs */

/**
* | output |
* | --- |
* | "Current topic" |
**/
const classroom_current = /** @type {__ParaglideOptionalMessage<Classroom_CurrentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_current", () => /** @type {LocalizedString} */ (`目前的主題`), () => /** @type {LocalizedString} */ (`Current topic`), () => /** @type {LocalizedString} */ (`Tema actual`), () => /** @type {LocalizedString} */ (`現在の題材`)));
export { classroom_current as "classroom_current" };

/** @typedef {{}} Classroom_DeleteInputs */

/**
* | output |
* | --- |
* | "Delete classroom" |
**/
const classroom_delete = /** @type {__ParaglideOptionalMessage<Classroom_DeleteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_delete", () => /** @type {LocalizedString} */ (`刪除教室`), () => /** @type {LocalizedString} */ (`Delete classroom`), () => /** @type {LocalizedString} */ (`Eliminar aula`), () => /** @type {LocalizedString} */ (`教室を削除`)));
export { classroom_delete as "classroom_delete" };

/** @typedef {{ name: NonNullable<unknown> }} Classroom_Delete_BodyInputs */

/**
* | output |
* | --- |
* | "Every topic, member and report in “{name}” will be deleted for good. Students will no longer see this classroom." |
**/
const classroom_delete_body = /** @type {__ParaglideMessage<Classroom_Delete_BodyInputs>} */ (/* @__PURE__ */ __paraglideMessage("classroom_delete_body", i => /** @type {LocalizedString} */ (`「${i?.name}」的所有主題、成員與報告都會一起刪除，無法復原。學生將看不到這間教室。`), i => /** @type {LocalizedString} */ (`Every topic, member and report in “${i?.name}” will be deleted for good. Students will no longer see this classroom.`), i => /** @type {LocalizedString} */ (`Todos los temas, miembros e informes de «${i?.name}» se eliminarán para siempre. Los estudiantes dejarán de ver esta aula.`), i => /** @type {LocalizedString} */ (`「${i?.name}」のすべての題材・メンバー・レポートが完全に削除されます。学生はこの教室を見られなくなります。`)));
export { classroom_delete_body as "classroom_delete_body" };

/** @typedef {{}} Classroom_Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete this classroom?" |
**/
const classroom_delete_title = /** @type {__ParaglideOptionalMessage<Classroom_Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_delete_title", () => /** @type {LocalizedString} */ (`確定要刪除這間教室嗎？`), () => /** @type {LocalizedString} */ (`Delete this classroom?`), () => /** @type {LocalizedString} */ (`¿Eliminar esta aula?`), () => /** @type {LocalizedString} */ (`この教室を削除しますか？`)));
export { classroom_delete_title as "classroom_delete_title" };

/** @typedef {{}} Classroom_EnterInputs */

/**
* | output |
* | --- |
* | "Join the discussion" |
**/
const classroom_enter = /** @type {__ParaglideOptionalMessage<Classroom_EnterInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_enter", () => /** @type {LocalizedString} */ (`進入討論`), () => /** @type {LocalizedString} */ (`Join the discussion`), () => /** @type {LocalizedString} */ (`Entrar a la discusión`), () => /** @type {LocalizedString} */ (`議論に参加`)));
export { classroom_enter as "classroom_enter" };

/** @typedef {{}} Classroom_FinishedInputs */

/**
* | output |
* | --- |
* | "Ended" |
**/
const classroom_finished = /** @type {__ParaglideOptionalMessage<Classroom_FinishedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_finished", () => /** @type {LocalizedString} */ (`已結束`), () => /** @type {LocalizedString} */ (`Ended`), () => /** @type {LocalizedString} */ (`Terminado`), () => /** @type {LocalizedString} */ (`終了`)));
export { classroom_finished as "classroom_finished" };

/** @typedef {{}} Classroom_First_TopicInputs */

/**
* | output |
* | --- |
* | "Choose the first topic" |
**/
const classroom_first_topic = /** @type {__ParaglideOptionalMessage<Classroom_First_TopicInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_first_topic", () => /** @type {LocalizedString} */ (`選擇第一個主題`), () => /** @type {LocalizedString} */ (`Choose the first topic`), () => /** @type {LocalizedString} */ (`Elige el primer tema`), () => /** @type {LocalizedString} */ (`最初の題材を選ぶ`)));
export { classroom_first_topic as "classroom_first_topic" };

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