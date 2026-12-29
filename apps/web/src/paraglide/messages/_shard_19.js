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

/** @typedef {{}} Room_Activity_EmptyInputs */

/**
* | output |
* | --- |
* | "No other activities yet." |
**/
const room_activity_empty = /** @type {__ParaglideOptionalMessage<Room_Activity_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_activity_empty", () => /** @type {LocalizedString} */ (`還沒有其他活動。`), () => /** @type {LocalizedString} */ (`No other activities yet.`), () => /** @type {LocalizedString} */ (`Aún no hay otras actividades.`), () => /** @type {LocalizedString} */ (`他のアクティビティはまだありません。`)));
export { room_activity_empty as "room_activity_empty" };

/** @typedef {{}} Room_Activity_HistoryInputs */

/**
* | output |
* | --- |
* | "Activity history" |
**/
const room_activity_history = /** @type {__ParaglideOptionalMessage<Room_Activity_HistoryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_activity_history", () => /** @type {LocalizedString} */ (`活動紀錄`), () => /** @type {LocalizedString} */ (`Activity history`), () => /** @type {LocalizedString} */ (`Historial de actividades`), () => /** @type {LocalizedString} */ (`アクティビティ履歴`)));
export { room_activity_history as "room_activity_history" };

/** @typedef {{}} Room_Activity_TestInputs */

/**
* | output |
* | --- |
* | "Test" |
**/
const room_activity_test = /** @type {__ParaglideOptionalMessage<Room_Activity_TestInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_activity_test", () => /** @type {LocalizedString} */ (`測試`), () => /** @type {LocalizedString} */ (`Test`), () => /** @type {LocalizedString} */ (`Prueba`), () => /** @type {LocalizedString} */ (`テスト`)));
export { room_activity_test as "room_activity_test" };

/** @typedef {{}} Room_Announce_Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete this announcement?" |
**/
const room_announce_delete_title = /** @type {__ParaglideOptionalMessage<Room_Announce_Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_announce_delete_title", () => /** @type {LocalizedString} */ (`確定要刪除這則公告嗎？`), () => /** @type {LocalizedString} */ (`Delete this announcement?`), () => /** @type {LocalizedString} */ (`¿Eliminar este anuncio?`), () => /** @type {LocalizedString} */ (`このお知らせを削除しますか？`)));
export { room_announce_delete_title as "room_announce_delete_title" };

/** @typedef {{}} Room_Announce_EmptyInputs */

/**
* | output |
* | --- |
* | "No announcements yet." |
**/
const room_announce_empty = /** @type {__ParaglideOptionalMessage<Room_Announce_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_announce_empty", () => /** @type {LocalizedString} */ (`還沒有公告。`), () => /** @type {LocalizedString} */ (`No announcements yet.`), () => /** @type {LocalizedString} */ (`Aún no hay anuncios.`), () => /** @type {LocalizedString} */ (`お知らせはまだありません。`)));
export { room_announce_empty as "room_announce_empty" };

/** @typedef {{}} Room_Announce_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Share an announcement with the class…" |
**/
const room_announce_placeholder = /** @type {__ParaglideOptionalMessage<Room_Announce_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_announce_placeholder", () => /** @type {LocalizedString} */ (`向全班發布一則公告…`), () => /** @type {LocalizedString} */ (`Share an announcement with the class…`), () => /** @type {LocalizedString} */ (`Comparte un anuncio con la clase…`), () => /** @type {LocalizedString} */ (`クラスにお知らせを共有…`)));
export { room_announce_placeholder as "room_announce_placeholder" };

/** @typedef {{}} Room_Announce_PublishInputs */

/**
* | output |
* | --- |
* | "Post" |
**/
const room_announce_publish = /** @type {__ParaglideOptionalMessage<Room_Announce_PublishInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_announce_publish", () => /** @type {LocalizedString} */ (`發布`), () => /** @type {LocalizedString} */ (`Post`), () => /** @type {LocalizedString} */ (`Publicar`), () => /** @type {LocalizedString} */ (`投稿`)));
export { room_announce_publish as "room_announce_publish" };

/** @typedef {{}} Room_Board_Delete_Reply_TitleInputs */

/**
* | output |
* | --- |
* | "Delete this reply?" |
**/
const room_board_delete_reply_title = /** @type {__ParaglideOptionalMessage<Room_Board_Delete_Reply_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_delete_reply_title", () => /** @type {LocalizedString} */ (`確定要刪除這則回覆嗎？`), () => /** @type {LocalizedString} */ (`Delete this reply?`), () => /** @type {LocalizedString} */ (`¿Eliminar esta respuesta?`), () => /** @type {LocalizedString} */ (`この返信を削除しますか？`)));
export { room_board_delete_reply_title as "room_board_delete_reply_title" };

/** @typedef {{}} Room_Board_Delete_Thread_BodyInputs */

/**
* | output |
* | --- |
* | "All of its replies will be deleted too. This can't be undone." |
**/
const room_board_delete_thread_body = /** @type {__ParaglideOptionalMessage<Room_Board_Delete_Thread_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_delete_thread_body", () => /** @type {LocalizedString} */ (`串內的所有回覆也會一起刪除，無法復原。`), () => /** @type {LocalizedString} */ (`All of its replies will be deleted too. This can't be undone.`), () => /** @type {LocalizedString} */ (`También se eliminarán todas sus respuestas. Esta acción no se puede deshacer.`), () => /** @type {LocalizedString} */ (`スレッド内のすべての返信も削除されます。取り消せません。`)));
export { room_board_delete_thread_body as "room_board_delete_thread_body" };

/** @typedef {{}} Room_Board_Delete_Thread_TitleInputs */

/**
* | output |
* | --- |
* | "Delete this thread?" |
**/
const room_board_delete_thread_title = /** @type {__ParaglideOptionalMessage<Room_Board_Delete_Thread_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_delete_thread_title", () => /** @type {LocalizedString} */ (`確定要刪除這個討論串嗎？`), () => /** @type {LocalizedString} */ (`Delete this thread?`), () => /** @type {LocalizedString} */ (`¿Eliminar este hilo?`), () => /** @type {LocalizedString} */ (`このスレッドを削除しますか？`)));
export { room_board_delete_thread_title as "room_board_delete_thread_title" };

/** @typedef {{}} Room_Board_EmptyInputs */

/**
* | output |
* | --- |
* | "No discussions yet — start the first one." |
**/
const room_board_empty = /** @type {__ParaglideOptionalMessage<Room_Board_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_empty", () => /** @type {LocalizedString} */ (`還沒有討論，發起第一個話題吧。`), () => /** @type {LocalizedString} */ (`No discussions yet — start the first one.`), () => /** @type {LocalizedString} */ (`Aún no hay debates; inicia el primero.`), () => /** @type {LocalizedString} */ (`議論はまだありません——最初のスレッドを立てましょう。`)));
export { room_board_empty as "room_board_empty" };

/** @typedef {{}} Room_Board_Hide_RepliesInputs */

/**
* | output |
* | --- |
* | "Hide replies" |
**/
const room_board_hide_replies = /** @type {__ParaglideOptionalMessage<Room_Board_Hide_RepliesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_hide_replies", () => /** @type {LocalizedString} */ (`收合回覆`), () => /** @type {LocalizedString} */ (`Hide replies`), () => /** @type {LocalizedString} */ (`Ocultar respuestas`), () => /** @type {LocalizedString} */ (`返信を隠す`)));
export { room_board_hide_replies as "room_board_hide_replies" };

/** @typedef {{}} Room_Board_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Ask a question or share an idea with the class…" |
**/
const room_board_placeholder = /** @type {__ParaglideOptionalMessage<Room_Board_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_placeholder", () => /** @type {LocalizedString} */ (`提出一個問題或想法，和同學一起討論…`), () => /** @type {LocalizedString} */ (`Ask a question or share an idea with the class…`), () => /** @type {LocalizedString} */ (`Haz una pregunta o comparte una idea con la clase…`), () => /** @type {LocalizedString} */ (`質問やアイデアをクラスに投げかけ…`)));
export { room_board_placeholder as "room_board_placeholder" };

/** @typedef {{}} Room_Board_PostInputs */

/**
* | output |
* | --- |
* | "Post" |
**/
const room_board_post = /** @type {__ParaglideOptionalMessage<Room_Board_PostInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_post", () => /** @type {LocalizedString} */ (`發表`), () => /** @type {LocalizedString} */ (`Post`), () => /** @type {LocalizedString} */ (`Publicar`), () => /** @type {LocalizedString} */ (`投稿`)));
export { room_board_post as "room_board_post" };

/** @typedef {{ n: NonNullable<unknown> }} Room_Board_RepliesInputs */

/**
* | output |
* | --- |
* | "{n} replies" |
**/
const room_board_replies = /** @type {__ParaglideMessage<Room_Board_RepliesInputs>} */ (/* @__PURE__ */ __paraglideMessage("room_board_replies", i => /** @type {LocalizedString} */ (`${i?.n} 則回覆`), i => /** @type {LocalizedString} */ (`${i?.n} replies`), i => /** @type {LocalizedString} */ (`${i?.n} respuestas`), i => /** @type {LocalizedString} */ (`${i?.n} 件の返信`)));
export { room_board_replies as "room_board_replies" };

/** @typedef {{}} Room_Board_ReplyInputs */

/**
* | output |
* | --- |
* | "Reply" |
**/
const room_board_reply = /** @type {__ParaglideOptionalMessage<Room_Board_ReplyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_reply", () => /** @type {LocalizedString} */ (`回覆`), () => /** @type {LocalizedString} */ (`Reply`), () => /** @type {LocalizedString} */ (`Responder`), () => /** @type {LocalizedString} */ (`返信`)));
export { room_board_reply as "room_board_reply" };

/** @typedef {{}} Room_Board_Reply_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Write a reply…" |
**/
const room_board_reply_placeholder = /** @type {__ParaglideOptionalMessage<Room_Board_Reply_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_board_reply_placeholder", () => /** @type {LocalizedString} */ (`寫下你的回覆…`), () => /** @type {LocalizedString} */ (`Write a reply…`), () => /** @type {LocalizedString} */ (`Escribe una respuesta…`), () => /** @type {LocalizedString} */ (`返信を書く…`)));
export { room_board_reply_placeholder as "room_board_reply_placeholder" };

/** @typedef {{}} Room_Copy_FailedInputs */

/**
* | output |
* | --- |
* | "Couldn’t copy the link. Select it above to copy it manually." |
**/
const room_copy_failed = /** @type {__ParaglideOptionalMessage<Room_Copy_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_copy_failed", () => /** @type {LocalizedString} */ (`無法複製，可以選取上方的連結。`), () => /** @type {LocalizedString} */ (`Couldn’t copy the link. Select it above to copy it manually.`), () => /** @type {LocalizedString} */ (`No se pudo copiar el enlace. Selecciónalo arriba para copiarlo.`), () => /** @type {LocalizedString} */ (`コピーできませんでした。上のリンクを選択して手動でコピーしてください。`)));
export { room_copy_failed as "room_copy_failed" };

/** @typedef {{}} Room_DeleteInputs */

/**
* | output |
* | --- |
* | "Delete" |
**/
const room_delete = /** @type {__ParaglideOptionalMessage<Room_DeleteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_delete", () => /** @type {LocalizedString} */ (`刪除`), () => /** @type {LocalizedString} */ (`Delete`), () => /** @type {LocalizedString} */ (`Eliminar`), () => /** @type {LocalizedString} */ (`削除`)));
export { room_delete as "room_delete" };

/** @typedef {{}} Room_Delete_BodyInputs */

/**
* | output |
* | --- |
* | "This can't be undone." |
**/
const room_delete_body = /** @type {__ParaglideOptionalMessage<Room_Delete_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_delete_body", () => /** @type {LocalizedString} */ (`刪除後無法復原。`), () => /** @type {LocalizedString} */ (`This can't be undone.`), () => /** @type {LocalizedString} */ (`Esta acción no se puede deshacer.`), () => /** @type {LocalizedString} */ (`この操作は取り消せません。`)));
export { room_delete_body as "room_delete_body" };

/** @typedef {{}} Room_Invite_Accept_ClassroomInputs */

/**
* | output |
* | --- |
* | "Join classroom" |
**/
const room_invite_accept_classroom = /** @type {__ParaglideOptionalMessage<Room_Invite_Accept_ClassroomInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_accept_classroom", () => /** @type {LocalizedString} */ (`加入班級`), () => /** @type {LocalizedString} */ (`Join classroom`), () => /** @type {LocalizedString} */ (`Unirme a la clase`), () => /** @type {LocalizedString} */ (`教室に参加`)));
export { room_invite_accept_classroom as "room_invite_accept_classroom" };

/** @typedef {{}} Room_Invite_Accept_CombinedInputs */

/**
* | output |
* | --- |
* | "Join classroom and activity" |
**/
const room_invite_accept_combined = /** @type {__ParaglideOptionalMessage<Room_Invite_Accept_CombinedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_accept_combined", () => /** @type {LocalizedString} */ (`加入班級並參加活動`), () => /** @type {LocalizedString} */ (`Join classroom and activity`), () => /** @type {LocalizedString} */ (`Unirme a la clase y participar`), () => /** @type {LocalizedString} */ (`教室とアクティビティに参加`)));
export { room_invite_accept_combined as "room_invite_accept_combined" };

/** @typedef {{}} Room_Invite_ActivityInputs */

/**
* | output |
* | --- |
* | "Activity" |
**/
const room_invite_activity = /** @type {__ParaglideOptionalMessage<Room_Invite_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_activity", () => /** @type {LocalizedString} */ (`活動`), () => /** @type {LocalizedString} */ (`Activity`), () => /** @type {LocalizedString} */ (`Actividad`), () => /** @type {LocalizedString} */ (`アクティビティ`)));
export { room_invite_activity as "room_invite_activity" };

/** @typedef {{}} Room_Invite_ClassroomInputs */

/**
* | output |
* | --- |
* | "Join the classroom" |
**/
const room_invite_classroom = /** @type {__ParaglideOptionalMessage<Room_Invite_ClassroomInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_classroom", () => /** @type {LocalizedString} */ (`加入班級`), () => /** @type {LocalizedString} */ (`Join the classroom`), () => /** @type {LocalizedString} */ (`Unirse a la clase`), () => /** @type {LocalizedString} */ (`教室に参加`)));
export { room_invite_classroom as "room_invite_classroom" };

/** @typedef {{}} Room_Invite_Classroom_ActivityInputs */

/**
* | output |
* | --- |
* | "Join the classroom and activity" |
**/
const room_invite_classroom_activity = /** @type {__ParaglideOptionalMessage<Room_Invite_Classroom_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_classroom_activity", () => /** @type {LocalizedString} */ (`加入班級與活動`), () => /** @type {LocalizedString} */ (`Join the classroom and activity`), () => /** @type {LocalizedString} */ (`Unirse a la clase y a la actividad`), () => /** @type {LocalizedString} */ (`教室とアクティビティに参加`)));
export { room_invite_classroom_activity as "room_invite_classroom_activity" };

/** @typedef {{}} Room_Invite_ExpiredInputs */

/**
* | output |
* | --- |
* | "Expired" |
**/
const room_invite_expired = /** @type {__ParaglideOptionalMessage<Room_Invite_ExpiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_expired", () => /** @type {LocalizedString} */ (`已到期`), () => /** @type {LocalizedString} */ (`Expired`), () => /** @type {LocalizedString} */ (`Caducada`), () => /** @type {LocalizedString} */ (`期限切れ`)));
export { room_invite_expired as "room_invite_expired" };

/** @typedef {{ date: NonNullable<unknown> }} Room_Invite_ExpiresInputs */

/**
* | output |
* | --- |
* | "Expires {date}" |
**/
const room_invite_expires = /** @type {__ParaglideMessage<Room_Invite_ExpiresInputs>} */ (/* @__PURE__ */ __paraglideMessage("room_invite_expires", i => /** @type {LocalizedString} */ (`${i?.date} 到期`), i => /** @type {LocalizedString} */ (`Expires ${i?.date}`), i => /** @type {LocalizedString} */ (`Caduca el ${i?.date}`), i => /** @type {LocalizedString} */ (`${i?.date} に期限切れ`)));
export { room_invite_expires as "room_invite_expires" };

/** @typedef {{}} Room_Invite_GuestInputs */

/**
* | output |
* | --- |
* | "Join the activity as a guest" |
**/
const room_invite_guest = /** @type {__ParaglideOptionalMessage<Room_Invite_GuestInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_guest", () => /** @type {LocalizedString} */ (`以訪客身分參加活動`), () => /** @type {LocalizedString} */ (`Join the activity as a guest`), () => /** @type {LocalizedString} */ (`Participar como invitado`), () => /** @type {LocalizedString} */ (`ゲストとしてアクティビティに参加`)));
export { room_invite_guest as "room_invite_guest" };

/** @typedef {{}} Room_Invite_No_ActivityInputs */

/**
* | output |
* | --- |
* | "Start a live activity to create an invitation for it." |
**/
const room_invite_no_activity = /** @type {__ParaglideOptionalMessage<Room_Invite_No_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_no_activity", () => /** @type {LocalizedString} */ (`開始一場正式活動後即可發出活動邀請。`), () => /** @type {LocalizedString} */ (`Start a live activity to create an invitation for it.`), () => /** @type {LocalizedString} */ (`Inicia una actividad para crear una invitación.`), () => /** @type {LocalizedString} */ (`本番アクティビティを開始すると、そのアクティビティへの招待を作成できます。`)));
export { room_invite_no_activity as "room_invite_no_activity" };

/** @typedef {{}} Room_Invite_OnceInputs */

/**
* | output |
* | --- |
* | "Copy or share this link before leaving this screen." |
**/
const room_invite_once = /** @type {__ParaglideOptionalMessage<Room_Invite_OnceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_once", () => /** @type {LocalizedString} */ (`離開這個畫面前，請先複製或分享連結。`), () => /** @type {LocalizedString} */ (`Copy or share this link before leaving this screen.`), () => /** @type {LocalizedString} */ (`Copia o comparte el enlace antes de salir de esta pantalla.`), () => /** @type {LocalizedString} */ (`この画面を離れる前に、リンクをコピーまたは共有してください。`)));
export { room_invite_once as "room_invite_once" };

/** @typedef {{}} Room_Invite_Pick_ActivityInputs */

/**
* | output |
* | --- |
* | "Choose an active activity" |
**/
const room_invite_pick_activity = /** @type {__ParaglideOptionalMessage<Room_Invite_Pick_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_pick_activity", () => /** @type {LocalizedString} */ (`選擇進行中的活動`), () => /** @type {LocalizedString} */ (`Choose an active activity`), () => /** @type {LocalizedString} */ (`Selecciona una actividad en curso`), () => /** @type {LocalizedString} */ (`実行中のアクティビティを選択`)));
export { room_invite_pick_activity as "room_invite_pick_activity" };

/** @typedef {{}} Room_Invite_Requires_AccountInputs */

/**
* | output |
* | --- |
* | "Sign in or create an account to accept this invitation." |
**/
const room_invite_requires_account = /** @type {__ParaglideOptionalMessage<Room_Invite_Requires_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_requires_account", () => /** @type {LocalizedString} */ (`登入或建立帳號後，就能接受這份邀請。`), () => /** @type {LocalizedString} */ (`Sign in or create an account to accept this invitation.`), () => /** @type {LocalizedString} */ (`Inicia sesión o crea una cuenta para aceptar la invitación.`), () => /** @type {LocalizedString} */ (`この招待を受け入れるにはサインインまたはアカウント作成が必要です。`)));
export { room_invite_requires_account as "room_invite_requires_account" };

/** @typedef {{}} Room_Invite_RevokeInputs */

/**
* | output |
* | --- |
* | "Revoke invitation" |
**/
const room_invite_revoke = /** @type {__ParaglideOptionalMessage<Room_Invite_RevokeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_revoke", () => /** @type {LocalizedString} */ (`撤銷邀請`), () => /** @type {LocalizedString} */ (`Revoke invitation`), () => /** @type {LocalizedString} */ (`Revocar invitación`), () => /** @type {LocalizedString} */ (`招待を取り消す`)));
export { room_invite_revoke as "room_invite_revoke" };

/** @typedef {{}} Room_Invite_Revoke_TitleInputs */

/**
* | output |
* | --- |
* | "Revoke this invitation?" |
**/
const room_invite_revoke_title = /** @type {__ParaglideOptionalMessage<Room_Invite_Revoke_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_revoke_title", () => /** @type {LocalizedString} */ (`確定要撤銷這份邀請嗎？`), () => /** @type {LocalizedString} */ (`Revoke this invitation?`), () => /** @type {LocalizedString} */ (`¿Revocar esta invitación?`), () => /** @type {LocalizedString} */ (`この招待を取り消しますか？`)));
export { room_invite_revoke_title as "room_invite_revoke_title" };

/** @typedef {{}} Room_Invite_RevokedInputs */

/**
* | output |
* | --- |
* | "Revoked" |
**/
const room_invite_revoked = /** @type {__ParaglideOptionalMessage<Room_Invite_RevokedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_revoked", () => /** @type {LocalizedString} */ (`已撤銷`), () => /** @type {LocalizedString} */ (`Revoked`), () => /** @type {LocalizedString} */ (`Revocada`), () => /** @type {LocalizedString} */ (`取り消し済み`)));
export { room_invite_revoked as "room_invite_revoked" };

/** @typedef {{}} Room_Invite_ScopeInputs */

/**
* | output |
* | --- |
* | "Invitation type" |
**/
const room_invite_scope = /** @type {__ParaglideOptionalMessage<Room_Invite_ScopeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invite_scope", () => /** @type {LocalizedString} */ (`邀請類型`), () => /** @type {LocalizedString} */ (`Invitation type`), () => /** @type {LocalizedString} */ (`Tipo de invitación`), () => /** @type {LocalizedString} */ (`招待の種類`)));
export { room_invite_scope as "room_invite_scope" };

/** @typedef {{}} Room_InvitesInputs */

/**
* | output |
* | --- |
* | "Invitation links" |
**/
const room_invites = /** @type {__ParaglideOptionalMessage<Room_InvitesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invites", () => /** @type {LocalizedString} */ (`邀請連結`), () => /** @type {LocalizedString} */ (`Invitation links`), () => /** @type {LocalizedString} */ (`Enlaces de invitación`), () => /** @type {LocalizedString} */ (`招待リンク`)));
export { room_invites as "room_invites" };

/** @typedef {{}} Room_Invites_EmptyInputs */

/**
* | output |
* | --- |
* | "No invitation links yet." |
**/
const room_invites_empty = /** @type {__ParaglideOptionalMessage<Room_Invites_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_invites_empty", () => /** @type {LocalizedString} */ (`還沒有邀請連結。`), () => /** @type {LocalizedString} */ (`No invitation links yet.`), () => /** @type {LocalizedString} */ (`Aún no hay enlaces de invitación.`), () => /** @type {LocalizedString} */ (`招待リンクはまだありません。`)));
export { room_invites_empty as "room_invites_empty" };

/** @typedef {{}} Room_LeaveInputs */

/**
* | output |
* | --- |
* | "Leave classroom" |
**/
const room_leave = /** @type {__ParaglideOptionalMessage<Room_LeaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_leave", () => /** @type {LocalizedString} */ (`退出教室`), () => /** @type {LocalizedString} */ (`Leave classroom`), () => /** @type {LocalizedString} */ (`Salir del aula`), () => /** @type {LocalizedString} */ (`教室から退出`)));
export { room_leave as "room_leave" };

/** @typedef {{}} Room_Leave_BodyInputs */

/**
* | output |
* | --- |
* | "You'll need an invite code to rejoin. Your posts stay." |
**/
const room_leave_body = /** @type {__ParaglideOptionalMessage<Room_Leave_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_leave_body", () => /** @type {LocalizedString} */ (`退出後需要邀請碼才能再次加入，你發表過的討論會保留。`), () => /** @type {LocalizedString} */ (`You'll need an invite code to rejoin. Your posts stay.`), () => /** @type {LocalizedString} */ (`Necesitarás un código de invitación para volver a unirte. Tus publicaciones se conservan.`), () => /** @type {LocalizedString} */ (`再参加には招待コードが必要です。あなたの投稿は残ります。`)));
export { room_leave_body as "room_leave_body" };

/** @typedef {{}} Room_Leave_TitleInputs */

/**
* | output |
* | --- |
* | "Leave this classroom?" |
**/
const room_leave_title = /** @type {__ParaglideOptionalMessage<Room_Leave_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_leave_title", () => /** @type {LocalizedString} */ (`確定要退出這間教室嗎？`), () => /** @type {LocalizedString} */ (`Leave this classroom?`), () => /** @type {LocalizedString} */ (`¿Salir de esta aula?`), () => /** @type {LocalizedString} */ (`この教室から退出しますか？`)));
export { room_leave_title as "room_leave_title" };

/** @typedef {{}} Room_Load_MoreInputs */

/**
* | output |
* | --- |
* | "Load more" |
**/
const room_load_more = /** @type {__ParaglideOptionalMessage<Room_Load_MoreInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_load_more", () => /** @type {LocalizedString} */ (`載入更多`), () => /** @type {LocalizedString} */ (`Load more`), () => /** @type {LocalizedString} */ (`Cargar más`), () => /** @type {LocalizedString} */ (`さらに読み込む`)));
export { room_load_more as "room_load_more" };

/** @typedef {{}} Room_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading" |
**/
const room_loading = /** @type {__ParaglideOptionalMessage<Room_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_loading", () => /** @type {LocalizedString} */ (`載入中`), () => /** @type {LocalizedString} */ (`Loading`), () => /** @type {LocalizedString} */ (`Cargando`), () => /** @type {LocalizedString} */ (`読み込み中`)));
export { room_loading as "room_loading" };

/** @typedef {{}} Room_Members_EmptyInputs */

/**
* | output |
* | --- |
* | "No students have joined yet." |
**/
const room_members_empty = /** @type {__ParaglideOptionalMessage<Room_Members_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_members_empty", () => /** @type {LocalizedString} */ (`還沒有學生加入。`), () => /** @type {LocalizedString} */ (`No students have joined yet.`), () => /** @type {LocalizedString} */ (`Aún no se ha unido ningún estudiante.`), () => /** @type {LocalizedString} */ (`参加した学生はまだいません。`)));
export { room_members_empty as "room_members_empty" };

/** @typedef {{ date: NonNullable<unknown> }} Room_Members_JoinedInputs */

/**
* | output |
* | --- |
* | "Joined {date}" |
**/
const room_members_joined = /** @type {__ParaglideMessage<Room_Members_JoinedInputs>} */ (/* @__PURE__ */ __paraglideMessage("room_members_joined", i => /** @type {LocalizedString} */ (`${i?.date} 加入`), i => /** @type {LocalizedString} */ (`Joined ${i?.date}`), i => /** @type {LocalizedString} */ (`Se unió el ${i?.date}`), i => /** @type {LocalizedString} */ (`${i?.date} に参加`)));
export { room_members_joined as "room_members_joined" };

/** @typedef {{}} Room_Members_RemoveInputs */

/**
* | output |
* | --- |
* | "Remove" |
**/
const room_members_remove = /** @type {__ParaglideOptionalMessage<Room_Members_RemoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_members_remove", () => /** @type {LocalizedString} */ (`移除`), () => /** @type {LocalizedString} */ (`Remove`), () => /** @type {LocalizedString} */ (`Quitar`), () => /** @type {LocalizedString} */ (`削除`)));
export { room_members_remove as "room_members_remove" };

/** @typedef {{}} Room_Members_Remove_BodyInputs */

/**
* | output |
* | --- |
* | "They will lose access to this classroom. Their posts stay." |
**/
const room_members_remove_body = /** @type {__ParaglideOptionalMessage<Room_Members_Remove_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("room_members_remove_body", () => /** @type {LocalizedString} */ (`對方將無法再看到這間教室，已發表的討論會保留。`), () => /** @type {LocalizedString} */ (`They will lose access to this classroom. Their posts stay.`), () => /** @type {LocalizedString} */ (`Perderá el acceso a esta aula. Sus publicaciones se conservan.`), () => /** @type {LocalizedString} */ (`この教室にアクセスできなくなります。投稿は残ります。`)));
export { room_members_remove_body as "room_members_remove_body" };

/** @typedef {{ name: NonNullable<unknown> }} Room_Members_Remove_TitleInputs */

/**
* | output |
* | --- |
* | "Remove {name} from this classroom?" |
**/
const room_members_remove_title = /** @type {__ParaglideMessage<Room_Members_Remove_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("room_members_remove_title", i => /** @type {LocalizedString} */ (`要將「${i?.name}」移出教室嗎？`), i => /** @type {LocalizedString} */ (`Remove ${i?.name} from this classroom?`), i => /** @type {LocalizedString} */ (`¿Quitar a ${i?.name} del aula?`), i => /** @type {LocalizedString} */ (`${i?.name} をこの教室から削除しますか？`)));
export { room_members_remove_title as "room_members_remove_title" };