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

/** @typedef {{}} Common_SendInputs */

/**
* | output |
* | --- |
* | "Send" |
**/
const common_send = /** @type {__ParaglideOptionalMessage<Common_SendInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_send", () => /** @type {LocalizedString} */ (`送出`), () => /** @type {LocalizedString} */ (`Send`), () => /** @type {LocalizedString} */ (`Enviar`), () => /** @type {LocalizedString} */ (`送信`)));
export { common_send as "common_send" };

/** @typedef {{}} Companion_ErrorInputs */

/**
* | output |
* | --- |
* | "Model failed to load" |
**/
const companion_error = /** @type {__ParaglideOptionalMessage<Companion_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_error", () => /** @type {LocalizedString} */ (`模型載入失敗`), () => /** @type {LocalizedString} */ (`Model failed to load`), () => /** @type {LocalizedString} */ (`Error al cargar el modelo`), () => /** @type {LocalizedString} */ (`モデルの読み込みに失敗しました`)));
export { companion_error as "companion_error" };

/** @typedef {{}} Companion_HideInputs */

/**
* | output |
* | --- |
* | "Minimise Socrates" |
**/
const companion_hide = /** @type {__ParaglideOptionalMessage<Companion_HideInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_hide", () => /** @type {LocalizedString} */ (`收合蘇格拉底`), () => /** @type {LocalizedString} */ (`Minimise Socrates`), () => /** @type {LocalizedString} */ (`Minimizar a Sócrates`), () => /** @type {LocalizedString} */ (`ソクラテスを最小化`)));
export { companion_hide as "companion_hide" };

/** @typedef {{}} Companion_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading…" |
**/
const companion_loading = /** @type {__ParaglideOptionalMessage<Companion_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_loading", () => /** @type {LocalizedString} */ (`載入中…`), () => /** @type {LocalizedString} */ (`Loading…`), () => /** @type {LocalizedString} */ (`Cargando…`), () => /** @type {LocalizedString} */ (`読み込み中…`)));
export { companion_loading as "companion_loading" };

/** @typedef {{}} Companion_MoveInputs */

/**
* | output |
* | --- |
* | "Socrates: drag up or down to move (the up and down arrow keys also work)" |
**/
const companion_move = /** @type {__ParaglideOptionalMessage<Companion_MoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_move", () => /** @type {LocalizedString} */ (`蘇格拉底：上下拖曳調整位置（也可以用上下方向鍵）`), () => /** @type {LocalizedString} */ (`Socrates: drag up or down to move (the up and down arrow keys also work)`), () => /** @type {LocalizedString} */ (`Sócrates: arrastra hacia arriba o abajo para mover (también con las flechas)`), () => /** @type {LocalizedString} */ (`ソクラテス：上下にドラッグして移動（上下矢印キーでも操作できます）`)));
export { companion_move as "companion_move" };

/** @typedef {{}} Companion_PreparingInputs */

/**
* | output |
* | --- |
* | "Preparing voice…" |
**/
const companion_preparing = /** @type {__ParaglideOptionalMessage<Companion_PreparingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_preparing", () => /** @type {LocalizedString} */ (`準備語音…`), () => /** @type {LocalizedString} */ (`Preparing voice…`), () => /** @type {LocalizedString} */ (`Preparando la voz…`), () => /** @type {LocalizedString} */ (`音声を準備中…`)));
export { companion_preparing as "companion_preparing" };

/** @typedef {{}} Companion_RotateInputs */

/**
* | output |
* | --- |
* | "Drag sideways to turn" |
**/
const companion_rotate = /** @type {__ParaglideOptionalMessage<Companion_RotateInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_rotate", () => /** @type {LocalizedString} */ (`左右拖曳可以轉動`), () => /** @type {LocalizedString} */ (`Drag sideways to turn`), () => /** @type {LocalizedString} */ (`Arrastra hacia los lados para girar`), () => /** @type {LocalizedString} */ (`左右にドラッグして回転`)));
export { companion_rotate as "companion_rotate" };

/** @typedef {{}} Companion_ShowInputs */

/**
* | output |
* | --- |
* | "Show Socrates" |
**/
const companion_show = /** @type {__ParaglideOptionalMessage<Companion_ShowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_show", () => /** @type {LocalizedString} */ (`顯示蘇格拉底`), () => /** @type {LocalizedString} */ (`Show Socrates`), () => /** @type {LocalizedString} */ (`Mostrar a Sócrates`), () => /** @type {LocalizedString} */ (`ソクラテスを表示`)));
export { companion_show as "companion_show" };

/** @typedef {{}} Companion_SpeakingInputs */

/**
* | output |
* | --- |
* | "Reading aloud" |
**/
const companion_speaking = /** @type {__ParaglideOptionalMessage<Companion_SpeakingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_speaking", () => /** @type {LocalizedString} */ (`正在朗讀`), () => /** @type {LocalizedString} */ (`Reading aloud`), () => /** @type {LocalizedString} */ (`Leyendo en voz alta`), () => /** @type {LocalizedString} */ (`読み上げ中`)));
export { companion_speaking as "companion_speaking" };

/** @typedef {{}} Companion_Stop_SpeakingInputs */

/**
* | output |
* | --- |
* | "Stop reading" |
**/
const companion_stop_speaking = /** @type {__ParaglideOptionalMessage<Companion_Stop_SpeakingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_stop_speaking", () => /** @type {LocalizedString} */ (`停止朗讀`), () => /** @type {LocalizedString} */ (`Stop reading`), () => /** @type {LocalizedString} */ (`Detener lectura`), () => /** @type {LocalizedString} */ (`読み上げを停止`)));
export { companion_stop_speaking as "companion_stop_speaking" };

/** @typedef {{ email: NonNullable<unknown> }} Datadeletion_Contact_BodyInputs */

/**
* | output |
* | --- |
* | "If you cannot sign in or have questions about deletion, ask the teacher who invited you to relay your request, or email {email} directly; we will verify your..." |
**/
const datadeletion_contact_body = /** @type {__ParaglideMessage<Datadeletion_Contact_BodyInputs>} */ (/* @__PURE__ */ __paraglideMessage("datadeletion_contact_body", i => /** @type {LocalizedString} */ (`若無法登入或對刪除流程有疑問，請聯絡邀請你加入的教師協助轉達，或直接來信 ${i?.email}；我們會於核對身分後在合理期間內處理。`), i => /** @type {LocalizedString} */ (`If you cannot sign in or have questions about deletion, ask the teacher who invited you to relay your request, or email ${i?.email} directly; we will verify your identity and handle it within a reasonable period.`), i => /** @type {LocalizedString} */ (`Si no puedes iniciar sesión o tienes dudas sobre la eliminación, pide al docente que te invitó que transmita tu solicitud o escribe directamente a ${i?.email}; verificaremos tu identidad y lo gestionaremos en un plazo razonable.`), i => /** @type {LocalizedString} */ (`ログインできない場合や削除手順について質問がある場合は、招待した教師に取り次ぎを依頼するか、直接 ${i?.email} までご連絡ください。本人確認のうえ、合理的な期間内に処理します。`)));
export { datadeletion_contact_body as "datadeletion_contact_body" };

/** @typedef {{}} Datadeletion_Contact_TitleInputs */

/**
* | output |
* | --- |
* | "If you cannot sign in" |
**/
const datadeletion_contact_title = /** @type {__ParaglideOptionalMessage<Datadeletion_Contact_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_contact_title", () => /** @type {LocalizedString} */ (`無法登入時`), () => /** @type {LocalizedString} */ (`If you cannot sign in`), () => /** @type {LocalizedString} */ (`Si no puedes iniciar sesión`), () => /** @type {LocalizedString} */ (`ログインできない場合`)));
export { datadeletion_contact_title as "datadeletion_contact_title" };

/** @typedef {{}} Datadeletion_How_StepsInputs */

/**
* | output |
* | --- |
* | "Sign in and open the Account section in Settings. Use the Delete account card at the bottom: confirm your identity again (password or any linked SSO), then c..." |
**/
const datadeletion_how_steps = /** @type {__ParaglideOptionalMessage<Datadeletion_How_StepsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_how_steps", () => /** @type {LocalizedString} */ (`登入後開啟「設定」頁的「帳號」區塊，使用最下方的「刪除帳號」卡片：先完成身分再驗證（密碼或任一已綁 SSO），於確認對話框按下「永久刪除」即立即生效，並登出所有裝置。`), () => /** @type {LocalizedString} */ (`Sign in and open the Account section in Settings. Use the Delete account card at the bottom: confirm your identity again (password or any linked SSO), then confirm the dialog — the deletion takes effect immediately and signs out every device.`), () => /** @type {LocalizedString} */ (`Inicia sesión y abre la sección Cuenta en Ajustes. Usa la tarjeta Eliminar cuenta al final: verifica tu identidad de nuevo (contraseña o cualquier SSO vinculado) y confirma el diálogo; la eliminación surte efecto de inmediato y cierra la sesión en todos los dispositivos.`), () => /** @type {LocalizedString} */ (`ログイン後、「設定」ページの「アカウント」セクションを開き、一番下の「アカウント削除」カードを使用します。本人再認証（パスワードまたは連携済みの SSO のいずれか）を完了し、確認ダイアログで「完全に削除」を押すと即座に有効になり、すべての端末からログアウトされます。`)));
export { datadeletion_how_steps as "datadeletion_how_steps" };

/** @typedef {{}} Datadeletion_How_TitleInputs */

/**
* | output |
* | --- |
* | "How to delete" |
**/
const datadeletion_how_title = /** @type {__ParaglideOptionalMessage<Datadeletion_How_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_how_title", () => /** @type {LocalizedString} */ (`如何刪除`), () => /** @type {LocalizedString} */ (`How to delete`), () => /** @type {LocalizedString} */ (`Cómo eliminar`), () => /** @type {LocalizedString} */ (`削除方法`)));
export { datadeletion_how_title as "datadeletion_how_title" };

/** @typedef {{}} Datadeletion_IntroInputs */

/**
* | output |
* | --- |
* | "This page explains how to delete your account and data on this platform, as the Data Deletion Instructions URL required for Facebook Login." |
**/
const datadeletion_intro = /** @type {__ParaglideOptionalMessage<Datadeletion_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_intro", () => /** @type {LocalizedString} */ (`本頁說明如何刪除你在本平台的帳號與資料，作為 Facebook 登入要求的 Data Deletion Instructions URL。`), () => /** @type {LocalizedString} */ (`This page explains how to delete your account and data on this platform, as the Data Deletion Instructions URL required for Facebook Login.`), () => /** @type {LocalizedString} */ (`Esta página explica cómo eliminar tu cuenta y tus datos en esta plataforma, como la URL de Data Deletion Instructions requerida para el inicio de sesión con Facebook.`), () => /** @type {LocalizedString} */ (`このページでは、本プラットフォーム上のアカウントとデータを削除する方法を説明します。Facebook ログインで求められる Data Deletion Instructions URL として提供しています。`)));
export { datadeletion_intro as "datadeletion_intro" };

/** @typedef {{}} Datadeletion_Removed_BodyInputs */

/**
* | output |
* | --- |
* | "The account itself, all sign-in methods (including the Facebook link), all conversation records (including Durable Object transcripts), solo threads, BYOK AP..." |
**/
const datadeletion_removed_body = /** @type {__ParaglideOptionalMessage<Datadeletion_Removed_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_removed_body", () => /** @type {LocalizedString} */ (`帳號本身、全部登入方式（含 Facebook 連結）、所有對話紀錄（含 Durable Object transcript）、單人提問紀錄、自備 API keys、頭像，以及你開設的班級與其活動與成員關係。`), () => /** @type {LocalizedString} */ (`The account itself, all sign-in methods (including the Facebook link), all conversation records (including Durable Object transcripts), solo threads, BYOK API keys, the avatar, and any classroom you own together with its activities and memberships.`), () => /** @type {LocalizedString} */ (`La cuenta en sí, todos los métodos de acceso (incluido el vínculo de Facebook), todos los registros de conversación (incluidos los transcripts de Durable Object), los hilos individuales, las claves API propias, el avatar y cualquier aula que administras junto con sus actividades y membresías.`), () => /** @type {LocalizedString} */ (`アカウント本体、すべてのログイン方法（Facebook の連携を含む）、すべての会話記録（Durable Object transcript を含む）、ソロ質問の記録、独自の API キー、アバター、および所有するクラスとそのアクティビティおよびメンバー関係。`)));
export { datadeletion_removed_body as "datadeletion_removed_body" };

/** @typedef {{}} Datadeletion_Removed_TitleInputs */

/**
* | output |
* | --- |
* | "What is deleted" |
**/
const datadeletion_removed_title = /** @type {__ParaglideOptionalMessage<Datadeletion_Removed_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_removed_title", () => /** @type {LocalizedString} */ (`會刪除的資料`), () => /** @type {LocalizedString} */ (`What is deleted`), () => /** @type {LocalizedString} */ (`Qué se elimina`), () => /** @type {LocalizedString} */ (`削除されるデータ`)));
export { datadeletion_removed_title as "datadeletion_removed_title" };

/** @typedef {{}} Datadeletion_Retained_BodyInputs */

/**
* | output |
* | --- |
* | "Pseudonymized reports of finished activities are classroom data and remain under a pseudonym no longer linked to any identity; activity participation records..." |
**/
const datadeletion_retained_body = /** @type {__ParaglideOptionalMessage<Datadeletion_Retained_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_retained_body", () => /** @type {LocalizedString} */ (`已完成活動的匿名化報告屬教室資料，會以代號（pseudonym）保留，刪除後不再與任何身分連結；你參與過的活動參與紀錄與你在班級布告欄留下的公告、發文會與帳號脫鉤（user_id／author_id 清空）。`), () => /** @type {LocalizedString} */ (`Pseudonymized reports of finished activities are classroom data and remain under a pseudonym no longer linked to any identity; activity participation records and the announcements and posts you left on a classroom's board are detached from the account (user_id/author_id cleared).`), () => /** @type {LocalizedString} */ (`Los informes seudonimizados de actividades finalizadas son datos del aula y se conservan bajo un seudónimo que ya no está vinculado a ninguna identidad; los registros de participación y los anuncios y publicaciones que dejaste en el tablero de un aula se desvinculan de la cuenta (user_id/author_id vaciados).`), () => /** @type {LocalizedString} */ (`完了したアクティビティの匿名化レポートは教室データとして符号（pseudonym）で保持され、削除後はどの身元とも結び付かなくなります。参加したアクティビティの参加記録や、クラスの掲示板に残したお知らせ・投稿はアカウントから切り離されます（user_id／author_id は空になります）。`)));
export { datadeletion_retained_body as "datadeletion_retained_body" };

/** @typedef {{}} Datadeletion_Retained_TitleInputs */

/**
* | output |
* | --- |
* | "What is retained" |
**/
const datadeletion_retained_title = /** @type {__ParaglideOptionalMessage<Datadeletion_Retained_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_retained_title", () => /** @type {LocalizedString} */ (`會保留的資料`), () => /** @type {LocalizedString} */ (`What is retained`), () => /** @type {LocalizedString} */ (`Qué se conserva`), () => /** @type {LocalizedString} */ (`保持されるデータ`)));
export { datadeletion_retained_title as "datadeletion_retained_title" };

/** @typedef {{}} Datadeletion_TitleInputs */

/**
* | output |
* | --- |
* | "Data deletion instructions" |
**/
const datadeletion_title = /** @type {__ParaglideOptionalMessage<Datadeletion_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_title", () => /** @type {LocalizedString} */ (`資料刪除說明`), () => /** @type {LocalizedString} */ (`Data deletion instructions`), () => /** @type {LocalizedString} */ (`Instrucciones para eliminar datos`), () => /** @type {LocalizedString} */ (`データ削除の説明`)));
export { datadeletion_title as "datadeletion_title" };

/** @typedef {{}} Delete_Confirm_BodyInputs */

/**
* | output |
* | --- |
* | "All conversations, solo threads, BYOK keys, and classrooms you own will be deleted and cannot be recovered. Identity re-verification is required first (box a..." |
**/
const delete_confirm_body = /** @type {__ParaglideOptionalMessage<Delete_Confirm_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_confirm_body", () => /** @type {LocalizedString} */ (`所有對話、單人提問紀錄、自備金鑰與你開設的班級都會刪除，無法復原。系統會先要求身分再驗證（上方或下方表單），確認後立即生效。`), () => /** @type {LocalizedString} */ (`All conversations, solo threads, BYOK keys, and classrooms you own will be deleted and cannot be recovered. Identity re-verification is required first (box above), then the deletion takes effect immediately.`), () => /** @type {LocalizedString} */ (`Se eliminarán todas las conversaciones, los hilos individuales, las claves propias y las aulas que administras, sin posibilidad de recuperación. Primero se requiere una nueva verificación de identidad (recuadro superior); la eliminación surte efecto de inmediato.`), () => /** @type {LocalizedString} */ (`すべての会話、ソロ質問の記録、独自のキー、所有するクラスが削除され、復旧できません。先に本人再認証が必要です（上のフォームまたは下のフォーム）。確認後すぐに有効になります。`)));
export { delete_confirm_body as "delete_confirm_body" };

/** @typedef {{}} Delete_Confirm_SubmitInputs */

/**
* | output |
* | --- |
* | "Delete permanently" |
**/
const delete_confirm_submit = /** @type {__ParaglideOptionalMessage<Delete_Confirm_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_confirm_submit", () => /** @type {LocalizedString} */ (`永久刪除`), () => /** @type {LocalizedString} */ (`Delete permanently`), () => /** @type {LocalizedString} */ (`Eliminar permanentemente`), () => /** @type {LocalizedString} */ (`完全に削除`)));
export { delete_confirm_submit as "delete_confirm_submit" };

/** @typedef {{}} Delete_Confirm_TitleInputs */

/**
* | output |
* | --- |
* | "Permanently delete this account?" |
**/
const delete_confirm_title = /** @type {__ParaglideOptionalMessage<Delete_Confirm_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_confirm_title", () => /** @type {LocalizedString} */ (`永久刪除這個帳號？`), () => /** @type {LocalizedString} */ (`Permanently delete this account?`), () => /** @type {LocalizedString} */ (`¿Eliminar esta cuenta permanentemente?`), () => /** @type {LocalizedString} */ (`このアカウントを完全に削除しますか？`)));
export { delete_confirm_title as "delete_confirm_title" };

/** @typedef {{}} Delete_DescInputs */

/**
* | output |
* | --- |
* | "Deleting signs you out everywhere immediately and cannot be undone: the account, all conversation records, solo threads, BYOK keys, and the avatar are remove..." |
**/
const delete_desc = /** @type {__ParaglideOptionalMessage<Delete_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_desc", () => /** @type {LocalizedString} */ (`刪除後會立即登出所有裝置，且無法復原：帳號、所有對話紀錄、單人提問、自備金鑰與頭像都會刪除，你開設的班級也會一併刪除；已完成的匿名化報告屬教室資料，會以代號保留。詳細說明見`), () => /** @type {LocalizedString} */ (`Deleting signs you out everywhere immediately and cannot be undone: the account, all conversation records, solo threads, BYOK keys, and the avatar are removed, and classrooms you own are deleted with it. Pseudonymized reports of finished activities are classroom data and remain. Details on the`), () => /** @type {LocalizedString} */ (`Al eliminar, se cierra la sesión en todos los dispositivos de inmediato y no se puede deshacer: se eliminan la cuenta, todos los registros de conversación, los hilos individuales, las claves propias y el avatar, y las aulas que administras se eliminan con ella. Los informes seudonimizados de actividades finalizadas son datos del aula y se conservan. Detalles en la`), () => /** @type {LocalizedString} */ (`削除すると、すべての端末から即座にログアウトされ、元に戻せません。アカウント、すべての会話記録、ソロ質問、独自のキー、アバターが削除され、所有するクラスも一緒に削除されます。完了したアクティビティの匿名化レポートは教室データとして符号で保持されます。詳しくは`)));
export { delete_desc as "delete_desc" };

/** @typedef {{}} Delete_Err_Activity_RunningInputs */

/**
* | output |
* | --- |
* | "A classroom you own still has a running activity. Finish it before deleting your account." |
**/
const delete_err_activity_running = /** @type {__ParaglideOptionalMessage<Delete_Err_Activity_RunningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_err_activity_running", () => /** @type {LocalizedString} */ (`你開設的班級還有進行中的活動，請先結束活動再刪除帳號。`), () => /** @type {LocalizedString} */ (`A classroom you own still has a running activity. Finish it before deleting your account.`), () => /** @type {LocalizedString} */ (`Un aula que administras todavía tiene una actividad en curso. Finalízala antes de eliminar tu cuenta.`), () => /** @type {LocalizedString} */ (`所有しているクラスにまだ進行中のアクティビティがあります。アカウントを削除する前にアクティビティを終了してください。`)));
export { delete_err_activity_running as "delete_err_activity_running" };

/** @typedef {{}} Delete_Err_GenericInputs */

/**
* | output |
* | --- |
* | "Could not delete the account. Please try again." |
**/
const delete_err_generic = /** @type {__ParaglideOptionalMessage<Delete_Err_GenericInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_err_generic", () => /** @type {LocalizedString} */ (`無法刪除帳號，請再試一次。`), () => /** @type {LocalizedString} */ (`Could not delete the account. Please try again.`), () => /** @type {LocalizedString} */ (`No se pudo eliminar la cuenta. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`アカウントを削除できませんでした。もう一度お試しください。`)));
export { delete_err_generic as "delete_err_generic" };

/** @typedef {{}} Delete_Err_ReauthInputs */

/**
* | output |
* | --- |
* | "Confirm your identity again before deleting the account." |
**/
const delete_err_reauth = /** @type {__ParaglideOptionalMessage<Delete_Err_ReauthInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_err_reauth", () => /** @type {LocalizedString} */ (`請先完成身分再驗證，再刪除帳號。`), () => /** @type {LocalizedString} */ (`Confirm your identity again before deleting the account.`), () => /** @type {LocalizedString} */ (`Confirma tu identidad de nuevo antes de eliminar la cuenta.`), () => /** @type {LocalizedString} */ (`アカウントを削除する前に本人再認証を完了してください。`)));
export { delete_err_reauth as "delete_err_reauth" };

/** @typedef {{}} Delete_LinkInputs */

/**
* | output |
* | --- |
* | "data deletion instructions page" |
**/
const delete_link = /** @type {__ParaglideOptionalMessage<Delete_LinkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_link", () => /** @type {LocalizedString} */ (`資料刪除說明頁`), () => /** @type {LocalizedString} */ (`data deletion instructions page`), () => /** @type {LocalizedString} */ (`página de instrucciones de eliminación de datos`), () => /** @type {LocalizedString} */ (`データ削除の説明ページ`)));
export { delete_link as "delete_link" };

/** @typedef {{}} Delete_SubmitInputs */

/**
* | output |
* | --- |
* | "Delete account" |
**/
const delete_submit = /** @type {__ParaglideOptionalMessage<Delete_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_submit", () => /** @type {LocalizedString} */ (`刪除帳號`), () => /** @type {LocalizedString} */ (`Delete account`), () => /** @type {LocalizedString} */ (`Eliminar cuenta`), () => /** @type {LocalizedString} */ (`アカウントを削除`)));
export { delete_submit as "delete_submit" };

/** @typedef {{}} Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete account" |
**/
const delete_title = /** @type {__ParaglideOptionalMessage<Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("delete_title", () => /** @type {LocalizedString} */ (`刪除帳號`), () => /** @type {LocalizedString} */ (`Delete account`), () => /** @type {LocalizedString} */ (`Eliminar cuenta`), () => /** @type {LocalizedString} */ (`アカウント削除`)));
export { delete_title as "delete_title" };

/** @typedef {{}} Dev_Admin_HintInputs */

/**
* | output |
* | --- |
* | "The admin account opens /admin to manage accounts and system notices." |
**/
const dev_admin_hint = /** @type {__ParaglideOptionalMessage<Dev_Admin_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_admin_hint", () => /** @type {LocalizedString} */ (`管理員帳號可開啟 /admin 管理帳號與系統通知。`), () => /** @type {LocalizedString} */ (`The admin account opens /admin to manage accounts and system notices.`), () => /** @type {LocalizedString} */ (`La cuenta de administración abre /admin para gestionar cuentas y avisos del sistema.`), () => /** @type {LocalizedString} */ (`管理者アカウントは /admin を開いてアカウントとシステム通知を管理できます。`)));
export { dev_admin_hint as "dev_admin_hint" };

/** @typedef {{}} Dev_ClassroomsInputs */

/**
* | output |
* | --- |
* | "Classrooms" |
**/
const dev_classrooms = /** @type {__ParaglideOptionalMessage<Dev_ClassroomsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_classrooms", () => /** @type {LocalizedString} */ (`班級`), () => /** @type {LocalizedString} */ (`Classrooms`), () => /** @type {LocalizedString} */ (`Aulas`), () => /** @type {LocalizedString} */ (`クラスルーム`)));
export { dev_classrooms as "dev_classrooms" };

/** @typedef {{}} Dev_EyebrowInputs */

/**
* | output |
* | --- |
* | "Dev fixtures" |
**/
const dev_eyebrow = /** @type {__ParaglideOptionalMessage<Dev_EyebrowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_eyebrow", () => /** @type {LocalizedString} */ (`開發用 fixture`), () => /** @type {LocalizedString} */ (`Dev fixtures`), () => /** @type {LocalizedString} */ (`Fixtures de desarrollo`), () => /** @type {LocalizedString} */ (`開発用フィクスチャ`)));
export { dev_eyebrow as "dev_eyebrow" };

/** @typedef {{}} Dev_IntroInputs */

/**
* | output |
* | --- |
* | "Open any fixture identity with one click, no password needed. Switching replaces the current session; use a private window to act as several roles at once." |
**/
const dev_intro = /** @type {__ParaglideOptionalMessage<Dev_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_intro", () => /** @type {LocalizedString} */ (`一鍵以 fixture 身分進入，不必輸入密碼。切換會覆蓋目前 session；要同時扮演多個角色請另開無痕視窗。`), () => /** @type {LocalizedString} */ (`Open any fixture identity with one click, no password needed. Switching replaces the current session; use a private window to act as several roles at once.`), () => /** @type {LocalizedString} */ (`Abre cualquier identidad de fixture con un clic, sin contraseña. Cambiar reemplaza la sesión actual; usa una ventana privada para actuar como varios roles a la vez.`), () => /** @type {LocalizedString} */ (`ワンクリックでフィクスチャの人物として入場できます。パスワード不要。切り替えは現在のセッションを上書きします。複数ロールを同時に演じるにはシークレットウィンドウを使ってください。`)));
export { dev_intro as "dev_intro" };

/** @typedef {{}} Dev_Join_LinkInputs */

/**
* | output |
* | --- |
* | "Invite link" |
**/
const dev_join_link = /** @type {__ParaglideOptionalMessage<Dev_Join_LinkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_join_link", () => /** @type {LocalizedString} */ (`邀請連結`), () => /** @type {LocalizedString} */ (`Invite link`), () => /** @type {LocalizedString} */ (`Enlace de invitación`), () => /** @type {LocalizedString} */ (`招待リンク`)));
export { dev_join_link as "dev_join_link" };

/** @typedef {{}} Dev_No_ClassroomsInputs */

/**
* | output |
* | --- |
* | "Not a member of any classroom" |
**/
const dev_no_classrooms = /** @type {__ParaglideOptionalMessage<Dev_No_ClassroomsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_no_classrooms", () => /** @type {LocalizedString} */ (`尚未加入任何班級`), () => /** @type {LocalizedString} */ (`Not a member of any classroom`), () => /** @type {LocalizedString} */ (`No pertenece a ninguna aula`), () => /** @type {LocalizedString} */ (`どの教室にも所属していません`)));
export { dev_no_classrooms as "dev_no_classrooms" };

/** @typedef {{}} Dev_Not_SeededInputs */

/**
* | output |
* | --- |
* | "The local database has no fixtures yet. Run in another terminal:" |
**/
const dev_not_seeded = /** @type {__ParaglideOptionalMessage<Dev_Not_SeededInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_not_seeded", () => /** @type {LocalizedString} */ (`本地資料庫還沒有 fixture。在另一個終端機執行：`), () => /** @type {LocalizedString} */ (`The local database has no fixtures yet. Run in another terminal:`), () => /** @type {LocalizedString} */ (`La base de datos local aún no tiene fixtures. Ejecuta en otra terminal:`), () => /** @type {LocalizedString} */ (`ローカルデータベースにはフィクスチャがありません。別のターミナルで実行してください：`)));
export { dev_not_seeded as "dev_not_seeded" };

/** @typedef {{ password: NonNullable<unknown> }} Dev_PasswordInputs */

/**
* | output |
* | --- |
* | "Fixture password (also works in the normal login form): {password}" |
**/
const dev_password = /** @type {__ParaglideMessage<Dev_PasswordInputs>} */ (/* @__PURE__ */ __paraglideMessage("dev_password", i => /** @type {LocalizedString} */ (`fixture 密碼（一般登入表單可用）：${i?.password}`), i => /** @type {LocalizedString} */ (`Fixture password (also works in the normal login form): ${i?.password}`), i => /** @type {LocalizedString} */ (`Contraseña de las fixtures (también sirve en el formulario de acceso): ${i?.password}`), i => /** @type {LocalizedString} */ (`フィクスチャのパスワード（通常のログインフォームでも使えます）：${i?.password}`)));
export { dev_password as "dev_password" };

/** @typedef {{}} Dev_Role_AdminInputs */

/**
* | output |
* | --- |
* | "Admin" |
**/
const dev_role_admin = /** @type {__ParaglideOptionalMessage<Dev_Role_AdminInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_role_admin", () => /** @type {LocalizedString} */ (`管理員`), () => /** @type {LocalizedString} */ (`Admin`), () => /** @type {LocalizedString} */ (`Administración`), () => /** @type {LocalizedString} */ (`管理者`)));
export { dev_role_admin as "dev_role_admin" };

/** @typedef {{}} Dev_Role_StudentInputs */

/**
* | output |
* | --- |
* | "Student" |
**/
const dev_role_student = /** @type {__ParaglideOptionalMessage<Dev_Role_StudentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_role_student", () => /** @type {LocalizedString} */ (`學生`), () => /** @type {LocalizedString} */ (`Student`), () => /** @type {LocalizedString} */ (`Estudiante`), () => /** @type {LocalizedString} */ (`学生`)));
export { dev_role_student as "dev_role_student" };

/** @typedef {{}} Dev_Role_TeacherInputs */

/**
* | output |
* | --- |
* | "Teacher" |
**/
const dev_role_teacher = /** @type {__ParaglideOptionalMessage<Dev_Role_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_role_teacher", () => /** @type {LocalizedString} */ (`老師`), () => /** @type {LocalizedString} */ (`Teacher`), () => /** @type {LocalizedString} */ (`Docente`), () => /** @type {LocalizedString} */ (`教師`)));
export { dev_role_teacher as "dev_role_teacher" };

/** @typedef {{}} Dev_SwitchInputs */

/**
* | output |
* | --- |
* | "Open as this identity" |
**/
const dev_switch = /** @type {__ParaglideOptionalMessage<Dev_SwitchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_switch", () => /** @type {LocalizedString} */ (`以此身分開啟`), () => /** @type {LocalizedString} */ (`Open as this identity`), () => /** @type {LocalizedString} */ (`Abrir como esta identidad`), () => /** @type {LocalizedString} */ (`この人物で開く`)));
export { dev_switch as "dev_switch" };

/** @typedef {{}} Dev_SwitchingInputs */

/**
* | output |
* | --- |
* | "Switching…" |
**/
const dev_switching = /** @type {__ParaglideOptionalMessage<Dev_SwitchingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_switching", () => /** @type {LocalizedString} */ (`切換中…`), () => /** @type {LocalizedString} */ (`Switching…`), () => /** @type {LocalizedString} */ (`Cambiando…`), () => /** @type {LocalizedString} */ (`切り替え中…`)));
export { dev_switching as "dev_switching" };

/** @typedef {{}} Dev_TitleInputs */

/**
* | output |
* | --- |
* | "Dev console" |
**/
const dev_title = /** @type {__ParaglideOptionalMessage<Dev_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_title", () => /** @type {LocalizedString} */ (`開發操作台`), () => /** @type {LocalizedString} */ (`Dev console`), () => /** @type {LocalizedString} */ (`Consola de desarrollo`), () => /** @type {LocalizedString} */ (`開発コンソール`)));
export { dev_title as "dev_title" };

/** @typedef {{}} Dev_UnavailableInputs */

/**
* | output |
* | --- |
* | "This page is only served when ENVIRONMENT=dev." |
**/
const dev_unavailable = /** @type {__ParaglideOptionalMessage<Dev_UnavailableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dev_unavailable", () => /** @type {LocalizedString} */ (`這個頁面只在開發環境（ENVIRONMENT=dev）提供。`), () => /** @type {LocalizedString} */ (`This page is only served when ENVIRONMENT=dev.`), () => /** @type {LocalizedString} */ (`Esta página solo se sirve con ENVIRONMENT=dev.`), () => /** @type {LocalizedString} */ (`このページは ENVIRONMENT=dev のときにのみ提供されます。`)));
export { dev_unavailable as "dev_unavailable" };

/** @typedef {{}} Dlg_ConcludeInputs */

/**
* | output |
* | --- |
* | "End discussion" |
**/
const dlg_conclude = /** @type {__ParaglideOptionalMessage<Dlg_ConcludeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_conclude", () => /** @type {LocalizedString} */ (`結束討論`), () => /** @type {LocalizedString} */ (`End discussion`), () => /** @type {LocalizedString} */ (`Terminar la discusión`), () => /** @type {LocalizedString} */ (`議論を終える`)));
export { dlg_conclude as "dlg_conclude" };

/** @typedef {{}} Dlg_Conclude_HintInputs */

/**
* | output |
* | --- |
* | "The discussion has reached a natural close. You can end it now." |
**/
const dlg_conclude_hint = /** @type {__ParaglideOptionalMessage<Dlg_Conclude_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_conclude_hint", () => /** @type {LocalizedString} */ (`討論已告一段落，可以結束這次討論。`), () => /** @type {LocalizedString} */ (`The discussion has reached a natural close. You can end it now.`), () => /** @type {LocalizedString} */ (`La discusión ha llegado a un cierre. Puedes terminarla ahora.`), () => /** @type {LocalizedString} */ (`議論は自然な終わりに達しました。今終了できます。`)));
export { dlg_conclude_hint as "dlg_conclude_hint" };

/** @typedef {{}} Dlg_ConcludedInputs */

/**
* | output |
* | --- |
* | "The discussion has ended; the dialogue is closed." |
**/
const dlg_concluded = /** @type {__ParaglideOptionalMessage<Dlg_ConcludedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_concluded", () => /** @type {LocalizedString} */ (`討論已結束，對話已關閉。`), () => /** @type {LocalizedString} */ (`The discussion has ended; the dialogue is closed.`), () => /** @type {LocalizedString} */ (`La discusión ha terminado; el diálogo está cerrado.`), () => /** @type {LocalizedString} */ (`議論は終了し、対話は閉じられました。`)));
export { dlg_concluded as "dlg_concluded" };