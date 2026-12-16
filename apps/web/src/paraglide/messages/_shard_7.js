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

/** @typedef {{}} Dlg_ConnectingInputs */

/**
* | output |
* | --- |
* | "Connecting…" |
**/
const dlg_connecting = /** @type {__ParaglideOptionalMessage<Dlg_ConnectingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_connecting", () => /** @type {LocalizedString} */ (`連線中…`), () => /** @type {LocalizedString} */ (`Connecting…`), () => /** @type {LocalizedString} */ (`Conectando…`), () => /** @type {LocalizedString} */ (`接続中…`)));
export { dlg_connecting as "dlg_connecting" };

/** @typedef {{}} Dlg_Err_FinishedInputs */

/**
* | output |
* | --- |
* | "The activity has ended; the dialogue is closed." |
**/
const dlg_err_finished = /** @type {__ParaglideOptionalMessage<Dlg_Err_FinishedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("dlg_err_finished", () => /** @type {LocalizedString} */ (`活動已結束，對話已關閉。`), () => /** @type {LocalizedString} */ (`The activity has ended; the dialogue is closed.`), () => /** @type {LocalizedString} */ (`La actividad ha terminado; el diálogo está cerrado.`), () => /** @type {LocalizedString} */ (`アクティビティが終了したため、対話は閉じられました。`)));
export { dlg_err_finished as "dlg_err_finished" };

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

/** @typedef {{}} Greet_NightInputs */

/**
* | output |
* | --- |
* | "It's late" |
**/
const greet_night = /** @type {__ParaglideOptionalMessage<Greet_NightInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("greet_night", () => /** @type {LocalizedString} */ (`夜深了`), () => /** @type {LocalizedString} */ (`It's late`), () => /** @type {LocalizedString} */ (`Es tarde`), () => /** @type {LocalizedString} */ (`夜更かしですね`)));
export { greet_night as "greet_night" };

/** @typedef {{}} Greet_NoonInputs */

/**
* | output |
* | --- |
* | "Good afternoon" |
**/
const greet_noon = /** @type {__ParaglideOptionalMessage<Greet_NoonInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("greet_noon", () => /** @type {LocalizedString} */ (`午安`), () => /** @type {LocalizedString} */ (`Good afternoon`), () => /** @type {LocalizedString} */ (`Buenas tardes`), () => /** @type {LocalizedString} */ (`こんにちは`)));
export { greet_noon as "greet_noon" };

/** @typedef {{}} Guest_BadgeInputs */

/**
* | output |
* | --- |
* | "Guest" |
**/
const guest_badge = /** @type {__ParaglideOptionalMessage<Guest_BadgeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_badge", () => /** @type {LocalizedString} */ (`訪客`), () => /** @type {LocalizedString} */ (`Guest`), () => /** @type {LocalizedString} */ (`Invitado`), () => /** @type {LocalizedString} */ (`ゲスト`)));
export { guest_badge as "guest_badge" };

/** @typedef {{}} Guest_Expired_NoticeInputs */

/**
* | output |
* | --- |
* | "That activity has ended, so your guest pass has expired. Enter a new invite code to join again, or create an account." |
**/
const guest_expired_notice = /** @type {__ParaglideOptionalMessage<Guest_Expired_NoticeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_expired_notice", () => /** @type {LocalizedString} */ (`這場活動已結束，訪客身分已失效。輸入新的邀請碼即可再加入，或註冊帳號長期使用。`), () => /** @type {LocalizedString} */ (`That activity has ended, so your guest pass has expired. Enter a new invite code to join again, or create an account.`), () => /** @type {LocalizedString} */ (`La actividad terminó y tu acceso de invitado caducó. Introduce un nuevo código o crea una cuenta.`), () => /** @type {LocalizedString} */ (`このアクティビティは終了したため、ゲスト権限の有効期限が切れています。新しい招待コードを入力して再参加するか、アカウントを作成してください。`)));
export { guest_expired_notice as "guest_expired_notice" };

/** @typedef {{}} Guest_Leave_ActivityInputs */

/**
* | output |
* | --- |
* | "Leave activity" |
**/
const guest_leave_activity = /** @type {__ParaglideOptionalMessage<Guest_Leave_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_leave_activity", () => /** @type {LocalizedString} */ (`退出活動`), () => /** @type {LocalizedString} */ (`Leave activity`), () => /** @type {LocalizedString} */ (`Salir de la actividad`), () => /** @type {LocalizedString} */ (`アクティビティから退出`)));
export { guest_leave_activity as "guest_leave_activity" };