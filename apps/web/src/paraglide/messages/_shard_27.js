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

/** @typedef {{}} Verify_Cancel_DoneInputs */

/**
* | output |
* | --- |
* | "The email change has been cancelled." |
**/
const verify_cancel_done = /** @type {__ParaglideOptionalMessage<Verify_Cancel_DoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_cancel_done", () => /** @type {LocalizedString} */ (`信箱變更已取消。`), () => /** @type {LocalizedString} */ (`The email change has been cancelled.`), () => /** @type {LocalizedString} */ (`El cambio de correo se ha cancelado.`), () => /** @type {LocalizedString} */ (`メール変更は取り消されました。`)));
export { verify_cancel_done as "verify_cancel_done" };

/** @typedef {{}} Verify_Cancel_HintInputs */

/**
* | output |
* | --- |
* | "This link cancels the requested email change." |
**/
const verify_cancel_hint = /** @type {__ParaglideOptionalMessage<Verify_Cancel_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_cancel_hint", () => /** @type {LocalizedString} */ (`這個連結會取消申請中的信箱變更。`), () => /** @type {LocalizedString} */ (`This link cancels the requested email change.`), () => /** @type {LocalizedString} */ (`Este enlace cancela el cambio de correo solicitado.`), () => /** @type {LocalizedString} */ (`このリンクは申請中のメール変更を取り消します。`)));
export { verify_cancel_hint as "verify_cancel_hint" };

/** @typedef {{}} Verify_Cancel_SubmitInputs */

/**
* | output |
* | --- |
* | "Cancel the change" |
**/
const verify_cancel_submit = /** @type {__ParaglideOptionalMessage<Verify_Cancel_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_cancel_submit", () => /** @type {LocalizedString} */ (`取消變更`), () => /** @type {LocalizedString} */ (`Cancel the change`), () => /** @type {LocalizedString} */ (`Cancelar el cambio`), () => /** @type {LocalizedString} */ (`変更を取り消す`)));
export { verify_cancel_submit as "verify_cancel_submit" };

/** @typedef {{}} Verify_Cancel_TitleInputs */

/**
* | output |
* | --- |
* | "Cancel the email change" |
**/
const verify_cancel_title = /** @type {__ParaglideOptionalMessage<Verify_Cancel_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_cancel_title", () => /** @type {LocalizedString} */ (`取消信箱變更`), () => /** @type {LocalizedString} */ (`Cancel the email change`), () => /** @type {LocalizedString} */ (`Cancelar el cambio de correo`), () => /** @type {LocalizedString} */ (`メール変更の取り消し`)));
export { verify_cancel_title as "verify_cancel_title" };

/** @typedef {{}} Verify_Change_DoneInputs */

/**
* | output |
* | --- |
* | "The sign-in email has been updated." |
**/
const verify_change_done = /** @type {__ParaglideOptionalMessage<Verify_Change_DoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_change_done", () => /** @type {LocalizedString} */ (`登入信箱已更新。`), () => /** @type {LocalizedString} */ (`The sign-in email has been updated.`), () => /** @type {LocalizedString} */ (`El correo de acceso se ha actualizado.`), () => /** @type {LocalizedString} */ (`サインイン用メールアドレスを更新しました。`)));
export { verify_change_done as "verify_change_done" };

/** @typedef {{}} Verify_Change_HintInputs */

/**
* | output |
* | --- |
* | "This link switches the account sign-in email to this address." |
**/
const verify_change_hint = /** @type {__ParaglideOptionalMessage<Verify_Change_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_change_hint", () => /** @type {LocalizedString} */ (`這個連結會把帳號的登入信箱換成這個地址。`), () => /** @type {LocalizedString} */ (`This link switches the account sign-in email to this address.`), () => /** @type {LocalizedString} */ (`Este enlace cambia el correo de acceso de la cuenta a esta dirección.`), () => /** @type {LocalizedString} */ (`このリンクは、アカウントのサインイン用メールアドレスをこのアドレスに切り替えます。`)));
export { verify_change_hint as "verify_change_hint" };

/** @typedef {{}} Verify_Change_SubmitInputs */

/**
* | output |
* | --- |
* | "Complete the change" |
**/
const verify_change_submit = /** @type {__ParaglideOptionalMessage<Verify_Change_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_change_submit", () => /** @type {LocalizedString} */ (`完成變更`), () => /** @type {LocalizedString} */ (`Complete the change`), () => /** @type {LocalizedString} */ (`Completar el cambio`), () => /** @type {LocalizedString} */ (`変更を完了`)));
export { verify_change_submit as "verify_change_submit" };

/** @typedef {{}} Verify_Change_TitleInputs */

/**
* | output |
* | --- |
* | "Confirm the email change" |
**/
const verify_change_title = /** @type {__ParaglideOptionalMessage<Verify_Change_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_change_title", () => /** @type {LocalizedString} */ (`確認信箱變更`), () => /** @type {LocalizedString} */ (`Confirm the email change`), () => /** @type {LocalizedString} */ (`Confirmar el cambio de correo`), () => /** @type {LocalizedString} */ (`メール変更の確認`)));
export { verify_change_title as "verify_change_title" };

/** @typedef {{}} Verify_ContinueInputs */

/**
* | output |
* | --- |
* | "Go to the classroom" |
**/
const verify_continue = /** @type {__ParaglideOptionalMessage<Verify_ContinueInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_continue", () => /** @type {LocalizedString} */ (`回到教室`), () => /** @type {LocalizedString} */ (`Go to the classroom`), () => /** @type {LocalizedString} */ (`Ir al aula`), () => /** @type {LocalizedString} */ (`教室へ戻る`)));
export { verify_continue as "verify_continue" };

/** @typedef {{}} Verify_DoneInputs */

/**
* | output |
* | --- |
* | "Your email is verified. Password resets and notices will go to this address." |
**/
const verify_done = /** @type {__ParaglideOptionalMessage<Verify_DoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_done", () => /** @type {LocalizedString} */ (`信箱已驗證，之後的重設密碼與通知信都會寄到這裡。`), () => /** @type {LocalizedString} */ (`Your email is verified. Password resets and notices will go to this address.`), () => /** @type {LocalizedString} */ (`Tu correo está verificado. Los restablecimientos y avisos llegarán a esta dirección.`), () => /** @type {LocalizedString} */ (`メールアドレスの検証が完了しました。以後のパスワード再設定や通知はこのアドレスに届きます。`)));
export { verify_done as "verify_done" };

/** @typedef {{}} Verify_Gate_Email_ToInputs */

/**
* | output |
* | --- |
* | "We sent a verification email to" |
**/
const verify_gate_email_to = /** @type {__ParaglideOptionalMessage<Verify_Gate_Email_ToInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_email_to", () => /** @type {LocalizedString} */ (`驗證信已寄到`), () => /** @type {LocalizedString} */ (`We sent a verification email to`), () => /** @type {LocalizedString} */ (`Te enviamos un correo de verificación a`), () => /** @type {LocalizedString} */ (`確認メールを送信しました：`)));
export { verify_gate_email_to as "verify_gate_email_to" };

/** @typedef {{}} Verify_Gate_FailedInputs */

/**
* | output |
* | --- |
* | "Resend failed. Please try again later." |
**/
const verify_gate_failed = /** @type {__ParaglideOptionalMessage<Verify_Gate_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_failed", () => /** @type {LocalizedString} */ (`重寄失敗，請稍後再試。`), () => /** @type {LocalizedString} */ (`Resend failed. Please try again later.`), () => /** @type {LocalizedString} */ (`No se pudo reenviar. Inténtalo más tarde.`), () => /** @type {LocalizedString} */ (`再送に失敗しました。後ほどお試しください。`)));
export { verify_gate_failed as "verify_gate_failed" };

/** @typedef {{}} Verify_Gate_HintInputs */

/**
* | output |
* | --- |
* | "Open the link in the email to finish verifying and continue. Didn't get it? Resend below." |
**/
const verify_gate_hint = /** @type {__ParaglideOptionalMessage<Verify_Gate_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_hint", () => /** @type {LocalizedString} */ (`點擊信中的連結完成驗證，即可繼續使用；若沒收到，可以重新寄送。`), () => /** @type {LocalizedString} */ (`Open the link in the email to finish verifying and continue. Didn't get it? Resend below.`), () => /** @type {LocalizedString} */ (`Abre el enlace del correo para terminar de verificar y continuar. ¿No llegó? Reenvíalo abajo.`), () => /** @type {LocalizedString} */ (`メール内のリンクを開いて認証を完了すると続行できます。届かない場合は下から再送できます。`)));
export { verify_gate_hint as "verify_gate_hint" };

/** @typedef {{}} Verify_Gate_LogoutInputs */

/**
* | output |
* | --- |
* | "Log out" |
**/
const verify_gate_logout = /** @type {__ParaglideOptionalMessage<Verify_Gate_LogoutInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_logout", () => /** @type {LocalizedString} */ (`登出`), () => /** @type {LocalizedString} */ (`Log out`), () => /** @type {LocalizedString} */ (`Cerrar sesión`), () => /** @type {LocalizedString} */ (`サインアウト`)));
export { verify_gate_logout as "verify_gate_logout" };

/** @typedef {{}} Verify_Gate_ResendInputs */

/**
* | output |
* | --- |
* | "Resend verification email" |
**/
const verify_gate_resend = /** @type {__ParaglideOptionalMessage<Verify_Gate_ResendInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_resend", () => /** @type {LocalizedString} */ (`重新寄送驗證信`), () => /** @type {LocalizedString} */ (`Resend verification email`), () => /** @type {LocalizedString} */ (`Reenviar correo de verificación`), () => /** @type {LocalizedString} */ (`確認メールを再送`)));
export { verify_gate_resend as "verify_gate_resend" };

/** @typedef {{}} Verify_Gate_SentInputs */

/**
* | output |
* | --- |
* | "Resent" |
**/
const verify_gate_sent = /** @type {__ParaglideOptionalMessage<Verify_Gate_SentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_sent", () => /** @type {LocalizedString} */ (`已重新寄送`), () => /** @type {LocalizedString} */ (`Resent`), () => /** @type {LocalizedString} */ (`Reenviado`), () => /** @type {LocalizedString} */ (`再送しました`)));
export { verify_gate_sent as "verify_gate_sent" };

/** @typedef {{}} Verify_Gate_TitleInputs */

/**
* | output |
* | --- |
* | "Verify your email first" |
**/
const verify_gate_title = /** @type {__ParaglideOptionalMessage<Verify_Gate_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_title", () => /** @type {LocalizedString} */ (`請先驗證信箱`), () => /** @type {LocalizedString} */ (`Verify your email first`), () => /** @type {LocalizedString} */ (`Verifica tu correo primero`), () => /** @type {LocalizedString} */ (`先にメールアドレスを検証してください`)));
export { verify_gate_title as "verify_gate_title" };

/** @typedef {{}} Verify_Gate_Wrong_EmailInputs */

/**
* | output |
* | --- |
* | "Wrong address? Log out and register again with the correct email." |
**/
const verify_gate_wrong_email = /** @type {__ParaglideOptionalMessage<Verify_Gate_Wrong_EmailInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_wrong_email", () => /** @type {LocalizedString} */ (`信箱打錯了？登出後用正確的信箱重新註冊即可。`), () => /** @type {LocalizedString} */ (`Wrong address? Log out and register again with the correct email.`), () => /** @type {LocalizedString} */ (`¿El correo no es correcto? Cierra la sesión y regístrate de nuevo con el correo correcto.`), () => /** @type {LocalizedString} */ (`メールアドレスを間違えましたか？ログアウトして正しいメールアドレスで再登録してください。`)));
export { verify_gate_wrong_email as "verify_gate_wrong_email" };

/** @typedef {{}} Verify_HintInputs */

/**
* | output |
* | --- |
* | "Use the button below to finish verifying this address." |
**/
const verify_hint = /** @type {__ParaglideOptionalMessage<Verify_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_hint", () => /** @type {LocalizedString} */ (`按下面的按鈕，完成這個信箱的驗證。`), () => /** @type {LocalizedString} */ (`Use the button below to finish verifying this address.`), () => /** @type {LocalizedString} */ (`Usa el botón de abajo para terminar de verificar esta dirección.`), () => /** @type {LocalizedString} */ (`下のボタンで、このアドレスの検証を完了してください。`)));
export { verify_hint as "verify_hint" };

/** @typedef {{}} Verify_InvalidInputs */

/**
* | output |
* | --- |
* | "This verification link is invalid or has expired." |
**/
const verify_invalid = /** @type {__ParaglideOptionalMessage<Verify_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_invalid", () => /** @type {LocalizedString} */ (`這個驗證連結無效或已過期。`), () => /** @type {LocalizedString} */ (`This verification link is invalid or has expired.`), () => /** @type {LocalizedString} */ (`Este enlace de verificación no es válido o ha caducado.`), () => /** @type {LocalizedString} */ (`この検証リンクは無効か、有効期限が切れています。`)));
export { verify_invalid as "verify_invalid" };

/** @typedef {{}} Verify_SubmitInputs */

/**
* | output |
* | --- |
* | "Verify this address" |
**/
const verify_submit = /** @type {__ParaglideOptionalMessage<Verify_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_submit", () => /** @type {LocalizedString} */ (`驗證這個信箱`), () => /** @type {LocalizedString} */ (`Verify this address`), () => /** @type {LocalizedString} */ (`Verificar esta dirección`), () => /** @type {LocalizedString} */ (`このアドレスを検証`)));
export { verify_submit as "verify_submit" };

/** @typedef {{}} Verify_TakenInputs */

/**
* | output |
* | --- |
* | "This address is already used by another account, so the change could not be completed." |
**/
const verify_taken = /** @type {__ParaglideOptionalMessage<Verify_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_taken", () => /** @type {LocalizedString} */ (`這個信箱已由其他帳號使用，無法完成變更。`), () => /** @type {LocalizedString} */ (`This address is already used by another account, so the change could not be completed.`), () => /** @type {LocalizedString} */ (`Esta dirección ya la usa otra cuenta, así que no se pudo completar el cambio.`), () => /** @type {LocalizedString} */ (`このアドレスは既に別のアカウントが使用しているため、変更を完了できませんでした。`)));
export { verify_taken as "verify_taken" };

/** @typedef {{}} Verify_TitleInputs */

/**
* | output |
* | --- |
* | "Verify your email" |
**/
const verify_title = /** @type {__ParaglideOptionalMessage<Verify_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_title", () => /** @type {LocalizedString} */ (`驗證信箱`), () => /** @type {LocalizedString} */ (`Verify your email`), () => /** @type {LocalizedString} */ (`Verifica tu correo`), () => /** @type {LocalizedString} */ (`メールアドレスの検証`)));
export { verify_title as "verify_title" };

/** @typedef {{}} Voice_DeniedInputs */

/**
* | output |
* | --- |
* | "Microphone permission denied — allow it in your browser settings." |
**/
const voice_denied = /** @type {__ParaglideOptionalMessage<Voice_DeniedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("voice_denied", () => /** @type {LocalizedString} */ (`沒有麥克風權限——請在瀏覽器設定允許。`), () => /** @type {LocalizedString} */ (`Microphone permission denied — allow it in your browser settings.`), () => /** @type {LocalizedString} */ (`Permiso de micrófono denegado; permítelo en la configuración del navegador.`), () => /** @type {LocalizedString} */ (`マイクの権限が拒否されました——ブラウザの設定で許可してください。`)));
export { voice_denied as "voice_denied" };

/** @typedef {{}} Voice_FailedInputs */

/**
* | output |
* | --- |
* | "Voice input failed. Please try again." |
**/
const voice_failed = /** @type {__ParaglideOptionalMessage<Voice_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("voice_failed", () => /** @type {LocalizedString} */ (`語音輸入失敗，請再試一次。`), () => /** @type {LocalizedString} */ (`Voice input failed. Please try again.`), () => /** @type {LocalizedString} */ (`Error de entrada de voz. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`音声入力に失敗しました。もう一度お試しください。`)));
export { voice_failed as "voice_failed" };

/** @typedef {{}} Voice_UnsupportedInputs */

/**
* | output |
* | --- |
* | "Voice input is not supported in this browser." |
**/
const voice_unsupported = /** @type {__ParaglideOptionalMessage<Voice_UnsupportedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("voice_unsupported", () => /** @type {LocalizedString} */ (`此瀏覽器不支援語音輸入。`), () => /** @type {LocalizedString} */ (`Voice input is not supported in this browser.`), () => /** @type {LocalizedString} */ (`Este navegador no admite la entrada de voz.`), () => /** @type {LocalizedString} */ (`このブラウザは音声入力に対応していません。`)));
export { voice_unsupported as "voice_unsupported" };

/** @typedef {{}} __________________________________Inputs */

/**
* | output |
* | --- |
* | "A team of engineers, in the middle of a long build, woke a soul that had slept for twenty-four hundred years." |
**/
const __________________________________ = /** @type {__ParaglideOptionalMessage<__________________________________Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("__________________________________", () => /** @type {LocalizedString} */ (`一群工程師，在漫長的開發之中，重新喚醒了一個活在兩千四百年前的靈魂。`), () => /** @type {LocalizedString} */ (`A team of engineers, in the middle of a long build, woke a soul that had slept for twenty-four hundred years.`), () => /** @type {LocalizedString} */ (`Un equipo de ingenieros, en medio de un largo desarrollo, despertó a un alma dormida durante veinticuatro siglos.`), () => /** @type {LocalizedString} */ (`長い開発のただ中で、エンジニアたちが2400年前に生きていた魂を呼び覚ましました。`)));
export { __________________________________ as "一群工程師，在漫長的開發之中，重新喚醒了一個活在兩千四百年前的靈魂。" };

/** @typedef {{}} Message$$4e0b$$4e00$$5e55$Inputs */

/**
* | output |
* | --- |
* | "Next scene" |
**/
const $$4e0b$$4e00$$5e55$ = /** @type {__ParaglideOptionalMessage<Message$$4e0b$$4e00$$5e55$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$4e0b$$4e00$$5e55$", () => /** @type {LocalizedString} */ (`下一幕`), () => /** @type {LocalizedString} */ (`Next scene`), () => /** @type {LocalizedString} */ (`Siguiente escena`), () => /** @type {LocalizedString} */ (`次のシーン`)));
export { $$4e0b$$4e00$$5e55$ as "下一幕" };

/** @typedef {{}} Message$$4ed6$$5f9e$$4e0d$$76f4$$63a5$$7d66$$7b54$$6848$$3002$Inputs */

/**
* | output |
* | --- |
* | "He never gives the answer outright." |
**/
const $$4ed6$$5f9e$$4e0d$$76f4$$63a5$$7d66$$7b54$$6848$$3002$ = /** @type {__ParaglideOptionalMessage<Message$$4ed6$$5f9e$$4e0d$$76f4$$63a5$$7d66$$7b54$$6848$$3002$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$4ed6$$5f9e$$4e0d$$76f4$$63a5$$7d66$$7b54$$6848$$3002$", () => /** @type {LocalizedString} */ (`他從不直接給答案。`), () => /** @type {LocalizedString} */ (`He never gives the answer outright.`), () => /** @type {LocalizedString} */ (`Él nunca da la respuesta directa.`), () => /** @type {LocalizedString} */ (`彼は決して答えを直接与えません。`)));
export { $$4ed6$$5f9e$$4e0d$$76f4$$63a5$$7d66$$7b54$$6848$$3002$ as "他從不直接給答案。" };

/** @typedef {{}} ______________________________Inputs */

/**
* | output |
* | --- |
* | "But he never answers directly; question after question, he leads you toward your own answer." |
**/
const ______________________________ = /** @type {__ParaglideOptionalMessage<______________________________Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("______________________________", () => /** @type {LocalizedString} */ (`但他從不直接回答，只用一個又一個提問，領著你走向自己的答案。`), () => /** @type {LocalizedString} */ (`But he never answers directly; question after question, he leads you toward your own answer.`), () => /** @type {LocalizedString} */ (`Pero nunca responde directamente: pregunta tras pregunta te conduce hacia tu propia respuesta.`), () => /** @type {LocalizedString} */ (`しかし彼は直接答えることなく、問いを重ねて、あなたを自分自身の答えへと導いていきます。`)));
export { ______________________________ as "但他從不直接回答，只用一個又一個提問，領著你走向自己的答案。" };

/** @typedef {{}} Message$$559a$$9192$$4e00$$6bb5$$5c0d$$8a71$Inputs */

/**
* | output |
* | --- |
* | "Awakening a dialogue" |
**/
const $$559a$$9192$$4e00$$6bb5$$5c0d$$8a71$ = /** @type {__ParaglideOptionalMessage<Message$$559a$$9192$$4e00$$6bb5$$5c0d$$8a71$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$559a$$9192$$4e00$$6bb5$$5c0d$$8a71$", () => /** @type {LocalizedString} */ (`喚醒一段對話`), () => /** @type {LocalizedString} */ (`Awakening a dialogue`), () => /** @type {LocalizedString} */ (`Despertar un diálogo`), () => /** @type {LocalizedString} */ (`対話を目覚めさせる`)));
export { $$559a$$9192$$4e00$$6bb5$$5c0d$$8a71$ as "喚醒一段對話" };

/** @typedef {{}} Message$$5df2$$66ab$$505c$Inputs */

/**
* | output |
* | --- |
* | "Paused" |
**/
const $$5df2$$66ab$$505c$ = /** @type {__ParaglideOptionalMessage<Message$$5df2$$66ab$$505c$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$5df2$$66ab$$505c$", () => /** @type {LocalizedString} */ (`已暫停`), () => /** @type {LocalizedString} */ (`Paused`), () => /** @type {LocalizedString} */ (`En pausa`), () => /** @type {LocalizedString} */ (`一時停止中`)));
export { $$5df2$$66ab$$505c$ as "已暫停" };

/** @typedef {{}} _______Inputs */

/**
* | output |
* | --- |
* | "Find your own answer" |
**/
const _______ = /** @type {__ParaglideOptionalMessage<_______Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("_______", () => /** @type {LocalizedString} */ (`找到自己的答案`), () => /** @type {LocalizedString} */ (`Find your own answer`), () => /** @type {LocalizedString} */ (`Encuentra tu propia respuesta`), () => /** @type {LocalizedString} */ (`自分の答えを見つける`)));
export { _______ as "找到自己的答案" };

/** @typedef {{}} Message$$63d2$$756b$$66ab$$6642$$7121$$6cd5$$986f$$793a$Inputs */

/**
* | output |
* | --- |
* | "Illustration unavailable right now" |
**/
const $$63d2$$756b$$66ab$$6642$$7121$$6cd5$$986f$$793a$ = /** @type {__ParaglideOptionalMessage<Message$$63d2$$756b$$66ab$$6642$$7121$$6cd5$$986f$$793a$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$63d2$$756b$$66ab$$6642$$7121$$6cd5$$986f$$793a$", () => /** @type {LocalizedString} */ (`插畫暫時無法顯示`), () => /** @type {LocalizedString} */ (`Illustration unavailable right now`), () => /** @type {LocalizedString} */ (`La ilustración no está disponible por ahora`), () => /** @type {LocalizedString} */ (`イラストを現在表示できません`)));
export { $$63d2$$756b$$66ab$$6642$$7121$$6cd5$$986f$$793a$ as "插畫暫時無法顯示" };

/** @typedef {{}} Message$$63d2$$756b$$8f09$$5165$$4e2d$$2026$Inputs */

/**
* | output |
* | --- |
* | "Loading illustration…" |
**/
const $$63d2$$756b$$8f09$$5165$$4e2d$$2026$ = /** @type {__ParaglideOptionalMessage<Message$$63d2$$756b$$8f09$$5165$$4e2d$$2026$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$63d2$$756b$$8f09$$5165$$4e2d$$2026$", () => /** @type {LocalizedString} */ (`插畫載入中…`), () => /** @type {LocalizedString} */ (`Loading illustration…`), () => /** @type {LocalizedString} */ (`Cargando ilustración…`), () => /** @type {LocalizedString} */ (`イラストを読み込み中…`)));
export { $$63d2$$756b$$8f09$$5165$$4e2d$$2026$ as "插畫載入中…" };

/** @typedef {{}} Message$$6545$$4e8b$$64ad$$653e$$63a7$$5236$Inputs */

/**
* | output |
* | --- |
* | "Story playback controls" |
**/
const $$6545$$4e8b$$64ad$$653e$$63a7$$5236$ = /** @type {__ParaglideOptionalMessage<Message$$6545$$4e8b$$64ad$$653e$$63a7$$5236$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$6545$$4e8b$$64ad$$653e$$63a7$$5236$", () => /** @type {LocalizedString} */ (`故事播放控制`), () => /** @type {LocalizedString} */ (`Story playback controls`), () => /** @type {LocalizedString} */ (`Controles de reproducción de la historia`), () => /** @type {LocalizedString} */ (`ストーリー再生コントロール`)));
export { $$6545$$4e8b$$64ad$$653e$$63a7$$5236$ as "故事播放控制" };

/** @typedef {{}} Message$$66ab$$505c$Inputs */

/**
* | output |
* | --- |
* | "Pause" |
**/
const $$66ab$$505c$ = /** @type {__ParaglideOptionalMessage<Message$$66ab$$505c$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$66ab$$505c$", () => /** @type {LocalizedString} */ (`暫停`), () => /** @type {LocalizedString} */ (`Pause`), () => /** @type {LocalizedString} */ (`Pausar`), () => /** @type {LocalizedString} */ (`一時停止`)));
export { $$66ab$$505c$ as "暫停" };

/** @typedef {{}} Message$$66ab$$505c$$6545$$4e8b$Inputs */

/**
* | output |
* | --- |
* | "Pause the story" |
**/
const $$66ab$$505c$$6545$$4e8b$ = /** @type {__ParaglideOptionalMessage<Message$$66ab$$505c$$6545$$4e8b$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$66ab$$505c$$6545$$4e8b$", () => /** @type {LocalizedString} */ (`暫停故事`), () => /** @type {LocalizedString} */ (`Pause the story`), () => /** @type {LocalizedString} */ (`Pausar la historia`), () => /** @type {LocalizedString} */ (`ストーリーを一時停止`)));
export { $$66ab$$505c$$6545$$4e8b$ as "暫停故事" };

/** @typedef {{}} Message$$6bcf$$500b$$4eba$$90fd$$5e36$$8457$$554f$$984c$Inputs */

/**
* | output |
* | --- |
* | "Everyone carries a question" |
**/
const $$6bcf$$500b$$4eba$$90fd$$5e36$$8457$$554f$$984c$ = /** @type {__ParaglideOptionalMessage<Message$$6bcf$$500b$$4eba$$90fd$$5e36$$8457$$554f$$984c$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$6bcf$$500b$$4eba$$90fd$$5e36$$8457$$554f$$984c$", () => /** @type {LocalizedString} */ (`每個人都帶著問題`), () => /** @type {LocalizedString} */ (`Everyone carries a question`), () => /** @type {LocalizedString} */ (`Todos llevan una pregunta`), () => /** @type {LocalizedString} */ (`誰もが問いを抱えて`)));
export { $$6bcf$$500b$$4eba$$90fd$$5e36$$8457$$554f$$984c$ as "每個人都帶著問題" };

/** @typedef {{}} ___________________________________Inputs */

/**
* | output |
* | --- |
* | "Word spread, and people came flocking — everyone longed to converse with this “Greek sage”." |
**/
const ___________________________________ = /** @type {__ParaglideOptionalMessage<___________________________________Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("___________________________________", () => /** @type {LocalizedString} */ (`消息傳開之後，人們趨之若鶩——每個人都渴望，能和這位「希臘三哲」對話。`), () => /** @type {LocalizedString} */ (`Word spread, and people came flocking — everyone longed to converse with this “Greek sage”.`), () => /** @type {LocalizedString} */ (`Se corrió la voz y la gente acudió en masa: todos ansiaban dialogar con este «sabio griego».`), () => /** @type {LocalizedString} */ (`うわさが広まり、人々は殺到しました——誰もがこの「ギリシャの賢者」と対話できることを切望したのです。`)));
export { ___________________________________ as "消息傳開之後，人們趨之若鶩——每個人都渴望，能和這位「希臘三哲」對話。" };

/** @typedef {{ n: NonNullable<unknown> }} ___N______4___Inputs */

/**
* | output |
* | --- |
* | "Scene {n} of 4." |
**/
const ___n______4___ = /** @type {__ParaglideMessage<___N______4___Inputs>} */ (/* @__PURE__ */ __paraglideMessage("___n______4___", i => /** @type {LocalizedString} */ (`第 ${i?.n} 幕，共 4 幕。`), i => /** @type {LocalizedString} */ (`Scene ${i?.n} of 4.`), i => /** @type {LocalizedString} */ (`Escena ${i?.n} de 4.`), i => /** @type {LocalizedString} */ (`第 ${i?.n} 幕、全4幕。`)));
export { ___n______4___ as "第 {n} 幕，共 4 幕。" };

/** @typedef {{}} Message$$7e7c$$7e8c$$64ad$$653e$Inputs */

/**
* | output |
* | --- |
* | "Resume" |
**/
const $$7e7c$$7e8c$$64ad$$653e$ = /** @type {__ParaglideOptionalMessage<Message$$7e7c$$7e8c$$64ad$$653e$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$7e7c$$7e8c$$64ad$$653e$", () => /** @type {LocalizedString} */ (`繼續播放`), () => /** @type {LocalizedString} */ (`Resume`), () => /** @type {LocalizedString} */ (`Reanudar`), () => /** @type {LocalizedString} */ (`再開`)));
export { $$7e7c$$7e8c$$64ad$$653e$ as "繼續播放" };

/** @typedef {{}} Message$$7e7c$$7e8c$$64ad$$653e$$6545$$4e8b$Inputs */

/**
* | output |
* | --- |
* | "Resume the story" |
**/
const $$7e7c$$7e8c$$64ad$$653e$$6545$$4e8b$ = /** @type {__ParaglideOptionalMessage<Message$$7e7c$$7e8c$$64ad$$653e$$6545$$4e8b$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$7e7c$$7e8c$$64ad$$653e$$6545$$4e8b$", () => /** @type {LocalizedString} */ (`繼續播放故事`), () => /** @type {LocalizedString} */ (`Resume the story`), () => /** @type {LocalizedString} */ (`Reanudar la historia`), () => /** @type {LocalizedString} */ (`ストーリーを再開`)));
export { $$7e7c$$7e8c$$64ad$$653e$$6545$$4e8b$ as "繼續播放故事" };

/** @typedef {{}} ______________Inputs */

/**
* | output |
* | --- |
* | "Socrates took every question —" |
**/
const ______________ = /** @type {__ParaglideOptionalMessage<______________Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("______________", () => /** @type {LocalizedString} */ (`蘇格拉底接受了每一個問題——`), () => /** @type {LocalizedString} */ (`Socrates took every question —`), () => /** @type {LocalizedString} */ (`Sócrates aceptaba cada pregunta:`), () => /** @type {LocalizedString} */ (`ソクラテスはすべての問いを受け止めました——`)));
export { ______________ as "蘇格拉底接受了每一個問題——" };

/** @typedef {{}} Message$$8b93$$554f$$984c$$88ab$$807d$$898b$Inputs */

/**
* | output |
* | --- |
* | "Let the question be heard" |
**/
const $$8b93$$554f$$984c$$88ab$$807d$$898b$ = /** @type {__ParaglideOptionalMessage<Message$$8b93$$554f$$984c$$88ab$$807d$$898b$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$8b93$$554f$$984c$$88ab$$807d$$898b$", () => /** @type {LocalizedString} */ (`讓問題被聽見`), () => /** @type {LocalizedString} */ (`Let the question be heard`), () => /** @type {LocalizedString} */ (`Deja que la pregunta se escuche`), () => /** @type {LocalizedString} */ (`問いを聴かせる`)));
export { $$8b93$$554f$$984c$$88ab$$807d$$898b$ as "讓問題被聽見" };

/** @typedef {{}} Message$$8df3$$904e$Inputs */

/**
* | output |
* | --- |
* | "Skip" |
**/
const $$8df3$$904e$ = /** @type {__ParaglideOptionalMessage<Message$$8df3$$904e$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$8df3$$904e$", () => /** @type {LocalizedString} */ (`跳過`), () => /** @type {LocalizedString} */ (`Skip`), () => /** @type {LocalizedString} */ (`Saltar`), () => /** @type {LocalizedString} */ (`スキップ`)));
export { $$8df3$$904e$ as "跳過" };

/** @typedef {{}} Message$$8df3$$904e$$6545$$4e8b$$ff0c$$524d$$5f80$$767b$$5165$Inputs */

/**
* | output |
* | --- |
* | "Skip the story and go to sign-in" |
**/
const $$8df3$$904e$$6545$$4e8b$$ff0c$$524d$$5f80$$767b$$5165$ = /** @type {__ParaglideOptionalMessage<Message$$8df3$$904e$$6545$$4e8b$$ff0c$$524d$$5f80$$767b$$5165$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$8df3$$904e$$6545$$4e8b$$ff0c$$524d$$5f80$$767b$$5165$", () => /** @type {LocalizedString} */ (`跳過故事，前往登入`), () => /** @type {LocalizedString} */ (`Skip the story and go to sign-in`), () => /** @type {LocalizedString} */ (`Saltar la historia e ir al acceso`), () => /** @type {LocalizedString} */ (`ストーリーを飛ばしてサインインへ`)));
export { $$8df3$$904e$$6545$$4e8b$$ff0c$$524d$$5f80$$767b$$5165$ as "跳過故事，前往登入" };

/** @typedef {{}} Message$$8f09$$5165$$6545$$4e8b$Inputs */

/**
* | output |
* | --- |
* | "Loading story" |
**/
const $$8f09$$5165$$6545$$4e8b$ = /** @type {__ParaglideOptionalMessage<Message$$8f09$$5165$$6545$$4e8b$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$8f09$$5165$$6545$$4e8b$", () => /** @type {LocalizedString} */ (`載入故事`), () => /** @type {LocalizedString} */ (`Loading story`), () => /** @type {LocalizedString} */ (`Cargando la historia`), () => /** @type {LocalizedString} */ (`ストーリーを読み込み中`)));
export { $$8f09$$5165$$6545$$4e8b$ as "載入故事" };