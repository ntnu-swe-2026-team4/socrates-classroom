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

/** @typedef {{ actor: NonNullable<unknown>, time: NonNullable<unknown> }} Disposition_RevokedInputs */

/**
* | output |
* | --- |
* | "Lifted by {actor} · {time}" |
**/
const disposition_revoked = /** @type {__ParaglideMessage<Disposition_RevokedInputs>} */ (/* @__PURE__ */ __paraglideMessage("disposition_revoked", i => /** @type {LocalizedString} */ (`由 ${i?.actor} 解除 · ${i?.time}`), i => /** @type {LocalizedString} */ (`Lifted by ${i?.actor} · ${i?.time}`), i => /** @type {LocalizedString} */ (`Levantada por ${i?.actor} · ${i?.time}`), i => /** @type {LocalizedString} */ (`${i?.actor} が解除 · ${i?.time}`)));
export { disposition_revoked as "disposition_revoked" };

/** @typedef {{ classroom: NonNullable<unknown> }} Disposition_ScopeInputs */

/**
* | output |
* | --- |
* | "Classroom: {classroom}" |
**/
const disposition_scope = /** @type {__ParaglideMessage<Disposition_ScopeInputs>} */ (/* @__PURE__ */ __paraglideMessage("disposition_scope", i => /** @type {LocalizedString} */ (`班級：${i?.classroom}`), i => /** @type {LocalizedString} */ (`Classroom: ${i?.classroom}`), i => /** @type {LocalizedString} */ (`Aula: ${i?.classroom}`), i => /** @type {LocalizedString} */ (`教室：${i?.classroom}`)));
export { disposition_scope as "disposition_scope" };

/** @typedef {{}} Disposition_Status_ActiveInputs */

/**
* | output |
* | --- |
* | "Active" |
**/
const disposition_status_active = /** @type {__ParaglideOptionalMessage<Disposition_Status_ActiveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_status_active", () => /** @type {LocalizedString} */ (`生效中`), () => /** @type {LocalizedString} */ (`Active`), () => /** @type {LocalizedString} */ (`Activa`), () => /** @type {LocalizedString} */ (`有効`)));
export { disposition_status_active as "disposition_status_active" };

/** @typedef {{}} Disposition_Status_ExpiredInputs */

/**
* | output |
* | --- |
* | "Expired" |
**/
const disposition_status_expired = /** @type {__ParaglideOptionalMessage<Disposition_Status_ExpiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_status_expired", () => /** @type {LocalizedString} */ (`已到期`), () => /** @type {LocalizedString} */ (`Expired`), () => /** @type {LocalizedString} */ (`Caducada`), () => /** @type {LocalizedString} */ (`期限切れ`)));
export { disposition_status_expired as "disposition_status_expired" };

/** @typedef {{}} Disposition_Status_RevokedInputs */

/**
* | output |
* | --- |
* | "Revoked" |
**/
const disposition_status_revoked = /** @type {__ParaglideOptionalMessage<Disposition_Status_RevokedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_status_revoked", () => /** @type {LocalizedString} */ (`已解除`), () => /** @type {LocalizedString} */ (`Revoked`), () => /** @type {LocalizedString} */ (`Revocada`), () => /** @type {LocalizedString} */ (`解除済み`)));
export { disposition_status_revoked as "disposition_status_revoked" };

/** @typedef {{}} Disposition_UntilInputs */

/**
* | output |
* | --- |
* | "Mute until" |
**/
const disposition_until = /** @type {__ParaglideOptionalMessage<Disposition_UntilInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("disposition_until", () => /** @type {LocalizedString} */ (`禁言至`), () => /** @type {LocalizedString} */ (`Mute until`), () => /** @type {LocalizedString} */ (`Silenciar hasta`), () => /** @type {LocalizedString} */ (`ミュート期限`)));
export { disposition_until as "disposition_until" };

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

/** @typedef {{}} Dlg_ConnectingInputs */

/**
* | output |
* | --- |
* | "Connecting…" |
**/
const dlg_connecting = /** @type {__ParaglideOptionalMessage<Dlg_ConnectingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_connecting", () => /** @type {LocalizedString} */ (`連線中…`), () => /** @type {LocalizedString} */ (`Connecting…`), () => /** @type {LocalizedString} */ (`Conectando…`), () => /** @type {LocalizedString} */ (`接続中…`)));
export { dlg_connecting as "dlg_connecting" };

/** @typedef {{}} Dlg_Diagram_AltInputs */

/**
* | output |
* | --- |
* | "Diagram" |
**/
const dlg_diagram_alt = /** @type {__ParaglideOptionalMessage<Dlg_Diagram_AltInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_diagram_alt", () => /** @type {LocalizedString} */ (`示意圖`), () => /** @type {LocalizedString} */ (`Diagram`), () => /** @type {LocalizedString} */ (`Diagrama`), () => /** @type {LocalizedString} */ (`模式図`)));
export { dlg_diagram_alt as "dlg_diagram_alt" };

/** @typedef {{}} Dlg_Err_BannedInputs */

/**
* | output |
* | --- |
* | "You are banned from participating in this classroom." |
**/
const dlg_err_banned = /** @type {__ParaglideOptionalMessage<Dlg_Err_BannedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_err_banned", () => /** @type {LocalizedString} */ (`你已被禁止參與這個班級。`), () => /** @type {LocalizedString} */ (`You are banned from participating in this classroom.`), () => /** @type {LocalizedString} */ (`Se te ha prohibido participar en esta aula.`), () => /** @type {LocalizedString} */ (`この教室への参加は禁止されています。`)));
export { dlg_err_banned as "dlg_err_banned" };

/** @typedef {{}} Dlg_Err_FinishedInputs */

/**
* | output |
* | --- |
* | "The activity has ended; the dialogue is closed." |
**/
const dlg_err_finished = /** @type {__ParaglideOptionalMessage<Dlg_Err_FinishedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_err_finished", () => /** @type {LocalizedString} */ (`活動已結束，對話已關閉。`), () => /** @type {LocalizedString} */ (`The activity has ended; the dialogue is closed.`), () => /** @type {LocalizedString} */ (`La actividad ha terminado; el diálogo está cerrado.`), () => /** @type {LocalizedString} */ (`アクティビティが終了したため、対話は閉じられました。`)));
export { dlg_err_finished as "dlg_err_finished" };

/** @typedef {{}} Dlg_Err_MutedInputs */

/**
* | output |
* | --- |
* | "You are muted. You can read the dialogue but cannot send messages." |
**/
const dlg_err_muted = /** @type {__ParaglideOptionalMessage<Dlg_Err_MutedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_err_muted", () => /** @type {LocalizedString} */ (`你已被禁言，仍可閱讀對話但無法送出訊息。`), () => /** @type {LocalizedString} */ (`You are muted. You can read the dialogue but cannot send messages.`), () => /** @type {LocalizedString} */ (`Estás silenciado. Puedes leer el diálogo, pero no enviar mensajes.`), () => /** @type {LocalizedString} */ (`ミュート中です。対話は読めますが、メッセージは送信できません。`)));
export { dlg_err_muted as "dlg_err_muted" };

/** @typedef {{}} Dlg_Err_ReloadInputs */

/**
* | output |
* | --- |
* | "This session has expired. Reload the page to continue." |
**/
const dlg_err_reload = /** @type {__ParaglideOptionalMessage<Dlg_Err_ReloadInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_err_reload", () => /** @type {LocalizedString} */ (`連線階段已過期，請重新載入頁面。`), () => /** @type {LocalizedString} */ (`This session has expired. Reload the page to continue.`), () => /** @type {LocalizedString} */ (`Esta sesión ha expirado. Recarga la página para continuar.`), () => /** @type {LocalizedString} */ (`セッションの有効期限が切れました。ページを再読み込みして続行してください。`)));
export { dlg_err_reload as "dlg_err_reload" };

/** @typedef {{}} Dlg_ErrorInputs */

/**
* | output |
* | --- |
* | "The response was interrupted. Please try again." |
**/
const dlg_error = /** @type {__ParaglideOptionalMessage<Dlg_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_error", () => /** @type {LocalizedString} */ (`回應中斷了，請再試一次。`), () => /** @type {LocalizedString} */ (`The response was interrupted. Please try again.`), () => /** @type {LocalizedString} */ (`La respuesta se interrumpió. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`応答が途切れました。もう一度お試しください。`)));
export { dlg_error as "dlg_error" };

/** @typedef {{}} Dlg_Hold_To_TalkInputs */

/**
* | output |
* | --- |
* | "Hold to talk" |
**/
const dlg_hold_to_talk = /** @type {__ParaglideOptionalMessage<Dlg_Hold_To_TalkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_hold_to_talk", () => /** @type {LocalizedString} */ (`按住說話`), () => /** @type {LocalizedString} */ (`Hold to talk`), () => /** @type {LocalizedString} */ (`Mantén para hablar`), () => /** @type {LocalizedString} */ (`押して話す`)));
export { dlg_hold_to_talk as "dlg_hold_to_talk" };

/** @typedef {{}} Dlg_Input_PlaceholderInputs */

/**
* | output |
* | --- |
* | "or type…" |
**/
const dlg_input_placeholder = /** @type {__ParaglideOptionalMessage<Dlg_Input_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_input_placeholder", () => /** @type {LocalizedString} */ (`或輸入文字…`), () => /** @type {LocalizedString} */ (`or type…`), () => /** @type {LocalizedString} */ (`o escribe…`), () => /** @type {LocalizedString} */ (`または入力…`)));
export { dlg_input_placeholder as "dlg_input_placeholder" };

/** @typedef {{}} Dlg_Intro_GuidanceInputs */

/**
* | output |
* | --- |
* | "Read the question below, then say your first judgment and the reason behind it. There are no standard answers here and nothing is graded — Socrates will keep..." |
**/
const dlg_intro_guidance = /** @type {__ParaglideOptionalMessage<Dlg_Intro_GuidanceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_intro_guidance", () => /** @type {LocalizedString} */ (`先讀完下面的討論命題，然後直接說出你的第一個判斷和理由。這裡沒有標準答案，也不會打分數——蘇格拉底會用追問陪你把想法想得更清楚。`), () => /** @type {LocalizedString} */ (`Read the question below, then say your first judgment and the reason behind it. There are no standard answers here and nothing is graded — Socrates will keep asking questions to help you think it through.`), () => /** @type {LocalizedString} */ (`Lee la pregunta de abajo y luego di tu primer juicio y el motivo que lo respalda. Aquí no hay respuestas correctas ni calificaciones: Sócrates seguirá preguntando para ayudarte a pensarlo mejor.`), () => /** @type {LocalizedString} */ (`下の討論命題を読んでから、最初の判断と理由を直接述べてください。ここに正解はなく、採点もありません——ソクラテスが問いを重ねて、考えをより明確にする手助けをします。`)));
export { dlg_intro_guidance as "dlg_intro_guidance" };

/** @typedef {{}} Dlg_Intro_Statement_LabelInputs */

/**
* | output |
* | --- |
* | "The question" |
**/
const dlg_intro_statement_label = /** @type {__ParaglideOptionalMessage<Dlg_Intro_Statement_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_intro_statement_label", () => /** @type {LocalizedString} */ (`討論命題`), () => /** @type {LocalizedString} */ (`The question`), () => /** @type {LocalizedString} */ (`La pregunta`), () => /** @type {LocalizedString} */ (`討論命題`)));
export { dlg_intro_statement_label as "dlg_intro_statement_label" };

/** @typedef {{}} Dlg_ListeningInputs */

/**
* | output |
* | --- |
* | "Listening…" |
**/
const dlg_listening = /** @type {__ParaglideOptionalMessage<Dlg_ListeningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_listening", () => /** @type {LocalizedString} */ (`聆聽中…`), () => /** @type {LocalizedString} */ (`Listening…`), () => /** @type {LocalizedString} */ (`Escuchando…`), () => /** @type {LocalizedString} */ (`聴き取り中…`)));
export { dlg_listening as "dlg_listening" };

/** @typedef {{}} Dlg_Load_EarlierInputs */

/**
* | output |
* | --- |
* | "Load earlier messages" |
**/
const dlg_load_earlier = /** @type {__ParaglideOptionalMessage<Dlg_Load_EarlierInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_load_earlier", () => /** @type {LocalizedString} */ (`載入較早的對話`), () => /** @type {LocalizedString} */ (`Load earlier messages`), () => /** @type {LocalizedString} */ (`Cargar mensajes anteriores`), () => /** @type {LocalizedString} */ (`前のメッセージを読み込む`)));
export { dlg_load_earlier as "dlg_load_earlier" };

/** @typedef {{}} Dlg_Load_MissingInputs */

/**
* | output |
* | --- |
* | "Load missing messages" |
**/
const dlg_load_missing = /** @type {__ParaglideOptionalMessage<Dlg_Load_MissingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_load_missing", () => /** @type {LocalizedString} */ (`載入缺漏的訊息`), () => /** @type {LocalizedString} */ (`Load missing messages`), () => /** @type {LocalizedString} */ (`Cargar mensajes faltantes`), () => /** @type {LocalizedString} */ (`欠けているメッセージを読み込む`)));
export { dlg_load_missing as "dlg_load_missing" };

/** @typedef {{}} Dlg_Not_ParticipatedInputs */

/**
* | output |
* | --- |
* | "You didn't take part in this activity, so there is no dialogue to review." |
**/
const dlg_not_participated = /** @type {__ParaglideOptionalMessage<Dlg_Not_ParticipatedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_not_participated", () => /** @type {LocalizedString} */ (`你沒有參與這次活動，沒有對話可以回顧。`), () => /** @type {LocalizedString} */ (`You didn't take part in this activity, so there is no dialogue to review.`), () => /** @type {LocalizedString} */ (`No participaste en esta actividad, así que no hay diálogo que revisar.`), () => /** @type {LocalizedString} */ (`このアクティビティには参加していないため、振り返る対話はありません。`)));
export { dlg_not_participated as "dlg_not_participated" };

/** @typedef {{}} Dlg_OfflineInputs */

/**
* | output |
* | --- |
* | "Connection lost — the conversation resumes once it reconnects" |
**/
const dlg_offline = /** @type {__ParaglideOptionalMessage<Dlg_OfflineInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_offline", () => /** @type {LocalizedString} */ (`連線中斷，重新連接後即可繼續對話`), () => /** @type {LocalizedString} */ (`Connection lost — the conversation resumes once it reconnects`), () => /** @type {LocalizedString} */ (`Conexión perdida — la conversación continúa al reconectar`), () => /** @type {LocalizedString} */ (`接続が切れました——再接続すると対話は続きます`)));
export { dlg_offline as "dlg_offline" };

/** @typedef {{}} Dlg_ReconnectInputs */

/**
* | output |
* | --- |
* | "Reconnect" |
**/
const dlg_reconnect = /** @type {__ParaglideOptionalMessage<Dlg_ReconnectInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_reconnect", () => /** @type {LocalizedString} */ (`重新連線`), () => /** @type {LocalizedString} */ (`Reconnect`), () => /** @type {LocalizedString} */ (`Reconectar`), () => /** @type {LocalizedString} */ (`再接続`)));
export { dlg_reconnect as "dlg_reconnect" };

/** @typedef {{}} Dlg_ReplayInputs */

/**
* | output |
* | --- |
* | "Replay" |
**/
const dlg_replay = /** @type {__ParaglideOptionalMessage<Dlg_ReplayInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_replay", () => /** @type {LocalizedString} */ (`重播`), () => /** @type {LocalizedString} */ (`Replay`), () => /** @type {LocalizedString} */ (`Reproducir`), () => /** @type {LocalizedString} */ (`再生`)));
export { dlg_replay as "dlg_replay" };

/** @typedef {{}} Dlg_RetryInputs */

/**
* | output |
* | --- |
* | "Retry" |
**/
const dlg_retry = /** @type {__ParaglideOptionalMessage<Dlg_RetryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_retry", () => /** @type {LocalizedString} */ (`重試`), () => /** @type {LocalizedString} */ (`Retry`), () => /** @type {LocalizedString} */ (`Reintentar`), () => /** @type {LocalizedString} */ (`再試行`)));
export { dlg_retry as "dlg_retry" };

/** @typedef {{}} Dlg_SocratesInputs */

/**
* | output |
* | --- |
* | "Socrates" |
**/
const dlg_socrates = /** @type {__ParaglideOptionalMessage<Dlg_SocratesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_socrates", () => /** @type {LocalizedString} */ (`蘇格拉底`), () => /** @type {LocalizedString} */ (`Socrates`), () => /** @type {LocalizedString} */ (`Sócrates`), () => /** @type {LocalizedString} */ (`ソクラテス`)));
export { dlg_socrates as "dlg_socrates" };

/** @typedef {{}} Dlg_SpeakingInputs */

/**
* | output |
* | --- |
* | "Speaking…" |
**/
const dlg_speaking = /** @type {__ParaglideOptionalMessage<Dlg_SpeakingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_speaking", () => /** @type {LocalizedString} */ (`回應中…`), () => /** @type {LocalizedString} */ (`Speaking…`), () => /** @type {LocalizedString} */ (`Respondiendo…`), () => /** @type {LocalizedString} */ (`応答中…`)));
export { dlg_speaking as "dlg_speaking" };

/** @typedef {{}} Dlg_StreamingInputs */

/**
* | output |
* | --- |
* | "Writing the reply…" |
**/
const dlg_streaming = /** @type {__ParaglideOptionalMessage<Dlg_StreamingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_streaming", () => /** @type {LocalizedString} */ (`輸入回應中…`), () => /** @type {LocalizedString} */ (`Writing the reply…`), () => /** @type {LocalizedString} */ (`Escribiendo la respuesta…`), () => /** @type {LocalizedString} */ (`回答を書いています…`)));
export { dlg_streaming as "dlg_streaming" };

/** @typedef {{}} Dlg_Tap_To_InterruptInputs */

/**
* | output |
* | --- |
* | "Tap to interrupt" |
**/
const dlg_tap_to_interrupt = /** @type {__ParaglideOptionalMessage<Dlg_Tap_To_InterruptInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_tap_to_interrupt", () => /** @type {LocalizedString} */ (`輕觸可打斷`), () => /** @type {LocalizedString} */ (`Tap to interrupt`), () => /** @type {LocalizedString} */ (`Toca para interrumpir`), () => /** @type {LocalizedString} */ (`タップで遮る`)));
export { dlg_tap_to_interrupt as "dlg_tap_to_interrupt" };

/** @typedef {{}} Dlg_Text_ModeInputs */

/**
* | output |
* | --- |
* | "Type instead" |
**/
const dlg_text_mode = /** @type {__ParaglideOptionalMessage<Dlg_Text_ModeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_text_mode", () => /** @type {LocalizedString} */ (`改用文字輸入`), () => /** @type {LocalizedString} */ (`Type instead`), () => /** @type {LocalizedString} */ (`Escribir en su lugar`), () => /** @type {LocalizedString} */ (`入力に切り替える`)));
export { dlg_text_mode as "dlg_text_mode" };

/** @typedef {{}} Dlg_ThinkingInputs */

/**
* | output |
* | --- |
* | "Thinking…" |
**/
const dlg_thinking = /** @type {__ParaglideOptionalMessage<Dlg_ThinkingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_thinking", () => /** @type {LocalizedString} */ (`思考中…`), () => /** @type {LocalizedString} */ (`Thinking…`), () => /** @type {LocalizedString} */ (`Pensando…`), () => /** @type {LocalizedString} */ (`考えています…`)));
export { dlg_thinking as "dlg_thinking" };

/** @typedef {{}} Dlg_TitleInputs */

/**
* | output |
* | --- |
* | "Dialogue" |
**/
const dlg_title = /** @type {__ParaglideOptionalMessage<Dlg_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_title", () => /** @type {LocalizedString} */ (`對話`), () => /** @type {LocalizedString} */ (`Dialogue`), () => /** @type {LocalizedString} */ (`Diálogo`), () => /** @type {LocalizedString} */ (`対話`)));
export { dlg_title as "dlg_title" };

/** @typedef {{}} Dlg_Topic_EyebrowInputs */

/**
* | output |
* | --- |
* | "Classroom dialogue" |
**/
const dlg_topic_eyebrow = /** @type {__ParaglideOptionalMessage<Dlg_Topic_EyebrowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_topic_eyebrow", () => /** @type {LocalizedString} */ (`課堂對話`), () => /** @type {LocalizedString} */ (`Classroom dialogue`), () => /** @type {LocalizedString} */ (`Diálogo de clase`), () => /** @type {LocalizedString} */ (`教室の対話`)));
export { dlg_topic_eyebrow as "dlg_topic_eyebrow" };

/** @typedef {{}} Dlg_TranscribingInputs */

/**
* | output |
* | --- |
* | "Transcribing…" |
**/
const dlg_transcribing = /** @type {__ParaglideOptionalMessage<Dlg_TranscribingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_transcribing", () => /** @type {LocalizedString} */ (`轉成文字中…`), () => /** @type {LocalizedString} */ (`Transcribing…`), () => /** @type {LocalizedString} */ (`Transcribiendo…`), () => /** @type {LocalizedString} */ (`文字起こし中…`)));
export { dlg_transcribing as "dlg_transcribing" };

/** @typedef {{}} Dlg_Tts_FailedInputs */

/**
* | output |
* | --- |
* | "Audio playback failed." |
**/
const dlg_tts_failed = /** @type {__ParaglideOptionalMessage<Dlg_Tts_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_tts_failed", () => /** @type {LocalizedString} */ (`語音播放失敗。`), () => /** @type {LocalizedString} */ (`Audio playback failed.`), () => /** @type {LocalizedString} */ (`Error al reproducir el audio.`), () => /** @type {LocalizedString} */ (`音声の再生に失敗しました。`)));
export { dlg_tts_failed as "dlg_tts_failed" };

/** @typedef {{}} Dlg_Tts_SkippedInputs */

/**
* | output |
* | --- |
* | "Something else is being read aloud, so this reply wasn’t spoken." |
**/
const dlg_tts_skipped = /** @type {__ParaglideOptionalMessage<Dlg_Tts_SkippedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_tts_skipped", () => /** @type {LocalizedString} */ (`正在朗讀其他內容，這則回覆先不唸。`), () => /** @type {LocalizedString} */ (`Something else is being read aloud, so this reply wasn’t spoken.`), () => /** @type {LocalizedString} */ (`Se está leyendo otra cosa, así que esta respuesta no se leyó.`), () => /** @type {LocalizedString} */ (`別の内容を読み上げ中のため、この返答は読み上げませんでした。`)));
export { dlg_tts_skipped as "dlg_tts_skipped" };

/** @typedef {{}} Dlg_Voice_ModeInputs */

/**
* | output |
* | --- |
* | "Voice mode" |
**/
const dlg_voice_mode = /** @type {__ParaglideOptionalMessage<Dlg_Voice_ModeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_voice_mode", () => /** @type {LocalizedString} */ (`語音模式`), () => /** @type {LocalizedString} */ (`Voice mode`), () => /** @type {LocalizedString} */ (`Modo de voz`), () => /** @type {LocalizedString} */ (`音声モード`)));
export { dlg_voice_mode as "dlg_voice_mode" };

/** @typedef {{}} Eyebrow_TeacherInputs */

/**
* | output |
* | --- |
* | "Teacher tools" |
**/
const eyebrow_teacher = /** @type {__ParaglideOptionalMessage<Eyebrow_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("eyebrow_teacher", () => /** @type {LocalizedString} */ (`教師工具`), () => /** @type {LocalizedString} */ (`Teacher tools`), () => /** @type {LocalizedString} */ (`Herramientas docentes`), () => /** @type {LocalizedString} */ (`教師用ツール`)));
export { eyebrow_teacher as "eyebrow_teacher" };

/** @typedef {{}} Forgot_HintInputs */

/**
* | output |
* | --- |
* | "Enter the email you signed up with and we will send you a link to reset your password." |
**/
const forgot_hint = /** @type {__ParaglideOptionalMessage<Forgot_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("forgot_hint", () => /** @type {LocalizedString} */ (`輸入註冊時使用的 Email，我們會寄出重設密碼的連結。`), () => /** @type {LocalizedString} */ (`Enter the email you signed up with and we will send you a link to reset your password.`), () => /** @type {LocalizedString} */ (`Escribe el correo con el que te registraste y te enviaremos un enlace para restablecer tu contraseña.`), () => /** @type {LocalizedString} */ (`登録済みのメールアドレスを入力すると、パスワード再設定用のリンクをお送りします。`)));
export { forgot_hint as "forgot_hint" };

/** @typedef {{ minutes: NonNullable<unknown> }} Forgot_SentInputs */

/**
* | output |
* | --- |
* | "If an account uses this email, we have sent a reset link. It expires in {minutes} minutes." |
**/
const forgot_sent = /** @type {__ParaglideMessage<Forgot_SentInputs>} */ (/* @__PURE__ */ __paraglideMessage("forgot_sent", i => /** @type {LocalizedString} */ (`如果這個 Email 有帳號，我們已經寄出重設密碼的連結，請在 ${i?.minutes} 分鐘內開啟。`), i => /** @type {LocalizedString} */ (`If an account uses this email, we have sent a reset link. It expires in ${i?.minutes} minutes.`), i => /** @type {LocalizedString} */ (`Si hay una cuenta con este correo, te enviamos un enlace para restablecer la contraseña. Caduca en ${i?.minutes} minutos.`), i => /** @type {LocalizedString} */ (`このメールアドレスでアカウントが見つかった場合、再設定リンクを送信しました。${i?.minutes} 分以内に開いてください。`)));
export { forgot_sent as "forgot_sent" };

/** @typedef {{}} Forgot_SubmitInputs */

/**
* | output |
* | --- |
* | "Send reset link" |
**/
const forgot_submit = /** @type {__ParaglideOptionalMessage<Forgot_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("forgot_submit", () => /** @type {LocalizedString} */ (`寄送重設連結`), () => /** @type {LocalizedString} */ (`Send reset link`), () => /** @type {LocalizedString} */ (`Enviar enlace`), () => /** @type {LocalizedString} */ (`再設定リンクを送信`)));
export { forgot_submit as "forgot_submit" };

/** @typedef {{}} Forgot_TitleInputs */

/**
* | output |
* | --- |
* | "Forgot your password?" |
**/
const forgot_title = /** @type {__ParaglideOptionalMessage<Forgot_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("forgot_title", () => /** @type {LocalizedString} */ (`忘記密碼`), () => /** @type {LocalizedString} */ (`Forgot your password?`), () => /** @type {LocalizedString} */ (`¿Olvidaste tu contraseña?`), () => /** @type {LocalizedString} */ (`パスワードをお忘れですか？`)));
export { forgot_title as "forgot_title" };

/** @typedef {{}} Greet_AfternoonInputs */

/**
* | output |
* | --- |
* | "Good afternoon" |
**/
const greet_afternoon = /** @type {__ParaglideOptionalMessage<Greet_AfternoonInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("greet_afternoon", () => /** @type {LocalizedString} */ (`午後好`), () => /** @type {LocalizedString} */ (`Good afternoon`), () => /** @type {LocalizedString} */ (`Buenas tardes`), () => /** @type {LocalizedString} */ (`こんにちは`)));
export { greet_afternoon as "greet_afternoon" };

/** @typedef {{}} Greet_EveningInputs */

/**
* | output |
* | --- |
* | "Good evening" |
**/
const greet_evening = /** @type {__ParaglideOptionalMessage<Greet_EveningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("greet_evening", () => /** @type {LocalizedString} */ (`晚安`), () => /** @type {LocalizedString} */ (`Good evening`), () => /** @type {LocalizedString} */ (`Buenas noches`), () => /** @type {LocalizedString} */ (`こんばんは`)));
export { greet_evening as "greet_evening" };

/** @typedef {{}} Greet_MorningInputs */

/**
* | output |
* | --- |
* | "Good morning" |
**/
const greet_morning = /** @type {__ParaglideOptionalMessage<Greet_MorningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("greet_morning", () => /** @type {LocalizedString} */ (`早安`), () => /** @type {LocalizedString} */ (`Good morning`), () => /** @type {LocalizedString} */ (`Buenos días`), () => /** @type {LocalizedString} */ (`おはようございます`)));
export { greet_morning as "greet_morning" };