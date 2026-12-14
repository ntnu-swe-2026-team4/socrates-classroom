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

/** @typedef {{}} Notify_EmptyInputs */

/**
* | output |
* | --- |
* | "No notices yet." |
**/
const notify_empty = /** @type {__ParaglideOptionalMessage<Notify_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("notify_empty", () => /** @type {LocalizedString} */ (`目前沒有通知。`), () => /** @type {LocalizedString} */ (`No notices yet.`), () => /** @type {LocalizedString} */ (`Aún no hay avisos.`), () => /** @type {LocalizedString} */ (`通知はまだありません。`)));
export { notify_empty as "notify_empty" };

/** @typedef {{}} Notify_Field_BodyInputs */

/**
* | output |
* | --- |
* | "Message (optional)" |
**/
const notify_field_body = /** @type {__ParaglideOptionalMessage<Notify_Field_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("notify_field_body", () => /** @type {LocalizedString} */ (`內容（選填）`), () => /** @type {LocalizedString} */ (`Message (optional)`), () => /** @type {LocalizedString} */ (`Mensaje (opcional)`), () => /** @type {LocalizedString} */ (`本文（任意）`)));
export { notify_field_body as "notify_field_body" };

/** @typedef {{}} Notify_Field_TitleInputs */

/**
* | output |
* | --- |
* | "Title" |
**/
const notify_field_title = /** @type {__ParaglideOptionalMessage<Notify_Field_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("notify_field_title", () => /** @type {LocalizedString} */ (`標題`), () => /** @type {LocalizedString} */ (`Title`), () => /** @type {LocalizedString} */ (`Título`), () => /** @type {LocalizedString} */ (`タイトル`)));
export { notify_field_title as "notify_field_title" };

/** @typedef {{}} Notify_SendInputs */

/**
* | output |
* | --- |
* | "Send notice" |
**/
const notify_send = /** @type {__ParaglideOptionalMessage<Notify_SendInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("notify_send", () => /** @type {LocalizedString} */ (`發送通知`), () => /** @type {LocalizedString} */ (`Send notice`), () => /** @type {LocalizedString} */ (`Enviar aviso`), () => /** @type {LocalizedString} */ (`通知を送信`)));
export { notify_send as "notify_send" };

/** @typedef {{}} Notify_TitleInputs */

/**
* | output |
* | --- |
* | "System notices" |
**/
const notify_title = /** @type {__ParaglideOptionalMessage<Notify_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("notify_title", () => /** @type {LocalizedString} */ (`系統通知`), () => /** @type {LocalizedString} */ (`System notices`), () => /** @type {LocalizedString} */ (`Avisos del sistema`), () => /** @type {LocalizedString} */ (`システム通知`)));
export { notify_title as "notify_title" };

/** @typedef {{}} Panel_CollapseInputs */

/**
* | output |
* | --- |
* | "Collapse panel" |
**/
const panel_collapse = /** @type {__ParaglideOptionalMessage<Panel_CollapseInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("panel_collapse", () => /** @type {LocalizedString} */ (`收合側欄`), () => /** @type {LocalizedString} */ (`Collapse panel`), () => /** @type {LocalizedString} */ (`Contraer panel`), () => /** @type {LocalizedString} */ (`パネルを折りたたむ`)));
export { panel_collapse as "panel_collapse" };

/** @typedef {{}} Panel_ExpandInputs */

/**
* | output |
* | --- |
* | "Expand panel" |
**/
const panel_expand = /** @type {__ParaglideOptionalMessage<Panel_ExpandInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("panel_expand", () => /** @type {LocalizedString} */ (`展開側欄`), () => /** @type {LocalizedString} */ (`Expand panel`), () => /** @type {LocalizedString} */ (`Expandir panel`), () => /** @type {LocalizedString} */ (`パネルを広げる`)));
export { panel_expand as "panel_expand" };

/** @typedef {{}} Password_ChangedInputs */

/**
* | output |
* | --- |
* | "Password updated." |
**/
const password_changed = /** @type {__ParaglideOptionalMessage<Password_ChangedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("password_changed", () => /** @type {LocalizedString} */ (`密碼已更新。`), () => /** @type {LocalizedString} */ (`Password updated.`), () => /** @type {LocalizedString} */ (`Contraseña actualizada.`), () => /** @type {LocalizedString} */ (`パスワードを更新しました。`)));
export { password_changed as "password_changed" };

/** @typedef {{}} Password_CurrentInputs */

/**
* | output |
* | --- |
* | "Old password" |
**/
const password_current = /** @type {__ParaglideOptionalMessage<Password_CurrentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("password_current", () => /** @type {LocalizedString} */ (`原密碼`), () => /** @type {LocalizedString} */ (`Old password`), () => /** @type {LocalizedString} */ (`Contraseña anterior`), () => /** @type {LocalizedString} */ (`現在のパスワード`)));
export { password_current as "password_current" };

/** @typedef {{}} Password_DescInputs */

/**
* | output |
* | --- |
* | "Changing the password signs out every other device; this one stays signed in." |
**/
const password_desc = /** @type {__ParaglideOptionalMessage<Password_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("password_desc", () => /** @type {LocalizedString} */ (`變更密碼後，其他裝置會全部登出，這台裝置保持登入。`), () => /** @type {LocalizedString} */ (`Changing the password signs out every other device; this one stays signed in.`), () => /** @type {LocalizedString} */ (`Al cambiar la contraseña se cierran las sesiones de los demás dispositivos; este sigue conectado.`), () => /** @type {LocalizedString} */ (`パスワードを変更すると他のすべての端末でサインアウトされます。この端末はサインイン状態を保ちます。`)));
export { password_desc as "password_desc" };

/** @typedef {{}} Password_Err_CurrentInputs */

/**
* | output |
* | --- |
* | "The current password is not correct." |
**/
const password_err_current = /** @type {__ParaglideOptionalMessage<Password_Err_CurrentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("password_err_current", () => /** @type {LocalizedString} */ (`目前密碼不正確。`), () => /** @type {LocalizedString} */ (`The current password is not correct.`), () => /** @type {LocalizedString} */ (`La contraseña actual no es correcta.`), () => /** @type {LocalizedString} */ (`現在のパスワードが正しくありません。`)));
export { password_err_current as "password_err_current" };

/** @typedef {{}} Password_HideInputs */

/**
* | output |
* | --- |
* | "Hide" |
**/
const password_hide = /** @type {__ParaglideOptionalMessage<Password_HideInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("password_hide", () => /** @type {LocalizedString} */ (`隱藏`), () => /** @type {LocalizedString} */ (`Hide`), () => /** @type {LocalizedString} */ (`Ocultar`), () => /** @type {LocalizedString} */ (`隠す`)));
export { password_hide as "password_hide" };

/** @typedef {{}} Password_NewInputs */

/**
* | output |
* | --- |
* | "New password" |
**/
const password_new = /** @type {__ParaglideOptionalMessage<Password_NewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("password_new", () => /** @type {LocalizedString} */ (`新密碼`), () => /** @type {LocalizedString} */ (`New password`), () => /** @type {LocalizedString} */ (`Nueva contraseña`), () => /** @type {LocalizedString} */ (`新しいパスワード`)));
export { password_new as "password_new" };

/** @typedef {{}} Password_ShowInputs */

/**
* | output |
* | --- |
* | "Show" |
**/
const password_show = /** @type {__ParaglideOptionalMessage<Password_ShowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("password_show", () => /** @type {LocalizedString} */ (`顯示`), () => /** @type {LocalizedString} */ (`Show`), () => /** @type {LocalizedString} */ (`Mostrar`), () => /** @type {LocalizedString} */ (`表示`)));
export { password_show as "password_show" };

/** @typedef {{}} Password_TitleInputs */

/**
* | output |
* | --- |
* | "Password" |
**/
const password_title = /** @type {__ParaglideOptionalMessage<Password_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("password_title", () => /** @type {LocalizedString} */ (`密碼`), () => /** @type {LocalizedString} */ (`Password`), () => /** @type {LocalizedString} */ (`Contraseña`), () => /** @type {LocalizedString} */ (`パスワード`)));
export { password_title as "password_title" };

/** @typedef {{}} Profile_AvatarInputs */

/**
* | output |
* | --- |
* | "Background colour" |
**/
const profile_avatar = /** @type {__ParaglideOptionalMessage<Profile_AvatarInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar", () => /** @type {LocalizedString} */ (`頭像底色`), () => /** @type {LocalizedString} */ (`Background colour`), () => /** @type {LocalizedString} */ (`Color de fondo`), () => /** @type {LocalizedString} */ (`背景色`)));
export { profile_avatar as "profile_avatar" };

/** @typedef {{}} Profile_Avatar_ApplyInputs */

/**
* | output |
* | --- |
* | "Apply crop" |
**/
const profile_avatar_apply = /** @type {__ParaglideOptionalMessage<Profile_Avatar_ApplyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_apply", () => /** @type {LocalizedString} */ (`套用裁切`), () => /** @type {LocalizedString} */ (`Apply crop`), () => /** @type {LocalizedString} */ (`Aplicar recorte`), () => /** @type {LocalizedString} */ (`切り抜きを適用`)));
export { profile_avatar_apply as "profile_avatar_apply" };

/** @typedef {{}} Profile_Avatar_DiscardInputs */

/**
* | output |
* | --- |
* | "Discard image" |
**/
const profile_avatar_discard = /** @type {__ParaglideOptionalMessage<Profile_Avatar_DiscardInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_discard", () => /** @type {LocalizedString} */ (`捨棄圖片`), () => /** @type {LocalizedString} */ (`Discard image`), () => /** @type {LocalizedString} */ (`Descartar imagen`), () => /** @type {LocalizedString} */ (`画像を破棄`)));
export { profile_avatar_discard as "profile_avatar_discard" };

/** @typedef {{}} Profile_Avatar_ErrorInputs */

/**
* | output |
* | --- |
* | "This image could not be read. Try another one." |
**/
const profile_avatar_error = /** @type {__ParaglideOptionalMessage<Profile_Avatar_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_error", () => /** @type {LocalizedString} */ (`無法讀取這張圖片，請換一張試試。`), () => /** @type {LocalizedString} */ (`This image could not be read. Try another one.`), () => /** @type {LocalizedString} */ (`No se pudo leer esta imagen. Prueba con otra.`), () => /** @type {LocalizedString} */ (`この画像は読み込めませんでした。別の画像をお試しください。`)));
export { profile_avatar_error as "profile_avatar_error" };

/** @typedef {{}} Profile_Avatar_GraphiteInputs */

/**
* | output |
* | --- |
* | "Graphite" |
**/
const profile_avatar_graphite = /** @type {__ParaglideOptionalMessage<Profile_Avatar_GraphiteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_graphite", () => /** @type {LocalizedString} */ (`石墨灰`), () => /** @type {LocalizedString} */ (`Graphite`), () => /** @type {LocalizedString} */ (`Grafito`), () => /** @type {LocalizedString} */ (`石墨`)));
export { profile_avatar_graphite as "profile_avatar_graphite" };

/** @typedef {{}} Profile_Avatar_InkInputs */

/**
* | output |
* | --- |
* | "Ink black" |
**/
const profile_avatar_ink = /** @type {__ParaglideOptionalMessage<Profile_Avatar_InkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_ink", () => /** @type {LocalizedString} */ (`墨黑`), () => /** @type {LocalizedString} */ (`Ink black`), () => /** @type {LocalizedString} */ (`Negro tinta`), () => /** @type {LocalizedString} */ (`墨黒`)));
export { profile_avatar_ink as "profile_avatar_ink" };

/** @typedef {{}} Profile_Avatar_MossInputs */

/**
* | output |
* | --- |
* | "Moss green" |
**/
const profile_avatar_moss = /** @type {__ParaglideOptionalMessage<Profile_Avatar_MossInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_moss", () => /** @type {LocalizedString} */ (`苔綠`), () => /** @type {LocalizedString} */ (`Moss green`), () => /** @type {LocalizedString} */ (`Verde musgo`), () => /** @type {LocalizedString} */ (`苔緑`)));
export { profile_avatar_moss as "profile_avatar_moss" };

/** @typedef {{}} Profile_Avatar_OchreInputs */

/**
* | output |
* | --- |
* | "Ochre" |
**/
const profile_avatar_ochre = /** @type {__ParaglideOptionalMessage<Profile_Avatar_OchreInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_ochre", () => /** @type {LocalizedString} */ (`赭金`), () => /** @type {LocalizedString} */ (`Ochre`), () => /** @type {LocalizedString} */ (`Ocre`), () => /** @type {LocalizedString} */ (`黄土`)));
export { profile_avatar_ochre as "profile_avatar_ochre" };

/** @typedef {{}} Profile_Avatar_PreviewInputs */

/**
* | output |
* | --- |
* | "Avatar crop preview" |
**/
const profile_avatar_preview = /** @type {__ParaglideOptionalMessage<Profile_Avatar_PreviewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_preview", () => /** @type {LocalizedString} */ (`頭像裁切預覽`), () => /** @type {LocalizedString} */ (`Avatar crop preview`), () => /** @type {LocalizedString} */ (`Vista previa del recorte`), () => /** @type {LocalizedString} */ (`アバター切り抜きプレビュー`)));
export { profile_avatar_preview as "profile_avatar_preview" };

/** @typedef {{}} Profile_Avatar_RemoveInputs */

/**
* | output |
* | --- |
* | "Remove image" |
**/
const profile_avatar_remove = /** @type {__ParaglideOptionalMessage<Profile_Avatar_RemoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_remove", () => /** @type {LocalizedString} */ (`移除圖片`), () => /** @type {LocalizedString} */ (`Remove image`), () => /** @type {LocalizedString} */ (`Quitar imagen`), () => /** @type {LocalizedString} */ (`画像を削除`)));
export { profile_avatar_remove as "profile_avatar_remove" };

/** @typedef {{}} Profile_Avatar_UploadInputs */

/**
* | output |
* | --- |
* | "Upload image" |
**/
const profile_avatar_upload = /** @type {__ParaglideOptionalMessage<Profile_Avatar_UploadInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_upload", () => /** @type {LocalizedString} */ (`上傳圖片`), () => /** @type {LocalizedString} */ (`Upload image`), () => /** @type {LocalizedString} */ (`Subir imagen`), () => /** @type {LocalizedString} */ (`画像をアップロード`)));
export { profile_avatar_upload as "profile_avatar_upload" };

/** @typedef {{}} Profile_Avatar_VermilionInputs */

/**
* | output |
* | --- |
* | "Vermilion" |
**/
const profile_avatar_vermilion = /** @type {__ParaglideOptionalMessage<Profile_Avatar_VermilionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_vermilion", () => /** @type {LocalizedString} */ (`朱紅`), () => /** @type {LocalizedString} */ (`Vermilion`), () => /** @type {LocalizedString} */ (`Bermellón`), () => /** @type {LocalizedString} */ (`朱紅`)));
export { profile_avatar_vermilion as "profile_avatar_vermilion" };

/** @typedef {{}} Profile_Avatar_ZoomInputs */

/**
* | output |
* | --- |
* | "Zoom" |
**/
const profile_avatar_zoom = /** @type {__ParaglideOptionalMessage<Profile_Avatar_ZoomInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_avatar_zoom", () => /** @type {LocalizedString} */ (`縮放`), () => /** @type {LocalizedString} */ (`Zoom`), () => /** @type {LocalizedString} */ (`Zoom`), () => /** @type {LocalizedString} */ (`ズーム`)));
export { profile_avatar_zoom as "profile_avatar_zoom" };

/** @typedef {{}} Profile_DescInputs */

/**
* | output |
* | --- |
* | "Your name and avatar appear in the sidebar, the account menu, and what others see; class rosters and past activities keep the name they were given." |
**/
const profile_desc = /** @type {__ParaglideOptionalMessage<Profile_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_desc", () => /** @type {LocalizedString} */ (`名稱與頭像會出現在側邊欄、帳號選單與其他人的畫面；班級名冊與既有活動的顯示名不會改變。`), () => /** @type {LocalizedString} */ (`Your name and avatar appear in the sidebar, the account menu, and what others see; class rosters and past activities keep the name they were given.`), () => /** @type {LocalizedString} */ (`Tu nombre y avatar aparecen en la barra lateral, en el menú de cuenta y en lo que ven los demás; las listas de clase y las actividades pasadas conservan el nombre que tenían.`), () => /** @type {LocalizedString} */ (`名前とアバターはサイドバー、アカウントメニュー、他の人が見る画面に表示されます。名簿や過去のアクティビティでは当時の名前のまま表示されます。`)));
export { profile_desc as "profile_desc" };

/** @typedef {{}} Profile_ErrorInputs */

/**
* | output |
* | --- |
* | "Saving failed. Please try again." |
**/
const profile_error = /** @type {__ParaglideOptionalMessage<Profile_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_error", () => /** @type {LocalizedString} */ (`儲存失敗，請再試一次。`), () => /** @type {LocalizedString} */ (`Saving failed. Please try again.`), () => /** @type {LocalizedString} */ (`No se pudo guardar. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`保存できませんでした。もう一度お試しください。`)));
export { profile_error as "profile_error" };

/** @typedef {{}} Profile_NameInputs */

/**
* | output |
* | --- |
* | "Display name" |
**/
const profile_name = /** @type {__ParaglideOptionalMessage<Profile_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_name", () => /** @type {LocalizedString} */ (`顯示名稱`), () => /** @type {LocalizedString} */ (`Display name`), () => /** @type {LocalizedString} */ (`Nombre visible`), () => /** @type {LocalizedString} */ (`表示名`)));
export { profile_name as "profile_name" };

/** @typedef {{}} Profile_SavedInputs */

/**
* | output |
* | --- |
* | "Saved" |
**/
const profile_saved = /** @type {__ParaglideOptionalMessage<Profile_SavedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_saved", () => /** @type {LocalizedString} */ (`已儲存`), () => /** @type {LocalizedString} */ (`Saved`), () => /** @type {LocalizedString} */ (`Guardado`), () => /** @type {LocalizedString} */ (`保存しました`)));
export { profile_saved as "profile_saved" };

/** @typedef {{}} Profile_TitleInputs */

/**
* | output |
* | --- |
* | "Profile" |
**/
const profile_title = /** @type {__ParaglideOptionalMessage<Profile_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("profile_title", () => /** @type {LocalizedString} */ (`個人資料`), () => /** @type {LocalizedString} */ (`Profile`), () => /** @type {LocalizedString} */ (`Perfil`), () => /** @type {LocalizedString} */ (`プロフィール`)));
export { profile_title as "profile_title" };

/** @typedef {{}} Qr_AltInputs */

/**
* | output |
* | --- |
* | "Classroom invite QR code" |
**/
const qr_alt = /** @type {__ParaglideOptionalMessage<Qr_AltInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("qr_alt", () => /** @type {LocalizedString} */ (`教室邀請 QR Code`), () => /** @type {LocalizedString} */ (`Classroom invite QR code`), () => /** @type {LocalizedString} */ (`Código QR de invitación a la clase`), () => /** @type {LocalizedString} */ (`クラスルーム招待 QR コード`)));
export { qr_alt as "qr_alt" };

/** @typedef {{}} Register_NameInputs */

/**
* | output |
* | --- |
* | "Display name" |
**/
const register_name = /** @type {__ParaglideOptionalMessage<Register_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("register_name", () => /** @type {LocalizedString} */ (`顯示名稱`), () => /** @type {LocalizedString} */ (`Display name`), () => /** @type {LocalizedString} */ (`Nombre visible`), () => /** @type {LocalizedString} */ (`表示名`)));
export { register_name as "register_name" };

/** @typedef {{}} Register_SubmitInputs */

/**
* | output |
* | --- |
* | "Create account" |
**/
const register_submit = /** @type {__ParaglideOptionalMessage<Register_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("register_submit", () => /** @type {LocalizedString} */ (`建立帳號`), () => /** @type {LocalizedString} */ (`Create account`), () => /** @type {LocalizedString} */ (`Crear cuenta`), () => /** @type {LocalizedString} */ (`アカウントを作成`)));
export { register_submit as "register_submit" };

/** @typedef {{}} Register_TitleInputs */

/**
* | output |
* | --- |
* | "Register" |
**/
const register_title = /** @type {__ParaglideOptionalMessage<Register_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("register_title", () => /** @type {LocalizedString} */ (`註冊`), () => /** @type {LocalizedString} */ (`Register`), () => /** @type {LocalizedString} */ (`Registrarse`), () => /** @type {LocalizedString} */ (`登録`)));
export { register_title as "register_title" };

/** @typedef {{}} Report_AxesInputs */

/**
* | output |
* | --- |
* | "Stance distribution" |
**/
const report_axes = /** @type {__ParaglideOptionalMessage<Report_AxesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_axes", () => /** @type {LocalizedString} */ (`立場分佈`), () => /** @type {LocalizedString} */ (`Stance distribution`), () => /** @type {LocalizedString} */ (`Distribución de posturas`), () => /** @type {LocalizedString} */ (`立場の分布`)));
export { report_axes as "report_axes" };

/** @typedef {{}} Report_ClaimInputs */

/**
* | output |
* | --- |
* | "Claim" |
**/
const report_claim = /** @type {__ParaglideOptionalMessage<Report_ClaimInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_claim", () => /** @type {LocalizedString} */ (`主張`), () => /** @type {LocalizedString} */ (`Claim`), () => /** @type {LocalizedString} */ (`Tesis`), () => /** @type {LocalizedString} */ (`主張`)));
export { report_claim as "report_claim" };

/** @typedef {{}} Report_DoingInputs */

/**
* | output |
* | --- |
* | "What they did" |
**/
const report_doing = /** @type {__ParaglideOptionalMessage<Report_DoingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_doing", () => /** @type {LocalizedString} */ (`實際表現`), () => /** @type {LocalizedString} */ (`What they did`), () => /** @type {LocalizedString} */ (`Qué hizo`), () => /** @type {LocalizedString} */ (`実際の発言`)));
export { report_doing as "report_doing" };

/** @typedef {{}} Report_EngagementInputs */

/**
* | output |
* | --- |
* | "Engagement" |
**/
const report_engagement = /** @type {__ParaglideOptionalMessage<Report_EngagementInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement", () => /** @type {LocalizedString} */ (`認真度`), () => /** @type {LocalizedString} */ (`Engagement`), () => /** @type {LocalizedString} */ (`Compromiso`), () => /** @type {LocalizedString} */ (`関与度`)));
export { report_engagement as "report_engagement" };

/** @typedef {{}} Report_Engagement_FocusInputs */

/**
* | output |
* | --- |
* | "Focus" |
**/
const report_engagement_focus = /** @type {__ParaglideOptionalMessage<Report_Engagement_FocusInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_focus", () => /** @type {LocalizedString} */ (`切題`), () => /** @type {LocalizedString} */ (`Focus`), () => /** @type {LocalizedString} */ (`Foco en el tema`), () => /** @type {LocalizedString} */ (`論点への集中`)));
export { report_engagement_focus as "report_engagement_focus" };

/** @typedef {{}} Report_Engagement_HintInputs */

/**
* | output |
* | --- |
* | "Judged from this conversation only. 0 means it did not show here; it is not a verdict on the student's attitude." |
**/
const report_engagement_hint = /** @type {__ParaglideOptionalMessage<Report_Engagement_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_hint", () => /** @type {LocalizedString} */ (`依這場對話判斷，0 表示這場對話看不出來，不是對學生態度的評價。`), () => /** @type {LocalizedString} */ (`Judged from this conversation only. 0 means it did not show here; it is not a verdict on the student's attitude.`), () => /** @type {LocalizedString} */ (`Se juzga solo con esta conversación. 0 significa que aquí no se vio; no es un juicio sobre la actitud del estudiante.`), () => /** @type {LocalizedString} */ (`この対話だけから判断しています。0 はここでは確認できなかったという意味であり、学生の姿勢への評価ではありません。`)));
export { report_engagement_hint as "report_engagement_hint" };

/** @typedef {{ level: NonNullable<unknown> }} Report_Engagement_LevelInputs */

/**
* | output |
* | --- |
* | "{level}/3" |
**/
const report_engagement_level = /** @type {__ParaglideMessage<Report_Engagement_LevelInputs>} */ (/* @__PURE__ */ __paraglideMessage("report_engagement_level", i => /** @type {LocalizedString} */ (`${i?.level}／3`), i => /** @type {LocalizedString} */ (`${i?.level}/3`), i => /** @type {LocalizedString} */ (`${i?.level}/3`), i => /** @type {LocalizedString} */ (`${i?.level}／3`)));
export { report_engagement_level as "report_engagement_level" };

/** @typedef {{}} Report_Engagement_PseudonymInputs */

/**
* | output |
* | --- |
* | "Pseudonym" |
**/
const report_engagement_pseudonym = /** @type {__ParaglideOptionalMessage<Report_Engagement_PseudonymInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_pseudonym", () => /** @type {LocalizedString} */ (`假名`), () => /** @type {LocalizedString} */ (`Pseudonym`), () => /** @type {LocalizedString} */ (`Seudónimo`), () => /** @type {LocalizedString} */ (`仮名`)));
export { report_engagement_pseudonym as "report_engagement_pseudonym" };

/** @typedef {{}} Report_Engagement_ShareInputs */

/**
* | output |
* | --- |
* | "Also show engagement in" |
**/
const report_engagement_share = /** @type {__ParaglideOptionalMessage<Report_Engagement_ShareInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_share", () => /** @type {LocalizedString} */ (`認真度也顯示在`), () => /** @type {LocalizedString} */ (`Also show engagement in`), () => /** @type {LocalizedString} */ (`Mostrar el compromiso también en`), () => /** @type {LocalizedString} */ (`関与度をこちらにも表示`)));
export { report_engagement_share as "report_engagement_share" };

/** @typedef {{}} Report_Engagement_Share_ClassInputs */

/**
* | output |
* | --- |
* | "The group report" |
**/
const report_engagement_share_class = /** @type {__ParaglideOptionalMessage<Report_Engagement_Share_ClassInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_share_class", () => /** @type {LocalizedString} */ (`群體報告`), () => /** @type {LocalizedString} */ (`The group report`), () => /** @type {LocalizedString} */ (`El informe del grupo`), () => /** @type {LocalizedString} */ (`全体レポート`)));
export { report_engagement_share_class as "report_engagement_share_class" };

/** @typedef {{}} Report_Engagement_Share_FailedInputs */

/**
* | output |
* | --- |
* | "Couldn't save. Try again." |
**/
const report_engagement_share_failed = /** @type {__ParaglideOptionalMessage<Report_Engagement_Share_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("report_engagement_share_failed", () => /** @type {LocalizedString} */ (`儲存失敗，請重試。`), () => /** @type {LocalizedString} */ (`Couldn't save. Try again.`), () => /** @type {LocalizedString} */ (`No se pudo guardar. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`保存できませんでした。もう一度お試しください。`)));
export { report_engagement_share_failed as "report_engagement_share_failed" };