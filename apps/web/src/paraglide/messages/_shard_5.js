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

/** @typedef {{}} Chat_Group_OlderInputs */

/**
* | output |
* | --- |
* | "Older" |
**/
const chat_group_older = /** @type {__ParaglideOptionalMessage<Chat_Group_OlderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_group_older", () => /** @type {LocalizedString} */ (`更早`), () => /** @type {LocalizedString} */ (`Older`), () => /** @type {LocalizedString} */ (`Anteriores`), () => /** @type {LocalizedString} */ (`それより前`)));
export { chat_group_older as "chat_group_older" };

/** @typedef {{}} Chat_Group_TodayInputs */

/**
* | output |
* | --- |
* | "Today" |
**/
const chat_group_today = /** @type {__ParaglideOptionalMessage<Chat_Group_TodayInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_group_today", () => /** @type {LocalizedString} */ (`今天`), () => /** @type {LocalizedString} */ (`Today`), () => /** @type {LocalizedString} */ (`Hoy`), () => /** @type {LocalizedString} */ (`今日`)));
export { chat_group_today as "chat_group_today" };

/** @typedef {{}} Chat_Group_WeekInputs */

/**
* | output |
* | --- |
* | "Previous 7 days" |
**/
const chat_group_week = /** @type {__ParaglideOptionalMessage<Chat_Group_WeekInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_group_week", () => /** @type {LocalizedString} */ (`過去 7 天`), () => /** @type {LocalizedString} */ (`Previous 7 days`), () => /** @type {LocalizedString} */ (`Últimos 7 días`), () => /** @type {LocalizedString} */ (`過去7日間`)));
export { chat_group_week as "chat_group_week" };

/** @typedef {{}} Chat_Group_YesterdayInputs */

/**
* | output |
* | --- |
* | "Yesterday" |
**/
const chat_group_yesterday = /** @type {__ParaglideOptionalMessage<Chat_Group_YesterdayInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_group_yesterday", () => /** @type {LocalizedString} */ (`昨天`), () => /** @type {LocalizedString} */ (`Yesterday`), () => /** @type {LocalizedString} */ (`Ayer`), () => /** @type {LocalizedString} */ (`昨日`)));
export { chat_group_yesterday as "chat_group_yesterday" };

/** @typedef {{}} Chat_MissingInputs */

/**
* | output |
* | --- |
* | "This chat could not be found." |
**/
const chat_missing = /** @type {__ParaglideOptionalMessage<Chat_MissingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_missing", () => /** @type {LocalizedString} */ (`找不到這段對話。`), () => /** @type {LocalizedString} */ (`This chat could not be found.`), () => /** @type {LocalizedString} */ (`No se encontró este chat.`), () => /** @type {LocalizedString} */ (`このチャットは見つかりません。`)));
export { chat_missing as "chat_missing" };

/** @typedef {{}} Chat_NewInputs */

/**
* | output |
* | --- |
* | "New chat" |
**/
const chat_new = /** @type {__ParaglideOptionalMessage<Chat_NewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_new", () => /** @type {LocalizedString} */ (`新對話`), () => /** @type {LocalizedString} */ (`New chat`), () => /** @type {LocalizedString} */ (`Nuevo chat`), () => /** @type {LocalizedString} */ (`新しいチャット`)));
export { chat_new as "chat_new" };

/** @typedef {{}} Chat_No_MatchInputs */

/**
* | output |
* | --- |
* | "No matching chats." |
**/
const chat_no_match = /** @type {__ParaglideOptionalMessage<Chat_No_MatchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_no_match", () => /** @type {LocalizedString} */ (`沒有符合的對話。`), () => /** @type {LocalizedString} */ (`No matching chats.`), () => /** @type {LocalizedString} */ (`No hay chats coincidentes.`), () => /** @type {LocalizedString} */ (`一致するチャットはありません。`)));
export { chat_no_match as "chat_no_match" };

/** @typedef {{}} Chat_RenameInputs */

/**
* | output |
* | --- |
* | "Rename" |
**/
const chat_rename = /** @type {__ParaglideOptionalMessage<Chat_RenameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_rename", () => /** @type {LocalizedString} */ (`重新命名`), () => /** @type {LocalizedString} */ (`Rename`), () => /** @type {LocalizedString} */ (`Renombrar`), () => /** @type {LocalizedString} */ (`名前を変更`)));
export { chat_rename as "chat_rename" };

/** @typedef {{}} Chat_SearchInputs */

/**
* | output |
* | --- |
* | "Search chats…" |
**/
const chat_search = /** @type {__ParaglideOptionalMessage<Chat_SearchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_search", () => /** @type {LocalizedString} */ (`搜尋對話…`), () => /** @type {LocalizedString} */ (`Search chats…`), () => /** @type {LocalizedString} */ (`Buscar chats…`), () => /** @type {LocalizedString} */ (`チャットを検索…`)));
export { chat_search as "chat_search" };

/** @typedef {{}} Chat_SidebarInputs */

/**
* | output |
* | --- |
* | "Topics" |
**/
const chat_sidebar = /** @type {__ParaglideOptionalMessage<Chat_SidebarInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_sidebar", () => /** @type {LocalizedString} */ (`主題列表`), () => /** @type {LocalizedString} */ (`Topics`), () => /** @type {LocalizedString} */ (`Temas`), () => /** @type {LocalizedString} */ (`トピック一覧`)));
export { chat_sidebar as "chat_sidebar" };

/** @typedef {{}} Chat_Solo_SubtitleInputs */

/**
* | output |
* | --- |
* | "Solo dialogue" |
**/
const chat_solo_subtitle = /** @type {__ParaglideOptionalMessage<Chat_Solo_SubtitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_solo_subtitle", () => /** @type {LocalizedString} */ (`單人對話`), () => /** @type {LocalizedString} */ (`Solo dialogue`), () => /** @type {LocalizedString} */ (`Diálogo individual`), () => /** @type {LocalizedString} */ (`個人対話`)));
export { chat_solo_subtitle as "chat_solo_subtitle" };

/** @typedef {{}} Chat_Start_HintInputs */

/**
* | output |
* | --- |
* | "Enter to send, Shift + Enter for a new line" |
**/
const chat_start_hint = /** @type {__ParaglideOptionalMessage<Chat_Start_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_start_hint", () => /** @type {LocalizedString} */ (`Enter 送出，Shift + Enter 換行`), () => /** @type {LocalizedString} */ (`Enter to send, Shift + Enter for a new line`), () => /** @type {LocalizedString} */ (`Enter para enviar, Shift + Enter para nueva línea`), () => /** @type {LocalizedString} */ (`Enter で送信、Shift + Enter で改行`)));
export { chat_start_hint as "chat_start_hint" };

/** @typedef {{}} Chat_Start_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Type a question you want to think through…" |
**/
const chat_start_placeholder = /** @type {__ParaglideOptionalMessage<Chat_Start_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_start_placeholder", () => /** @type {LocalizedString} */ (`輸入一個你想想清楚的問題…`), () => /** @type {LocalizedString} */ (`Type a question you want to think through…`), () => /** @type {LocalizedString} */ (`Escribe una pregunta que quieras pensar a fondo…`), () => /** @type {LocalizedString} */ (`整理したい質問を入力…`)));
export { chat_start_placeholder as "chat_start_placeholder" };

/** @typedef {{}} Chat_Suggest_1Inputs */

/**
* | output |
* | --- |
* | "Does effort always pay off?" |
**/
const chat_suggest_1 = /** @type {__ParaglideOptionalMessage<Chat_Suggest_1Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_suggest_1", () => /** @type {LocalizedString} */ (`努力就一定會有回報嗎？`), () => /** @type {LocalizedString} */ (`Does effort always pay off?`), () => /** @type {LocalizedString} */ (`¿El esfuerzo siempre se recompensa?`), () => /** @type {LocalizedString} */ (`努力は必ず報われるのか？`)));
export { chat_suggest_1 as "chat_suggest_1" };

/** @typedef {{}} Chat_Suggest_2Inputs */

/**
* | output |
* | --- |
* | "Where are the limits of freedom?" |
**/
const chat_suggest_2 = /** @type {__ParaglideOptionalMessage<Chat_Suggest_2Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_suggest_2", () => /** @type {LocalizedString} */ (`自由的界線在哪裡？`), () => /** @type {LocalizedString} */ (`Where are the limits of freedom?`), () => /** @type {LocalizedString} */ (`¿Dónde están los límites de la libertad?`), () => /** @type {LocalizedString} */ (`自由の限界はどこにあるのか？`)));
export { chat_suggest_2 as "chat_suggest_2" };

/** @typedef {{}} Chat_Suggest_3Inputs */

/**
* | output |
* | --- |
* | "Should I report a friend who did wrong?" |
**/
const chat_suggest_3 = /** @type {__ParaglideOptionalMessage<Chat_Suggest_3Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_suggest_3", () => /** @type {LocalizedString} */ (`朋友犯錯，我該不該檢舉？`), () => /** @type {LocalizedString} */ (`Should I report a friend who did wrong?`), () => /** @type {LocalizedString} */ (`¿Debo denunciar a un amigo que hizo algo mal?`), () => /** @type {LocalizedString} */ (`過ちを犯した友人を告発すべきか？`)));
export { chat_suggest_3 as "chat_suggest_3" };

/** @typedef {{}} Chat_UntitledInputs */

/**
* | output |
* | --- |
* | "Untitled chat" |
**/
const chat_untitled = /** @type {__ParaglideOptionalMessage<Chat_UntitledInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_untitled", () => /** @type {LocalizedString} */ (`未命名對話`), () => /** @type {LocalizedString} */ (`Untitled chat`), () => /** @type {LocalizedString} */ (`Chat sin título`), () => /** @type {LocalizedString} */ (`無題のチャット`)));
export { chat_untitled as "chat_untitled" };

/** @typedef {{}} Classroom_AboutInputs */

/**
* | output |
* | --- |
* | "About this classroom" |
**/
const classroom_about = /** @type {__ParaglideOptionalMessage<Classroom_AboutInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_about", () => /** @type {LocalizedString} */ (`關於這間教室`), () => /** @type {LocalizedString} */ (`About this classroom`), () => /** @type {LocalizedString} */ (`Sobre esta clase`), () => /** @type {LocalizedString} */ (`この教室について`)));
export { classroom_about as "classroom_about" };

/** @typedef {{ n: NonNullable<unknown> }} Classroom_Active_CountInputs */

/**
* | output |
* | --- |
* | "{n} active activities" |
**/
const classroom_active_count = /** @type {__ParaglideMessage<Classroom_Active_CountInputs>} */ (/* @__PURE__ */ __paraglideMessage("classroom_active_count", i => /** @type {LocalizedString} */ (`進行中 ${i?.n} 個活動`), i => /** @type {LocalizedString} */ (`${i?.n} active activities`), i => /** @type {LocalizedString} */ (`${i?.n} actividades activas`), i => /** @type {LocalizedString} */ (`進行中 ${i?.n} 件のアクティビティ`)));
export { classroom_active_count as "classroom_active_count" };

/** @typedef {{}} Classroom_Activity_InviteInputs */

/**
* | output |
* | --- |
* | "Create an invite link" |
**/
const classroom_activity_invite = /** @type {__ParaglideOptionalMessage<Classroom_Activity_InviteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_activity_invite", () => /** @type {LocalizedString} */ (`產生邀請連結`), () => /** @type {LocalizedString} */ (`Create an invite link`), () => /** @type {LocalizedString} */ (`Crear enlace de invitación`), () => /** @type {LocalizedString} */ (`招待リンクを作成`)));
export { classroom_activity_invite as "classroom_activity_invite" };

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

/** @typedef {{}} Classroom_Archive_ActionInputs */

/**
* | output |
* | --- |
* | "Archive" |
**/
const classroom_archive_action = /** @type {__ParaglideOptionalMessage<Classroom_Archive_ActionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_archive_action", () => /** @type {LocalizedString} */ (`封存教室`), () => /** @type {LocalizedString} */ (`Archive`), () => /** @type {LocalizedString} */ (`Archivar`), () => /** @type {LocalizedString} */ (`クラスをアーカイブ`)));
export { classroom_archive_action as "classroom_archive_action" };

/** @typedef {{}} Classroom_Archive_ConfirmInputs */

/**
* | output |
* | --- |
* | "Archive" |
**/
const classroom_archive_confirm = /** @type {__ParaglideOptionalMessage<Classroom_Archive_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_archive_confirm", () => /** @type {LocalizedString} */ (`封存教室`), () => /** @type {LocalizedString} */ (`Archive`), () => /** @type {LocalizedString} */ (`Archivar`), () => /** @type {LocalizedString} */ (`アーカイブする`)));
export { classroom_archive_confirm as "classroom_archive_confirm" };

/** @typedef {{}} Classroom_Archive_MessageInputs */

/**
* | output |
* | --- |
* | "After archiving, this classroom will be hidden from the regular classroom list, and new members will no longer be able to join using its invite code. Existin..." |
**/
const classroom_archive_message = /** @type {__ParaglideOptionalMessage<Classroom_Archive_MessageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_archive_message", () => /** @type {LocalizedString} */ (`封存後，教室會從一般列表中隱藏，也無法再透過邀請碼加入。既有活動、討論與報告資料都會保留。`), () => /** @type {LocalizedString} */ (`After archiving, this classroom will be hidden from the regular classroom list, and new members will no longer be able to join using its invite code. Existing activities, discussions, and reports will be preserved.`), () => /** @type {LocalizedString} */ (`Al archivar esta aula, dejará de aparecer en la lista habitual y los nuevos miembros ya no podrán unirse mediante el código de invitación. Las actividades, los debates y los informes existentes se conservarán.`), () => /** @type {LocalizedString} */ (`アーカイブすると、このクラスは通常の一覧に表示されなくなり、招待コードを使って新しいメンバーが参加することもできなくなります。既存のアクティビティ、ディスカッション、レポートは保持されます。`)));
export { classroom_archive_message as "classroom_archive_message" };

/** @typedef {{}} Classroom_Archive_TitleInputs */

/**
* | output |
* | --- |
* | "Are you sure you want to archive this classroom?" |
**/
const classroom_archive_title = /** @type {__ParaglideOptionalMessage<Classroom_Archive_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_archive_title", () => /** @type {LocalizedString} */ (`確定要封存這間教室嗎？`), () => /** @type {LocalizedString} */ (`Are you sure you want to archive this classroom?`), () => /** @type {LocalizedString} */ (`¿Estás seguro de que quieres archivar esta aula?`), () => /** @type {LocalizedString} */ (`このクラスをアーカイブしてもよろしいですか？`)));
export { classroom_archive_title as "classroom_archive_title" };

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