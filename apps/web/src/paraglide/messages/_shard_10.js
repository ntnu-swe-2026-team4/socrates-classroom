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

/** @typedef {{}} Home_StartInputs */

/**
* | output |
* | --- |
* | "Start" |
**/
const home_start = /** @type {__ParaglideOptionalMessage<Home_StartInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_start", () => /** @type {LocalizedString} */ (`開始對話`), () => /** @type {LocalizedString} */ (`Start`), () => /** @type {LocalizedString} */ (`Empezar`), () => /** @type {LocalizedString} */ (`開始`)));
export { home_start as "home_start" };

/** @typedef {{}} Home_Stat_ChatsInputs */

/**
* | output |
* | --- |
* | "Chats" |
**/
const home_stat_chats = /** @type {__ParaglideOptionalMessage<Home_Stat_ChatsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_stat_chats", () => /** @type {LocalizedString} */ (`對話數量`), () => /** @type {LocalizedString} */ (`Chats`), () => /** @type {LocalizedString} */ (`Chats`), () => /** @type {LocalizedString} */ (`チャット数`)));
export { home_stat_chats as "home_stat_chats" };

/** @typedef {{}} Home_Stat_ClassroomsInputs */

/**
* | output |
* | --- |
* | "Classrooms" |
**/
const home_stat_classrooms = /** @type {__ParaglideOptionalMessage<Home_Stat_ClassroomsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_stat_classrooms", () => /** @type {LocalizedString} */ (`教室數量`), () => /** @type {LocalizedString} */ (`Classrooms`), () => /** @type {LocalizedString} */ (`Aulas`), () => /** @type {LocalizedString} */ (`教室数`)));
export { home_stat_classrooms as "home_stat_classrooms" };

/** @typedef {{ n: NonNullable<unknown> }} Home_Stat_RunningInputs */

/**
* | output |
* | --- |
* | "{n} discussions running" |
**/
const home_stat_running = /** @type {__ParaglideMessage<Home_Stat_RunningInputs>} */ (/* @__PURE__ */ __paraglideMessage("home_stat_running", i => /** @type {LocalizedString} */ (`${i?.n} 個進行中的討論`), i => /** @type {LocalizedString} */ (`${i?.n} discussions running`), i => /** @type {LocalizedString} */ (`${i?.n} discusiones en curso`), i => /** @type {LocalizedString} */ (`進行中の議論 ${i?.n} 件`)));
export { home_stat_running as "home_stat_running" };

/** @typedef {{ n: NonNullable<unknown> }} Home_Stat_StudentsInputs */

/**
* | output |
* | --- |
* | "{n} students in total" |
**/
const home_stat_students = /** @type {__ParaglideMessage<Home_Stat_StudentsInputs>} */ (/* @__PURE__ */ __paraglideMessage("home_stat_students", i => /** @type {LocalizedString} */ (`共 ${i?.n} 位學生`), i => /** @type {LocalizedString} */ (`${i?.n} students in total`), i => /** @type {LocalizedString} */ (`${i?.n} estudiantes en total`), i => /** @type {LocalizedString} */ (`合計 ${i?.n} 人の学生`)));
export { home_stat_students as "home_stat_students" };

/** @typedef {{}} Identity_BindInputs */

/**
* | output |
* | --- |
* | "Link" |
**/
const identity_bind = /** @type {__ParaglideOptionalMessage<Identity_BindInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_bind", () => /** @type {LocalizedString} */ (`綁定`), () => /** @type {LocalizedString} */ (`Link`), () => /** @type {LocalizedString} */ (`Vincular`), () => /** @type {LocalizedString} */ (`紐付ける`)));
export { identity_bind as "identity_bind" };

/** @typedef {{}} Identity_Bind_Email_HintInputs */

/**
* | output |
* | --- |
* | "We will send a verification email. Until you verify it, email + password cannot be used to sign in; your linked third-party sign-in keeps working." |
**/
const identity_bind_email_hint = /** @type {__ParaglideOptionalMessage<Identity_Bind_Email_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_bind_email_hint", () => /** @type {LocalizedString} */ (`綁定後會寄出驗證信，完成驗證前不能以 Email＋密碼登入；已綁的第三方登入不受影響。`), () => /** @type {LocalizedString} */ (`We will send a verification email. Until you verify it, email + password cannot be used to sign in; your linked third-party sign-in keeps working.`), () => /** @type {LocalizedString} */ (`Enviaremos un correo de verificación. Hasta verificarlo, no podrás iniciar sesión con email y contraseña; tu acceso externo vinculado sigue funcionando.`), () => /** @type {LocalizedString} */ (`確認メールを送信します。検証が完了するまで、メール＋パスワードではサインインできません。紐付け済みの外部サインインはそのまま使えます。`)));
export { identity_bind_email_hint as "identity_bind_email_hint" };

/** @typedef {{}} Identity_Bind_Email_SubmitInputs */

/**
* | output |
* | --- |
* | "Link email" |
**/
const identity_bind_email_submit = /** @type {__ParaglideOptionalMessage<Identity_Bind_Email_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_bind_email_submit", () => /** @type {LocalizedString} */ (`綁定 Email`), () => /** @type {LocalizedString} */ (`Link email`), () => /** @type {LocalizedString} */ (`Vincular email`), () => /** @type {LocalizedString} */ (`メールを紐付ける`)));
export { identity_bind_email_submit as "identity_bind_email_submit" };

/** @typedef {{}} Identity_Bind_Email_TitleInputs */

/**
* | output |
* | --- |
* | "Add email and password" |
**/
const identity_bind_email_title = /** @type {__ParaglideOptionalMessage<Identity_Bind_Email_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_bind_email_title", () => /** @type {LocalizedString} */ (`加上 Email＋密碼`), () => /** @type {LocalizedString} */ (`Add email and password`), () => /** @type {LocalizedString} */ (`Añadir email y contraseña`), () => /** @type {LocalizedString} */ (`メールとパスワードを追加`)));
export { identity_bind_email_title as "identity_bind_email_title" };

/** @typedef {{}} Identity_CancelInputs */

/**
* | output |
* | --- |
* | "Cancel" |
**/
const identity_cancel = /** @type {__ParaglideOptionalMessage<Identity_CancelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_cancel", () => /** @type {LocalizedString} */ (`取消`), () => /** @type {LocalizedString} */ (`Cancel`), () => /** @type {LocalizedString} */ (`Cancelar`), () => /** @type {LocalizedString} */ (`キャンセル`)));
export { identity_cancel as "identity_cancel" };

/** @typedef {{}} Identity_ChangeInputs */

/**
* | output |
* | --- |
* | "Change" |
**/
const identity_change = /** @type {__ParaglideOptionalMessage<Identity_ChangeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_change", () => /** @type {LocalizedString} */ (`變更`), () => /** @type {LocalizedString} */ (`Change`), () => /** @type {LocalizedString} */ (`Cambiar`), () => /** @type {LocalizedString} */ (`変更`)));
export { identity_change as "identity_change" };

/** @typedef {{}} Identity_Change_HintInputs */

/**
* | output |
* | --- |
* | "The new address receives a verification email; until it is confirmed, sign-in and password recovery on the current address keep working." |
**/
const identity_change_hint = /** @type {__ParaglideOptionalMessage<Identity_Change_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_change_hint", () => /** @type {LocalizedString} */ (`新信箱會收到驗證信；完成驗證前，目前信箱的登入與密碼找回不受影響。`), () => /** @type {LocalizedString} */ (`The new address receives a verification email; until it is confirmed, sign-in and password recovery on the current address keep working.`), () => /** @type {LocalizedString} */ (`La nueva dirección recibirá un correo de verificación; hasta confirmarlo, el acceso y la recuperación de contraseña del correo actual siguen funcionando.`), () => /** @type {LocalizedString} */ (`新しいアドレスに確認メールを送ります。確認が完了するまで、現在のアドレスでのサインインとパスワード復旧は通常どおり使えます。`)));
export { identity_change_hint as "identity_change_hint" };

/** @typedef {{}} Identity_Change_SentInputs */

/**
* | output |
* | --- |
* | "Verification email sent. The change takes effect once the link in the new inbox is opened." |
**/
const identity_change_sent = /** @type {__ParaglideOptionalMessage<Identity_Change_SentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_change_sent", () => /** @type {LocalizedString} */ (`驗證信已寄出，到新信箱點連結才會生效。`), () => /** @type {LocalizedString} */ (`Verification email sent. The change takes effect once the link in the new inbox is opened.`), () => /** @type {LocalizedString} */ (`Correo de verificación enviado. El cambio surte efecto al abrir el enlace en la nueva bandeja.`), () => /** @type {LocalizedString} */ (`確認メールを送信しました。新しい受信箱でリンクを開くと有効になります。`)));
export { identity_change_sent as "identity_change_sent" };

/** @typedef {{}} Identity_Change_SubmitInputs */

/**
* | output |
* | --- |
* | "Send verification email" |
**/
const identity_change_submit = /** @type {__ParaglideOptionalMessage<Identity_Change_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_change_submit", () => /** @type {LocalizedString} */ (`寄送驗證信`), () => /** @type {LocalizedString} */ (`Send verification email`), () => /** @type {LocalizedString} */ (`Enviar correo de verificación`), () => /** @type {LocalizedString} */ (`確認メールを送信`)));
export { identity_change_submit as "identity_change_submit" };

/** @typedef {{}} Identity_Change_TitleInputs */

/**
* | output |
* | --- |
* | "Change sign-in email" |
**/
const identity_change_title = /** @type {__ParaglideOptionalMessage<Identity_Change_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_change_title", () => /** @type {LocalizedString} */ (`變更登入信箱`), () => /** @type {LocalizedString} */ (`Change sign-in email`), () => /** @type {LocalizedString} */ (`Cambiar el correo de acceso`), () => /** @type {LocalizedString} */ (`サインイン用メールアドレスを変更`)));
export { identity_change_title as "identity_change_title" };

/** @typedef {{}} Identity_DescInputs */

/**
* | output |
* | --- |
* | "An account can have several sign-in methods, but at least one must remain. You confirm your identity again before linking or removing one." |
**/
const identity_desc = /** @type {__ParaglideOptionalMessage<Identity_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_desc", () => /** @type {LocalizedString} */ (`一個帳號可以有多種登入方式，但至少保留一種。綁定或解綁之前，要先再驗證一次身分。`), () => /** @type {LocalizedString} */ (`An account can have several sign-in methods, but at least one must remain. You confirm your identity again before linking or removing one.`), () => /** @type {LocalizedString} */ (`Una cuenta puede tener varios métodos de acceso, pero al menos uno debe quedar. Antes de vincular o quitar uno, confirmas tu identidad de nuevo.`), () => /** @type {LocalizedString} */ (`アカウントには複数のサインイン方法を持てますが、少なくとも1つは残す必要があります。紐付けや削除の前に、再度本人確認をします。`)));
export { identity_desc as "identity_desc" };

/** @typedef {{}} Identity_EmailInputs */

/**
* | output |
* | --- |
* | "Email and password" |
**/
const identity_email = /** @type {__ParaglideOptionalMessage<Identity_EmailInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_email", () => /** @type {LocalizedString} */ (`Email 與密碼`), () => /** @type {LocalizedString} */ (`Email and password`), () => /** @type {LocalizedString} */ (`Email y contraseña`), () => /** @type {LocalizedString} */ (`メールとパスワード`)));
export { identity_email as "identity_email" };

/** @typedef {{}} Identity_Email_LabelInputs */

/**
* | output |
* | --- |
* | "Email" |
**/
const identity_email_label = /** @type {__ParaglideOptionalMessage<Identity_Email_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_email_label", () => /** @type {LocalizedString} */ (`Email`), () => /** @type {LocalizedString} */ (`Email`), () => /** @type {LocalizedString} */ (`Email`), () => /** @type {LocalizedString} */ (`Email`)));
export { identity_email_label as "identity_email_label" };

/** @typedef {{}} Identity_Err_GenericInputs */

/**
* | output |
* | --- |
* | "That did not work. Please try again." |
**/
const identity_err_generic = /** @type {__ParaglideOptionalMessage<Identity_Err_GenericInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_err_generic", () => /** @type {LocalizedString} */ (`無法完成這個動作，請再試一次。`), () => /** @type {LocalizedString} */ (`That did not work. Please try again.`), () => /** @type {LocalizedString} */ (`No se pudo completar. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`完了できませんでした。もう一度お試しください。`)));
export { identity_err_generic as "identity_err_generic" };

/** @typedef {{}} Identity_Err_Identity_TakenInputs */

/**
* | output |
* | --- |
* | "That account is already linked to another user." |
**/
const identity_err_identity_taken = /** @type {__ParaglideOptionalMessage<Identity_Err_Identity_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_err_identity_taken", () => /** @type {LocalizedString} */ (`這個帳號已經綁在另一個使用者身上了。`), () => /** @type {LocalizedString} */ (`That account is already linked to another user.`), () => /** @type {LocalizedString} */ (`Esa cuenta ya está vinculada a otro usuario.`), () => /** @type {LocalizedString} */ (`そのアカウントは既に別のユーザーに紐付いています。`)));
export { identity_err_identity_taken as "identity_err_identity_taken" };

/** @typedef {{}} Identity_Err_Provider_Already_LinkedInputs */

/**
* | output |
* | --- |
* | "You have already linked this sign-in method." |
**/
const identity_err_provider_already_linked = /** @type {__ParaglideOptionalMessage<Identity_Err_Provider_Already_LinkedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_err_provider_already_linked", () => /** @type {LocalizedString} */ (`你已經綁定這個登入方式了。`), () => /** @type {LocalizedString} */ (`You have already linked this sign-in method.`), () => /** @type {LocalizedString} */ (`Ya has vinculado este método de acceso.`), () => /** @type {LocalizedString} */ (`このサインイン方法は既に紐付けています。`)));
export { identity_err_provider_already_linked as "identity_err_provider_already_linked" };

/** @typedef {{}} Identity_Err_Reauth_Identity_MismatchInputs */

/**
* | output |
* | --- |
* | "The account you verified with is not the account that is signed in." |
**/
const identity_err_reauth_identity_mismatch = /** @type {__ParaglideOptionalMessage<Identity_Err_Reauth_Identity_MismatchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_err_reauth_identity_mismatch", () => /** @type {LocalizedString} */ (`驗證回來的帳號和目前登入的帳號不同，請再試一次。`), () => /** @type {LocalizedString} */ (`The account you verified with is not the account that is signed in.`), () => /** @type {LocalizedString} */ (`La cuenta con la que te verificaste no es la cuenta actual.`), () => /** @type {LocalizedString} */ (`本人確認で確認されたアカウントが、サインイン中のアカウントと異なります。`)));
export { identity_err_reauth_identity_mismatch as "identity_err_reauth_identity_mismatch" };

/** @typedef {{}} Identity_Err_Reauth_RequiredInputs */

/**
* | output |
* | --- |
* | "Confirm your identity again first." |
**/
const identity_err_reauth_required = /** @type {__ParaglideOptionalMessage<Identity_Err_Reauth_RequiredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_err_reauth_required", () => /** @type {LocalizedString} */ (`請先再驗證一次身分。`), () => /** @type {LocalizedString} */ (`Confirm your identity again first.`), () => /** @type {LocalizedString} */ (`Confirma tu identidad de nuevo primero.`), () => /** @type {LocalizedString} */ (`先に本人確認をもう一度行ってください。`)));
export { identity_err_reauth_required as "identity_err_reauth_required" };

/** @typedef {{}} Identity_Last_Method_HintInputs */

/**
* | output |
* | --- |
* | "This is your only sign-in method right now — at least one must remain." |
**/
const identity_last_method_hint = /** @type {__ParaglideOptionalMessage<Identity_Last_Method_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_last_method_hint", () => /** @type {LocalizedString} */ (`這是你目前唯一的一種登入方式，至少要保留一種。`), () => /** @type {LocalizedString} */ (`This is your only sign-in method right now — at least one must remain.`), () => /** @type {LocalizedString} */ (`Es tu único método de acceso ahora mismo; al menos uno debe quedar.`), () => /** @type {LocalizedString} */ (`これは現在前から1つだけのサインイン方法です。少なくとも1つは残す必要があります。`)));
export { identity_last_method_hint as "identity_last_method_hint" };

/** @typedef {{ date: NonNullable<unknown> }} Identity_Linked_AtInputs */

/**
* | output |
* | --- |
* | "Linked {date}" |
**/
const identity_linked_at = /** @type {__ParaglideMessage<Identity_Linked_AtInputs>} */ (/* @__PURE__ */ __paraglideMessage("identity_linked_at", i => /** @type {LocalizedString} */ (`連結於 ${i?.date}`), i => /** @type {LocalizedString} */ (`Linked ${i?.date}`), i => /** @type {LocalizedString} */ (`Vinculado el ${i?.date}`), i => /** @type {LocalizedString} */ (`${i?.date} に紐付け`)));
export { identity_linked_at as "identity_linked_at" };

/** @typedef {{}} Identity_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading sign-in methods…" |
**/
const identity_loading = /** @type {__ParaglideOptionalMessage<Identity_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_loading", () => /** @type {LocalizedString} */ (`載入登入方式…`), () => /** @type {LocalizedString} */ (`Loading sign-in methods…`), () => /** @type {LocalizedString} */ (`Cargando métodos de acceso…`), () => /** @type {LocalizedString} */ (`サインイン方法を読み込み中…`)));
export { identity_loading as "identity_loading" };

/** @typedef {{}} Identity_Not_LinkedInputs */

/**
* | output |
* | --- |
* | "Not linked" |
**/
const identity_not_linked = /** @type {__ParaglideOptionalMessage<Identity_Not_LinkedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_not_linked", () => /** @type {LocalizedString} */ (`尚未綁定`), () => /** @type {LocalizedString} */ (`Not linked`), () => /** @type {LocalizedString} */ (`Sin vincular`), () => /** @type {LocalizedString} */ (`未紐付け`)));
export { identity_not_linked as "identity_not_linked" };

/** @typedef {{ name: NonNullable<unknown> }} Identity_Notice_LinkedInputs */

/**
* | output |
* | --- |
* | "{name} is linked." |
**/
const identity_notice_linked = /** @type {__ParaglideMessage<Identity_Notice_LinkedInputs>} */ (/* @__PURE__ */ __paraglideMessage("identity_notice_linked", i => /** @type {LocalizedString} */ (`已綁定 ${i?.name}。`), i => /** @type {LocalizedString} */ (`${i?.name} is linked.`), i => /** @type {LocalizedString} */ (`${i?.name} está vinculado.`), i => /** @type {LocalizedString} */ (`${i?.name} を紐付けました。`)));
export { identity_notice_linked as "identity_notice_linked" };

/** @typedef {{}} Identity_Notice_ReauthInputs */

/**
* | output |
* | --- |
* | "Identity confirmed. You can change sign-in methods now." |
**/
const identity_notice_reauth = /** @type {__ParaglideOptionalMessage<Identity_Notice_ReauthInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_notice_reauth", () => /** @type {LocalizedString} */ (`身分再驗證完成，現在可以變更登入方式。`), () => /** @type {LocalizedString} */ (`Identity confirmed. You can change sign-in methods now.`), () => /** @type {LocalizedString} */ (`Identidad confirmada. Ya puedes cambiar los métodos de acceso.`), () => /** @type {LocalizedString} */ (`本人確認が完了しました。サインイン方法を変更できます。`)));
export { identity_notice_reauth as "identity_notice_reauth" };

/** @typedef {{}} Identity_Password_ConfirmInputs */

/**
* | output |
* | --- |
* | "Confirm password" |
**/
const identity_password_confirm = /** @type {__ParaglideOptionalMessage<Identity_Password_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_password_confirm", () => /** @type {LocalizedString} */ (`確認密碼`), () => /** @type {LocalizedString} */ (`Confirm password`), () => /** @type {LocalizedString} */ (`Confirmar contraseña`), () => /** @type {LocalizedString} */ (`パスワード（確認）`)));
export { identity_password_confirm as "identity_password_confirm" };

/** @typedef {{}} Identity_Password_LabelInputs */

/**
* | output |
* | --- |
* | "Password" |
**/
const identity_password_label = /** @type {__ParaglideOptionalMessage<Identity_Password_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_password_label", () => /** @type {LocalizedString} */ (`密碼`), () => /** @type {LocalizedString} */ (`Password`), () => /** @type {LocalizedString} */ (`Contraseña`), () => /** @type {LocalizedString} */ (`パスワード`)));
export { identity_password_label as "identity_password_label" };

/** @typedef {{}} Identity_Password_MismatchInputs */

/**
* | output |
* | --- |
* | "The two passwords do not match." |
**/
const identity_password_mismatch = /** @type {__ParaglideOptionalMessage<Identity_Password_MismatchInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_password_mismatch", () => /** @type {LocalizedString} */ (`兩次輸入的密碼不同。`), () => /** @type {LocalizedString} */ (`The two passwords do not match.`), () => /** @type {LocalizedString} */ (`Las dos contraseñas no coinciden.`), () => /** @type {LocalizedString} */ (`2つのパスワードが一致しません。`)));
export { identity_password_mismatch as "identity_password_mismatch" };

/** @typedef {{}} Identity_Pending_CancelInputs */

/**
* | output |
* | --- |
* | "Cancel change" |
**/
const identity_pending_cancel = /** @type {__ParaglideOptionalMessage<Identity_Pending_CancelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_pending_cancel", () => /** @type {LocalizedString} */ (`取消變更`), () => /** @type {LocalizedString} */ (`Cancel change`), () => /** @type {LocalizedString} */ (`Cancelar cambio`), () => /** @type {LocalizedString} */ (`変更を取り消す`)));
export { identity_pending_cancel as "identity_pending_cancel" };

/** @typedef {{ email: NonNullable<unknown> }} Identity_Pending_HintInputs */

/**
* | output |
* | --- |
* | "The new address {email} is not verified yet; the current address keeps working until then." |
**/
const identity_pending_hint = /** @type {__ParaglideMessage<Identity_Pending_HintInputs>} */ (/* @__PURE__ */ __paraglideMessage("identity_pending_hint", i => /** @type {LocalizedString} */ (`新信箱 ${i?.email} 尚未驗證；生效前目前信箱照常可用。`), i => /** @type {LocalizedString} */ (`The new address ${i?.email} is not verified yet; the current address keeps working until then.`), i => /** @type {LocalizedString} */ (`La nueva dirección ${i?.email} aún no está verificada; la actual sigue funcionando hasta entonces.`), i => /** @type {LocalizedString} */ (`新しいアドレス ${i?.email} はまだ検証されていません。有効になるまで現在のアドレスは引き続き使えます。`)));
export { identity_pending_hint as "identity_pending_hint" };

/** @typedef {{}} Identity_Pending_TitleInputs */

/**
* | output |
* | --- |
* | "Email change pending" |
**/
const identity_pending_title = /** @type {__ParaglideOptionalMessage<Identity_Pending_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_pending_title", () => /** @type {LocalizedString} */ (`信箱變更待驗證`), () => /** @type {LocalizedString} */ (`Email change pending`), () => /** @type {LocalizedString} */ (`Cambio de correo pendiente`), () => /** @type {LocalizedString} */ (`メール変更の承認待ち`)));
export { identity_pending_title as "identity_pending_title" };

/** @typedef {{}} Identity_Reauth_DescInputs */

/**
* | output |
* | --- |
* | "Before changing a sign-in method, confirm it is you with your current password or a linked SSO provider (valid for 10 minutes)." |
**/
const identity_reauth_desc = /** @type {__ParaglideOptionalMessage<Identity_Reauth_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_reauth_desc", () => /** @type {LocalizedString} */ (`變更登入方式前，請先用目前的密碼或已綁定的 SSO 再驗證一次（10 分鐘內有效）。`), () => /** @type {LocalizedString} */ (`Before changing a sign-in method, confirm it is you with your current password or a linked SSO provider (valid for 10 minutes).`), () => /** @type {LocalizedString} */ (`Antes de cambiar un método de acceso, confirma que eres tú con tu contraseña actual o un proveedor SSO vinculado (válido 10 minutos).`), () => /** @type {LocalizedString} */ (`サインイン方法を変更する前に、現在のパスワードまたは紐付け済みの SSO で本人確認してください（10分間有効）。`)));
export { identity_reauth_desc as "identity_reauth_desc" };

/** @typedef {{}} Identity_Reauth_FirstInputs */

/**
* | output |
* | --- |
* | "Confirm your identity first" |
**/
const identity_reauth_first = /** @type {__ParaglideOptionalMessage<Identity_Reauth_FirstInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_reauth_first", () => /** @type {LocalizedString} */ (`請先完成身分再驗證`), () => /** @type {LocalizedString} */ (`Confirm your identity first`), () => /** @type {LocalizedString} */ (`Confirma tu identidad primero`), () => /** @type {LocalizedString} */ (`先に本人確認してください`)));
export { identity_reauth_first as "identity_reauth_first" };

/** @typedef {{}} Identity_Reauth_PasswordInputs */

/**
* | output |
* | --- |
* | "Current password" |
**/
const identity_reauth_password = /** @type {__ParaglideOptionalMessage<Identity_Reauth_PasswordInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_reauth_password", () => /** @type {LocalizedString} */ (`目前密碼`), () => /** @type {LocalizedString} */ (`Current password`), () => /** @type {LocalizedString} */ (`Contraseña actual`), () => /** @type {LocalizedString} */ (`現在のパスワード`)));
export { identity_reauth_password as "identity_reauth_password" };

/** @typedef {{ name: NonNullable<unknown> }} Identity_Reauth_SsoInputs */

/**
* | output |
* | --- |
* | "Confirm with {name}" |
**/
const identity_reauth_sso = /** @type {__ParaglideMessage<Identity_Reauth_SsoInputs>} */ (/* @__PURE__ */ __paraglideMessage("identity_reauth_sso", i => /** @type {LocalizedString} */ (`用 ${i?.name} 驗證`), i => /** @type {LocalizedString} */ (`Confirm with ${i?.name}`), i => /** @type {LocalizedString} */ (`Confirmar con ${i?.name}`), i => /** @type {LocalizedString} */ (`${i?.name} で確認`)));
export { identity_reauth_sso as "identity_reauth_sso" };

/** @typedef {{}} Identity_Reauth_SubmitInputs */

/**
* | output |
* | --- |
* | "Confirm" |
**/
const identity_reauth_submit = /** @type {__ParaglideOptionalMessage<Identity_Reauth_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_reauth_submit", () => /** @type {LocalizedString} */ (`驗證`), () => /** @type {LocalizedString} */ (`Confirm`), () => /** @type {LocalizedString} */ (`Confirmar`), () => /** @type {LocalizedString} */ (`確認`)));
export { identity_reauth_submit as "identity_reauth_submit" };

/** @typedef {{}} Identity_Reauth_TitleInputs */

/**
* | output |
* | --- |
* | "Confirm your identity" |
**/
const identity_reauth_title = /** @type {__ParaglideOptionalMessage<Identity_Reauth_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_reauth_title", () => /** @type {LocalizedString} */ (`再次驗證身分`), () => /** @type {LocalizedString} */ (`Confirm your identity`), () => /** @type {LocalizedString} */ (`Confirma tu identidad`), () => /** @type {LocalizedString} */ (`本人確認`)));
export { identity_reauth_title as "identity_reauth_title" };

/** @typedef {{ time: NonNullable<unknown> }} Identity_Reauth_UntilInputs */

/**
* | output |
* | --- |
* | "Confirmed; you can change sign-in methods until {time}." |
**/
const identity_reauth_until = /** @type {__ParaglideMessage<Identity_Reauth_UntilInputs>} */ (/* @__PURE__ */ __paraglideMessage("identity_reauth_until", i => /** @type {LocalizedString} */ (`已通過驗證，${i?.time} 前可以變更登入方式。`), i => /** @type {LocalizedString} */ (`Confirmed; you can change sign-in methods until ${i?.time}.`), i => /** @type {LocalizedString} */ (`Confirmado; puedes cambiar los métodos de acceso hasta ${i?.time}.`), i => /** @type {LocalizedString} */ (`確認済み。${i?.time} までサインイン方法を変更できます。`)));
export { identity_reauth_until as "identity_reauth_until" };

/** @typedef {{}} Identity_TitleInputs */

/**
* | output |
* | --- |
* | "Sign-in methods" |
**/
const identity_title = /** @type {__ParaglideOptionalMessage<Identity_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_title", () => /** @type {LocalizedString} */ (`登入方式`), () => /** @type {LocalizedString} */ (`Sign-in methods`), () => /** @type {LocalizedString} */ (`Métodos de acceso`), () => /** @type {LocalizedString} */ (`サインイン方法`)));
export { identity_title as "identity_title" };

/** @typedef {{}} Identity_UnbindInputs */

/**
* | output |
* | --- |
* | "Remove" |
**/
const identity_unbind = /** @type {__ParaglideOptionalMessage<Identity_UnbindInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_unbind", () => /** @type {LocalizedString} */ (`解除綁定`), () => /** @type {LocalizedString} */ (`Remove`), () => /** @type {LocalizedString} */ (`Quitar`), () => /** @type {LocalizedString} */ (`解除`)));
export { identity_unbind as "identity_unbind" };

/** @typedef {{}} Identity_Unbind_Confirm_MessageInputs */

/**
* | output |
* | --- |
* | "You will no longer be able to sign in this way. If it is your last sign-in method, the request is refused." |
**/
const identity_unbind_confirm_message = /** @type {__ParaglideOptionalMessage<Identity_Unbind_Confirm_MessageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_unbind_confirm_message", () => /** @type {LocalizedString} */ (`解除後就不能再用這個方式登入；如果這是你最後一種登入方式，系統會拒絕。`), () => /** @type {LocalizedString} */ (`You will no longer be able to sign in this way. If it is your last sign-in method, the request is refused.`), () => /** @type {LocalizedString} */ (`Ya no podrás iniciar sesión de esta forma. Si es tu último método de acceso, la solicitud se rechaza.`), () => /** @type {LocalizedString} */ (`この方法ではサインインできなくなります。最後のサインイン方法の場合、要求は拒否されます。`)));
export { identity_unbind_confirm_message as "identity_unbind_confirm_message" };

/** @typedef {{ name: NonNullable<unknown> }} Identity_Unbind_Confirm_TitleInputs */

/**
* | output |
* | --- |
* | "Remove {name}?" |
**/
const identity_unbind_confirm_title = /** @type {__ParaglideMessage<Identity_Unbind_Confirm_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("identity_unbind_confirm_title", i => /** @type {LocalizedString} */ (`解除綁定「${i?.name}」？`), i => /** @type {LocalizedString} */ (`Remove ${i?.name}?`), i => /** @type {LocalizedString} */ (`¿Quitar ${i?.name}?`), i => /** @type {LocalizedString} */ (`${i?.name} を解除しますか？`)));
export { identity_unbind_confirm_title as "identity_unbind_confirm_title" };

/** @typedef {{}} Identity_UnverifiedInputs */

/**
* | output |
* | --- |
* | "Not verified" |
**/
const identity_unverified = /** @type {__ParaglideOptionalMessage<Identity_UnverifiedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_unverified", () => /** @type {LocalizedString} */ (`尚未驗證`), () => /** @type {LocalizedString} */ (`Not verified`), () => /** @type {LocalizedString} */ (`Sin verificar`), () => /** @type {LocalizedString} */ (`未検証`)));
export { identity_unverified as "identity_unverified" };

/** @typedef {{}} Identity_VerifiedInputs */

/**
* | output |
* | --- |
* | "Verified" |
**/
const identity_verified = /** @type {__ParaglideOptionalMessage<Identity_VerifiedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_verified", () => /** @type {LocalizedString} */ (`已驗證`), () => /** @type {LocalizedString} */ (`Verified`), () => /** @type {LocalizedString} */ (`Verificado`), () => /** @type {LocalizedString} */ (`検証済み`)));
export { identity_verified as "identity_verified" };