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

/** @typedef {{}} Chat_Delete_ConfirmInputs */

/**
* | output |
* | --- |
* | "Delete this chat?" |
**/
const chat_delete_confirm = /** @type {__ParaglideOptionalMessage<Chat_Delete_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_delete_confirm", () => /** @type {LocalizedString} */ (`確定要刪除這段對話嗎？`), () => /** @type {LocalizedString} */ (`Delete this chat?`), () => /** @type {LocalizedString} */ (`¿Eliminar este chat?`), () => /** @type {LocalizedString} */ (`このチャットを削除しますか？`)));
export { chat_delete_confirm as "chat_delete_confirm" };

/** @typedef {{}} Chat_EmptyInputs */

/**
* | output |
* | --- |
* | "No chats yet — ask a question to begin." |
**/
const chat_empty = /** @type {__ParaglideOptionalMessage<Chat_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("chat_empty", () => /** @type {LocalizedString} */ (`還沒有對話，問一個問題開始吧。`), () => /** @type {LocalizedString} */ (`No chats yet — ask a question to begin.`), () => /** @type {LocalizedString} */ (`Aún no hay chats: haz una pregunta para empezar.`), () => /** @type {LocalizedString} */ (`チャットはまだありません。質問して始めましょう。`)));
export { chat_empty as "chat_empty" };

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

/** @typedef {{}} Classroom_Code_Before_ActivityInputs */

/**
* | output |
* | --- |
* | "Before any live activity starts, signed-in students can join the class with this code." |
**/
const classroom_code_before_activity = /** @type {__ParaglideOptionalMessage<Classroom_Code_Before_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_before_activity", () => /** @type {LocalizedString} */ (`尚無進行中的正式活動時，已登入的學生仍可用這組班級邀請碼先加入班級。`), () => /** @type {LocalizedString} */ (`Before any live activity starts, signed-in students can join the class with this code.`), () => /** @type {LocalizedString} */ (`Antes de que empiece cualquier actividad en directo, los estudiantes con sesión iniciada pueden unirse a la clase con este código.`), () => /** @type {LocalizedString} */ (`進行中のライブ活動がない間も、ログイン済みの生徒はこのクラスコードでクラスに参加できます。`)));
export { classroom_code_before_activity as "classroom_code_before_activity" };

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

/** @typedef {{}} Classroom_Code_DisableInputs */

/**
* | output |
* | --- |
* | "Turn off code" |
**/
const classroom_code_disable = /** @type {__ParaglideOptionalMessage<Classroom_Code_DisableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_disable", () => /** @type {LocalizedString} */ (`停用邀請碼`), () => /** @type {LocalizedString} */ (`Turn off code`), () => /** @type {LocalizedString} */ (`Desactivar código`), () => /** @type {LocalizedString} */ (`コードを無効にする`)));
export { classroom_code_disable as "classroom_code_disable" };

/** @typedef {{}} Classroom_Code_DisabledInputs */

/**
* | output |
* | --- |
* | "The class code is turned off. Turn it on to let students join the class with a code again." |
**/
const classroom_code_disabled = /** @type {__ParaglideOptionalMessage<Classroom_Code_DisabledInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_disabled", () => /** @type {LocalizedString} */ (`邀請碼已停用。開啟後學生就能再次用邀請碼加入班級。`), () => /** @type {LocalizedString} */ (`The class code is turned off. Turn it on to let students join the class with a code again.`), () => /** @type {LocalizedString} */ (`El código de clase está desactivado. Actívalo para que el alumnado pueda volver a unirse con un código.`), () => /** @type {LocalizedString} */ (`クラスコードは無効になっています。有効にすると生徒は再びコードでクラスに参加できます。`)));
export { classroom_code_disabled as "classroom_code_disabled" };

/** @typedef {{}} Classroom_Code_EnableInputs */

/**
* | output |
* | --- |
* | "Turn on code" |
**/
const classroom_code_enable = /** @type {__ParaglideOptionalMessage<Classroom_Code_EnableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_enable", () => /** @type {LocalizedString} */ (`啟用邀請碼`), () => /** @type {LocalizedString} */ (`Turn on code`), () => /** @type {LocalizedString} */ (`Activar código`), () => /** @type {LocalizedString} */ (`コードを有効にする`)));
export { classroom_code_enable as "classroom_code_enable" };

/** @typedef {{}} Classroom_Code_HintInputs */

/**
* | output |
* | --- |
* | "Students enter this class code or scan the QR code to join the class. With exactly one live activity running they enter it directly; otherwise they land on t..." |
**/
const classroom_code_hint = /** @type {__ParaglideOptionalMessage<Classroom_Code_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_hint", () => /** @type {LocalizedString} */ (`學生輸入這組班級邀請碼或掃描 QR code 即可加入班級；若正好只有一場進行中的活動會直接進入，否則會先到班級頁。`), () => /** @type {LocalizedString} */ (`Students enter this class code or scan the QR code to join the class. With exactly one live activity running they enter it directly; otherwise they land on the class page.`), () => /** @type {LocalizedString} */ (`El alumnado introduce este código de clase o escanea el código QR para unirse a la clase. Con una sola actividad en directo entra directamente; si no, llega a la página de la clase.`), () => /** @type {LocalizedString} */ (`生徒はこのクラスコードを入力するか QR コードを読み取るとクラスに参加できます。進行中のライブ活動が 1 つだけならその活動に直接入り、それ以外はクラスページに移動します。`)));
export { classroom_code_hint as "classroom_code_hint" };

/** @typedef {{}} Classroom_Code_LabelInputs */

/**
* | output |
* | --- |
* | "Invite code" |
**/
const classroom_code_label = /** @type {__ParaglideOptionalMessage<Classroom_Code_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_label", () => /** @type {LocalizedString} */ (`邀請碼`), () => /** @type {LocalizedString} */ (`Invite code`), () => /** @type {LocalizedString} */ (`Código de invitación`), () => /** @type {LocalizedString} */ (`招待コード`)));
export { classroom_code_label as "classroom_code_label" };

/** @typedef {{}} Classroom_Code_ProjectInputs */

/**
* | output |
* | --- |
* | "Projection mode" |
**/
const classroom_code_project = /** @type {__ParaglideOptionalMessage<Classroom_Code_ProjectInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_project", () => /** @type {LocalizedString} */ (`投影模式`), () => /** @type {LocalizedString} */ (`Projection mode`), () => /** @type {LocalizedString} */ (`Modo proyección`), () => /** @type {LocalizedString} */ (`投影モード`)));
export { classroom_code_project as "classroom_code_project" };

/** @typedef {{}} Classroom_Code_QrInputs */

/**
* | output |
* | --- |
* | "QR & links" |
**/
const classroom_code_qr = /** @type {__ParaglideOptionalMessage<Classroom_Code_QrInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_qr", () => /** @type {LocalizedString} */ (`QR 與連結`), () => /** @type {LocalizedString} */ (`QR & links`), () => /** @type {LocalizedString} */ (`QR y enlaces`), () => /** @type {LocalizedString} */ (`QR とリンク`)));
export { classroom_code_qr as "classroom_code_qr" };

/** @typedef {{}} Classroom_Code_ResetInputs */

/**
* | output |
* | --- |
* | "Reset code" |
**/
const classroom_code_reset = /** @type {__ParaglideOptionalMessage<Classroom_Code_ResetInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_reset", () => /** @type {LocalizedString} */ (`重設邀請碼`), () => /** @type {LocalizedString} */ (`Reset code`), () => /** @type {LocalizedString} */ (`Restablecer código`), () => /** @type {LocalizedString} */ (`コードを再発行`)));
export { classroom_code_reset as "classroom_code_reset" };

/** @typedef {{}} Classroom_Code_Reset_BodyInputs */

/**
* | output |
* | --- |
* | "The old code stops working immediately. Anyone who noted it down will need the new code." |
**/
const classroom_code_reset_body = /** @type {__ParaglideOptionalMessage<Classroom_Code_Reset_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_reset_body", () => /** @type {LocalizedString} */ (`舊的邀請碼會立刻失效，已記下舊碼的人需要用新碼加入。`), () => /** @type {LocalizedString} */ (`The old code stops working immediately. Anyone who noted it down will need the new code.`), () => /** @type {LocalizedString} */ (`El código anterior deja de funcionar de inmediato. Quien lo hubiera anotado necesitará el nuevo código.`), () => /** @type {LocalizedString} */ (`以前のコードはすぐに使えなくなります。控えていた人には新しいコードを伝えてください。`)));
export { classroom_code_reset_body as "classroom_code_reset_body" };

/** @typedef {{}} Classroom_Code_Reset_TitleInputs */

/**
* | output |
* | --- |
* | "Reset the class join code?" |
**/
const classroom_code_reset_title = /** @type {__ParaglideOptionalMessage<Classroom_Code_Reset_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_reset_title", () => /** @type {LocalizedString} */ (`要重設班級邀請碼嗎？`), () => /** @type {LocalizedString} */ (`Reset the class join code?`), () => /** @type {LocalizedString} */ (`¿Restablecer el código de clase?`), () => /** @type {LocalizedString} */ (`クラスの招待コードを再発行しますか？`)));
export { classroom_code_reset_title as "classroom_code_reset_title" };

/** @typedef {{}} Classroom_Code_TitleInputs */

/**
* | output |
* | --- |
* | "Class join code" |
**/
const classroom_code_title = /** @type {__ParaglideOptionalMessage<Classroom_Code_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("classroom_code_title", () => /** @type {LocalizedString} */ (`班級邀請碼`), () => /** @type {LocalizedString} */ (`Class join code`), () => /** @type {LocalizedString} */ (`Código de clase`), () => /** @type {LocalizedString} */ (`クラスの招待コード`)));
export { classroom_code_title as "classroom_code_title" };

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