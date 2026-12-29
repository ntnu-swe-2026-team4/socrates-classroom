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

/** @typedef {{}} Invite_EyebrowInputs */

/**
* | output |
* | --- |
* | "Activity invite" |
**/
const invite_eyebrow = /** @type {__ParaglideOptionalMessage<Invite_EyebrowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("invite_eyebrow", () => /** @type {LocalizedString} */ (`活動邀請`), () => /** @type {LocalizedString} */ (`Activity invite`), () => /** @type {LocalizedString} */ (`Invitación a la actividad`), () => /** @type {LocalizedString} */ (`アクティビティの招待`)));
export { invite_eyebrow as "invite_eyebrow" };

/** @typedef {{}} Invite_Finished_HintInputs */

/**
* | output |
* | --- |
* | "The activity is over, so you can no longer join." |
**/
const invite_finished_hint = /** @type {__ParaglideOptionalMessage<Invite_Finished_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("invite_finished_hint", () => /** @type {LocalizedString} */ (`這個活動已經結束，無法再加入。`), () => /** @type {LocalizedString} */ (`The activity is over, so you can no longer join.`), () => /** @type {LocalizedString} */ (`La actividad terminó, así que ya no puedes unirte.`), () => /** @type {LocalizedString} */ (`アクティビティは終了したため、参加できません。`)));
export { invite_finished_hint as "invite_finished_hint" };

/** @typedef {{}} Invite_Finished_TitleInputs */

/**
* | output |
* | --- |
* | "This activity has ended" |
**/
const invite_finished_title = /** @type {__ParaglideOptionalMessage<Invite_Finished_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("invite_finished_title", () => /** @type {LocalizedString} */ (`活動已結束`), () => /** @type {LocalizedString} */ (`This activity has ended`), () => /** @type {LocalizedString} */ (`Esta actividad ha terminado`), () => /** @type {LocalizedString} */ (`このアクティビティは終了しました`)));
export { invite_finished_title as "invite_finished_title" };

/** @typedef {{}} Invite_InvalidInputs */

/**
* | output |
* | --- |
* | "This activity invite link is invalid or no longer active." |
**/
const invite_invalid = /** @type {__ParaglideOptionalMessage<Invite_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("invite_invalid", () => /** @type {LocalizedString} */ (`這個活動邀請連結無效或已失效。`), () => /** @type {LocalizedString} */ (`This activity invite link is invalid or no longer active.`), () => /** @type {LocalizedString} */ (`Este enlace de invitación a la actividad no es válido o ya no está activo.`), () => /** @type {LocalizedString} */ (`このアクティビティの招待リンクは無効か、すでに無効になっています。`)));
export { invite_invalid as "invite_invalid" };

/** @typedef {{ name: NonNullable<unknown> }} Join_AsInputs */

/**
* | output |
* | --- |
* | "You'll join as “{name}”" |
**/
const join_as = /** @type {__ParaglideMessage<Join_AsInputs>} */ (/* @__PURE__ */ __paraglideMessage("join_as", i => /** @type {LocalizedString} */ (`將以「${i?.name}」的身分加入`), i => /** @type {LocalizedString} */ (`You'll join as “${i?.name}”`), i => /** @type {LocalizedString} */ (`Te unirás como «${i?.name}»`), i => /** @type {LocalizedString} */ (`「${i?.name}」として参加します`)));
export { join_as as "join_as" };

/** @typedef {{}} Join_ChooseInputs */

/**
* | output |
* | --- |
* | "How do you want to join this classroom?" |
**/
const join_choose = /** @type {__ParaglideOptionalMessage<Join_ChooseInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_choose", () => /** @type {LocalizedString} */ (`要用哪個身分加入這間教室？`), () => /** @type {LocalizedString} */ (`How do you want to join this classroom?`), () => /** @type {LocalizedString} */ (`¿Cómo quieres unirte a esta aula?`), () => /** @type {LocalizedString} */ (`この教室にどの身分で参加しますか？`)));
export { join_choose as "join_choose" };

/** @typedef {{}} Join_Choose_AgainInputs */

/**
* | output |
* | --- |
* | "Choose again" |
**/
const join_choose_again = /** @type {__ParaglideOptionalMessage<Join_Choose_AgainInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_choose_again", () => /** @type {LocalizedString} */ (`重新選擇身分`), () => /** @type {LocalizedString} */ (`Choose again`), () => /** @type {LocalizedString} */ (`Elegir de nuevo`), () => /** @type {LocalizedString} */ (`身分を選び直す`)));
export { join_choose_again as "join_choose_again" };

/** @typedef {{}} Join_Code_GoInputs */

/**
* | output |
* | --- |
* | "Join classroom" |
**/
const join_code_go = /** @type {__ParaglideOptionalMessage<Join_Code_GoInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_code_go", () => /** @type {LocalizedString} */ (`進入教室`), () => /** @type {LocalizedString} */ (`Join classroom`), () => /** @type {LocalizedString} */ (`Unirse a la clase`), () => /** @type {LocalizedString} */ (`教室に参加`)));
export { join_code_go as "join_code_go" };

/** @typedef {{}} Join_Code_LabelInputs */

/**
* | output |
* | --- |
* | "Enter your invite code" |
**/
const join_code_label = /** @type {__ParaglideOptionalMessage<Join_Code_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_code_label", () => /** @type {LocalizedString} */ (`輸入邀請碼`), () => /** @type {LocalizedString} */ (`Enter your invite code`), () => /** @type {LocalizedString} */ (`Introduce tu código de invitación`), () => /** @type {LocalizedString} */ (`招待コードを入力`)));
export { join_code_label as "join_code_label" };

/** @typedef {{}} Join_Code_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Invite code" |
**/
const join_code_placeholder = /** @type {__ParaglideOptionalMessage<Join_Code_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_code_placeholder", () => /** @type {LocalizedString} */ (`邀請碼`), () => /** @type {LocalizedString} */ (`Invite code`), () => /** @type {LocalizedString} */ (`Código de invitación`), () => /** @type {LocalizedString} */ (`招待コード`)));
export { join_code_placeholder as "join_code_placeholder" };

/** @typedef {{}} Join_Err_FinishedInputs */

/**
* | output |
* | --- |
* | "This classroom’s activity has ended and can no longer be joined." |
**/
const join_err_finished = /** @type {__ParaglideOptionalMessage<Join_Err_FinishedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_err_finished", () => /** @type {LocalizedString} */ (`這間教室的活動已結束，無法再加入。`), () => /** @type {LocalizedString} */ (`This classroom’s activity has ended and can no longer be joined.`), () => /** @type {LocalizedString} */ (`La actividad de esta clase ya terminó y no se puede unir.`), () => /** @type {LocalizedString} */ (`この教室のアクティビティは終了したため、参加できません。`)));
export { join_err_finished as "join_err_finished" };

/** @typedef {{}} Join_Err_Name_TakenInputs */

/**
* | output |
* | --- |
* | "That name is already taken — pick another and join again." |
**/
const join_err_name_taken = /** @type {__ParaglideOptionalMessage<Join_Err_Name_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_err_name_taken", () => /** @type {LocalizedString} */ (`這個名字已被使用，換一個名字再加入。`), () => /** @type {LocalizedString} */ (`That name is already taken — pick another and join again.`), () => /** @type {LocalizedString} */ (`Ese nombre ya está en uso — elige otro y vuelve a unirte.`), () => /** @type {LocalizedString} */ (`その名前は既に使われています——別の名前を選んで再度参加してください。`)));
export { join_err_name_taken as "join_err_name_taken" };

/** @typedef {{}} Join_Err_Name_Taken_AccountInputs */

/**
* | output |
* | --- |
* | "Your account name is already taken in this classroom — switch accounts or contact your teacher." |
**/
const join_err_name_taken_account = /** @type {__ParaglideOptionalMessage<Join_Err_Name_Taken_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_err_name_taken_account", () => /** @type {LocalizedString} */ (`你的帳號名字已在此班級被使用——請切換帳號或聯絡老師。`), () => /** @type {LocalizedString} */ (`Your account name is already taken in this classroom — switch accounts or contact your teacher.`), () => /** @type {LocalizedString} */ (`El nombre de tu cuenta ya está en uso en esta clase — cambia de cuenta o avisa al profesor.`), () => /** @type {LocalizedString} */ (`あなたのアカウント名はこの教室で既に使われています——アカウントを切り替えるか教師に連絡してください。`)));
export { join_err_name_taken_account as "join_err_name_taken_account" };

/** @typedef {{}} Join_FailedInputs */

/**
* | output |
* | --- |
* | "Failed to join. Please try again later." |
**/
const join_failed = /** @type {__ParaglideOptionalMessage<Join_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_failed", () => /** @type {LocalizedString} */ (`加入失敗，請稍後再試。`), () => /** @type {LocalizedString} */ (`Failed to join. Please try again later.`), () => /** @type {LocalizedString} */ (`No se pudo unir. Inténtalo más tarde.`), () => /** @type {LocalizedString} */ (`参加できませんでした。後ほどお試しください。`)));
export { join_failed as "join_failed" };

/** @typedef {{}} Join_InvalidInputs */

/**
* | output |
* | --- |
* | "Invalid or expired join code" |
**/
const join_invalid = /** @type {__ParaglideOptionalMessage<Join_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_invalid", () => /** @type {LocalizedString} */ (`邀請碼無效或已過期`), () => /** @type {LocalizedString} */ (`Invalid or expired join code`), () => /** @type {LocalizedString} */ (`Código inválido o caducado`), () => /** @type {LocalizedString} */ (`招待コードが無効か、有効期限が切れています`)));
export { join_invalid as "join_invalid" };

/** @typedef {{}} Join_Multiple_ActivitiesInputs */

/**
* | output |
* | --- |
* | "This classroom has several live activities. Join the classroom, then pick which activity to enter from the classroom page." |
**/
const join_multiple_activities = /** @type {__ParaglideOptionalMessage<Join_Multiple_ActivitiesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_multiple_activities", () => /** @type {LocalizedString} */ (`這間教室有多場進行中的活動。加入教室後，再從教室頁選擇要進入的活動。`), () => /** @type {LocalizedString} */ (`This classroom has several live activities. Join the classroom, then pick which activity to enter from the classroom page.`), () => /** @type {LocalizedString} */ (`Esta aula tiene varias actividades en directo. Únete al aula y elige en su página a qué actividad entrar.`), () => /** @type {LocalizedString} */ (`このクラスルームでは複数のライブ アクティビティが進行中です。クラスルームに参加してから、クラスルーム ページで入るアクティビティを選びます。`)));
export { join_multiple_activities as "join_multiple_activities" };

/** @typedef {{}} Join_Name_LabelInputs */

/**
* | output |
* | --- |
* | "Your name" |
**/
const join_name_label = /** @type {__ParaglideOptionalMessage<Join_Name_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_name_label", () => /** @type {LocalizedString} */ (`你的名字`), () => /** @type {LocalizedString} */ (`Your name`), () => /** @type {LocalizedString} */ (`Tu nombre`), () => /** @type {LocalizedString} */ (`あなたの名前`)));
export { join_name_label as "join_name_label" };

/** @typedef {{}} Join_Name_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Shown to your teacher" |
**/
const join_name_placeholder = /** @type {__ParaglideOptionalMessage<Join_Name_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_name_placeholder", () => /** @type {LocalizedString} */ (`課堂中顯示給老師看`), () => /** @type {LocalizedString} */ (`Shown to your teacher`), () => /** @type {LocalizedString} */ (`Visible para tu docente`), () => /** @type {LocalizedString} */ (`教師に表示されます`)));
export { join_name_placeholder as "join_name_placeholder" };

/** @typedef {{}} Join_No_ActivityInputs */

/**
* | output |
* | --- |
* | "There is no live activity in progress yet. Signed-in students can join the classroom now; guests can enter once a teacher starts an activity." |
**/
const join_no_activity = /** @type {__ParaglideOptionalMessage<Join_No_ActivityInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_no_activity", () => /** @type {LocalizedString} */ (`目前沒有進行中的活動。已登入的學生可以先加入教室，訪客請等老師開始活動後再進入。`), () => /** @type {LocalizedString} */ (`There is no live activity in progress yet. Signed-in students can join the classroom now; guests can enter once a teacher starts an activity.`), () => /** @type {LocalizedString} */ (`Aún no hay ninguna actividad en directo en curso. Los estudiantes con sesión iniciada pueden unirse al aula ahora; los invitados entran cuando el profesor inicie una actividad.`), () => /** @type {LocalizedString} */ (`現在進行中のライブ アクティビティはありません。ログイン済みの学生は今すぐクラスルームに参加できます。ゲストは先生がアクティビティを開始してから入室できます。`)));
export { join_no_activity as "join_no_activity" };

/** @typedef {{}} Join_Option_AccountInputs */

/**
* | output |
* | --- |
* | "Use my account" |
**/
const join_option_account = /** @type {__ParaglideOptionalMessage<Join_Option_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_option_account", () => /** @type {LocalizedString} */ (`使用我的帳號`), () => /** @type {LocalizedString} */ (`Use my account`), () => /** @type {LocalizedString} */ (`Usar mi cuenta`), () => /** @type {LocalizedString} */ (`自分のアカウントを使う`)));
export { join_option_account as "join_option_account" };

/** @typedef {{}} Join_Option_Account_HintInputs */

/**
* | output |
* | --- |
* | "Sign in or register (email or Google) — your history stays with your account" |
**/
const join_option_account_hint = /** @type {__ParaglideOptionalMessage<Join_Option_Account_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_option_account_hint", () => /** @type {LocalizedString} */ (`登入或註冊（Email 或 Google），紀錄跟著帳號走`), () => /** @type {LocalizedString} */ (`Sign in or register (email or Google) — your history stays with your account`), () => /** @type {LocalizedString} */ (`Inicia sesión o regístrate (correo o Google); tu historial queda en tu cuenta`), () => /** @type {LocalizedString} */ (`サインインまたは登録（メールか Google）——履歴はアカウントに紐付きます`)));
export { join_option_account_hint as "join_option_account_hint" };

/** @typedef {{}} Join_Option_GuestInputs */

/**
* | output |
* | --- |
* | "Join as a guest" |
**/
const join_option_guest = /** @type {__ParaglideOptionalMessage<Join_Option_GuestInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_option_guest", () => /** @type {LocalizedString} */ (`以訪客身分加入`), () => /** @type {LocalizedString} */ (`Join as a guest`), () => /** @type {LocalizedString} */ (`Unirme como invitado`), () => /** @type {LocalizedString} */ (`ゲストとして参加`)));
export { join_option_guest as "join_option_guest" };

/** @typedef {{}} Join_Option_Guest_HintInputs */

/**
* | output |
* | --- |
* | "Join just this activity, no sign-up. Expires 24 hours after the activity ends." |
**/
const join_option_guest_hint = /** @type {__ParaglideOptionalMessage<Join_Option_Guest_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("join_option_guest_hint", () => /** @type {LocalizedString} */ (`只參加這一場活動，不需註冊；活動結束 24 小時後失效。`), () => /** @type {LocalizedString} */ (`Join just this activity, no sign-up. Expires 24 hours after the activity ends.`), () => /** @type {LocalizedString} */ (`Solo esta actividad, sin registro. Caduca 24 horas después de que termine.`), () => /** @type {LocalizedString} */ (`このアクティビティのみ参加。登録は不要で、アクティビティ終了から24時間後に無効になります。`)));
export { join_option_guest_hint as "join_option_guest_hint" };