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

/** @typedef {{}} Live_Tone_NoneInputs */

/**
* | output |
* | --- |
* | "No tone yet" |
**/
const live_tone_none = /** @type {__ParaglideOptionalMessage<Live_Tone_NoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_tone_none", () => /** @type {LocalizedString} */ (`尚無語氣訊號`), () => /** @type {LocalizedString} */ (`No tone yet`), () => /** @type {LocalizedString} */ (`Aún sin tono`), () => /** @type {LocalizedString} */ (`まだ語気シグナルはありません`)));
export { live_tone_none as "live_tone_none" };

/** @typedef {{}} Live_UnavailableInputs */

/**
* | output |
* | --- |
* | "You can’t view the roster for this activity." |
**/
const live_unavailable = /** @type {__ParaglideOptionalMessage<Live_UnavailableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_unavailable", () => /** @type {LocalizedString} */ (`目前無法查看這場活動的學生名單。`), () => /** @type {LocalizedString} */ (`You can’t view the roster for this activity.`), () => /** @type {LocalizedString} */ (`No puedes ver la lista de esta actividad.`), () => /** @type {LocalizedString} */ (`このアクティビティの名簿は閲覧できません。`)));
export { live_unavailable as "live_unavailable" };

/** @typedef {{ time: NonNullable<unknown> }} Live_UpdatedInputs */

/**
* | output |
* | --- |
* | "Updated at {time}" |
**/
const live_updated = /** @type {__ParaglideMessage<Live_UpdatedInputs>} */ (/* @__PURE__ */ __paraglideMessage("live_updated", i => /** @type {LocalizedString} */ (`更新於 ${i?.time}`), i => /** @type {LocalizedString} */ (`Updated at ${i?.time}`), i => /** @type {LocalizedString} */ (`Actualizado a las ${i?.time}`), i => /** @type {LocalizedString} */ (`${i?.time} に更新`)));
export { live_updated as "live_updated" };

/** @typedef {{}} Live_View_ReportInputs */

/**
* | output |
* | --- |
* | "View report" |
**/
const live_view_report = /** @type {__ParaglideOptionalMessage<Live_View_ReportInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_view_report", () => /** @type {LocalizedString} */ (`查看報告`), () => /** @type {LocalizedString} */ (`View report`), () => /** @type {LocalizedString} */ (`Ver informe`), () => /** @type {LocalizedString} */ (`レポートを見る`)));
export { live_view_report as "live_view_report" };

/** @typedef {{}} Live_Wall_HintInputs */

/**
* | output |
* | --- |
* | "Every student is an ink dot resting on two honeycombs at once: class status on the left, Socratic mode on the right." |
**/
const live_wall_hint = /** @type {__ParaglideOptionalMessage<Live_Wall_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_wall_hint", () => /** @type {LocalizedString} */ (`每位學生是一顆墨點，同時落在兩幅蜂巢：左幅看班級狀態，右幅看蘇格拉底模式。`), () => /** @type {LocalizedString} */ (`Every student is an ink dot resting on two honeycombs at once: class status on the left, Socratic mode on the right.`), () => /** @type {LocalizedString} */ (`Cada estudiante es un punto de tinta sobre dos colmenas a la vez: estado de la clase a la izquierda, modo socrático a la derecha.`), () => /** @type {LocalizedString} */ (`各学生は一人の墨の点で、二つの蜂の巣に同時に配置されます。左はクラスの状態、右はソクラテス式モードを表します。`)));
export { live_wall_hint as "live_wall_hint" };

/** @typedef {{}} Live_Wall_Mode_HeadingInputs */

/**
* | output |
* | --- |
* | "Socratic mode" |
**/
const live_wall_mode_heading = /** @type {__ParaglideOptionalMessage<Live_Wall_Mode_HeadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_wall_mode_heading", () => /** @type {LocalizedString} */ (`蘇格拉底模式`), () => /** @type {LocalizedString} */ (`Socratic mode`), () => /** @type {LocalizedString} */ (`Modo socrático`), () => /** @type {LocalizedString} */ (`ソクラテス式モード`)));
export { live_wall_mode_heading as "live_wall_mode_heading" };

/** @typedef {{}} Live_Wall_Status_HeadingInputs */

/**
* | output |
* | --- |
* | "Class status" |
**/
const live_wall_status_heading = /** @type {__ParaglideOptionalMessage<Live_Wall_Status_HeadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_wall_status_heading", () => /** @type {LocalizedString} */ (`班級狀態`), () => /** @type {LocalizedString} */ (`Class status`), () => /** @type {LocalizedString} */ (`Estado de la clase`), () => /** @type {LocalizedString} */ (`クラスの状態`)));
export { live_wall_status_heading as "live_wall_status_heading" };

/** @typedef {{}} Live_Wall_TitleInputs */

/**
* | output |
* | --- |
* | "Class hive wall" |
**/
const live_wall_title = /** @type {__ParaglideOptionalMessage<Live_Wall_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_wall_title", () => /** @type {LocalizedString} */ (`全班蜂巢牆`), () => /** @type {LocalizedString} */ (`Class hive wall`), () => /** @type {LocalizedString} */ (`Muro de la colmena`), () => /** @type {LocalizedString} */ (`クラスの蜂の巣の壁`)));
export { live_wall_title as "live_wall_title" };

/** @typedef {{}} Live_Wall_UndeclaredInputs */

/**
* | output |
* | --- |
* | "Undeclared" |
**/
const live_wall_undeclared = /** @type {__ParaglideOptionalMessage<Live_Wall_UndeclaredInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("live_wall_undeclared", () => /** @type {LocalizedString} */ (`尚未宣告`), () => /** @type {LocalizedString} */ (`Undeclared`), () => /** @type {LocalizedString} */ (`Sin declarar`), () => /** @type {LocalizedString} */ (`未宣言`)));
export { live_wall_undeclared as "live_wall_undeclared" };

/** @typedef {{}} Login_Back_To_StoryInputs */

/**
* | output |
* | --- |
* | "Back to the story" |
**/
const login_back_to_story = /** @type {__ParaglideOptionalMessage<Login_Back_To_StoryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_back_to_story", () => /** @type {LocalizedString} */ (`回到故事`), () => /** @type {LocalizedString} */ (`Back to the story`), () => /** @type {LocalizedString} */ (`Volver a la historia`), () => /** @type {LocalizedString} */ (`ストーリーに戻る`)));
export { login_back_to_story as "login_back_to_story" };

/** @typedef {{}} Login_Code_GoInputs */

/**
* | output |
* | --- |
* | "Go" |
**/
const login_code_go = /** @type {__ParaglideOptionalMessage<Login_Code_GoInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_code_go", () => /** @type {LocalizedString} */ (`前往`), () => /** @type {LocalizedString} */ (`Go`), () => /** @type {LocalizedString} */ (`Ir`), () => /** @type {LocalizedString} */ (`進む`)));
export { login_code_go as "login_code_go" };

/** @typedef {{}} Login_Code_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Enter invite code" |
**/
const login_code_placeholder = /** @type {__ParaglideOptionalMessage<Login_Code_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_code_placeholder", () => /** @type {LocalizedString} */ (`輸入邀請碼`), () => /** @type {LocalizedString} */ (`Enter invite code`), () => /** @type {LocalizedString} */ (`Introduce el código`), () => /** @type {LocalizedString} */ (`招待コードを入力`)));
export { login_code_placeholder as "login_code_placeholder" };

/** @typedef {{}} Login_EmailInputs */

/**
* | output |
* | --- |
* | "Email" |
**/
const login_email = /** @type {__ParaglideOptionalMessage<Login_EmailInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_email", () => /** @type {LocalizedString} */ (`Email`), () => /** @type {LocalizedString} */ (`Email`), () => /** @type {LocalizedString} */ (`Email`), () => /** @type {LocalizedString} */ (`Email`)));
export { login_email as "login_email" };

/** @typedef {{}} Login_Err_Account_DisabledInputs */

/**
* | output |
* | --- |
* | "This account has been disabled. Please contact an administrator." |
**/
const login_err_account_disabled = /** @type {__ParaglideOptionalMessage<Login_Err_Account_DisabledInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_account_disabled", () => /** @type {LocalizedString} */ (`這個帳號已被停用，請聯絡管理員。`), () => /** @type {LocalizedString} */ (`This account has been disabled. Please contact an administrator.`), () => /** @type {LocalizedString} */ (`Esta cuenta está deshabilitada. Contacta con un administrador.`), () => /** @type {LocalizedString} */ (`このアカウントは停止されています。管理者に連絡してください。`)));
export { login_err_account_disabled as "login_err_account_disabled" };

/** @typedef {{}} Login_Err_Common_PasswordInputs */

/**
* | output |
* | --- |
* | "This password has appeared in breach lists. Choose another one." |
**/
const login_err_common_password = /** @type {__ParaglideOptionalMessage<Login_Err_Common_PasswordInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_common_password", () => /** @type {LocalizedString} */ (`這個密碼曾出現在外洩名單中，請換一組新的。`), () => /** @type {LocalizedString} */ (`This password has appeared in breach lists. Choose another one.`), () => /** @type {LocalizedString} */ (`Esta contraseña ha aparecido en filtraciones. Elige otra.`), () => /** @type {LocalizedString} */ (`このパスワードは漏洩リストに含まれています。別のパスワードを設定してください。`)));
export { login_err_common_password as "login_err_common_password" };

/** @typedef {{}} Login_Err_CredentialsInputs */

/**
* | output |
* | --- |
* | "Wrong email or password." |
**/
const login_err_credentials = /** @type {__ParaglideOptionalMessage<Login_Err_CredentialsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_credentials", () => /** @type {LocalizedString} */ (`Email 或密碼錯誤。`), () => /** @type {LocalizedString} */ (`Wrong email or password.`), () => /** @type {LocalizedString} */ (`Correo o contraseña incorrectos.`), () => /** @type {LocalizedString} */ (`メールアドレスまたはパスワードが違います。`)));
export { login_err_credentials as "login_err_credentials" };

/** @typedef {{}} Login_Err_Email_TakenInputs */

/**
* | output |
* | --- |
* | "This email is already registered." |
**/
const login_err_email_taken = /** @type {__ParaglideOptionalMessage<Login_Err_Email_TakenInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_email_taken", () => /** @type {LocalizedString} */ (`這個 Email 已經註冊過了。`), () => /** @type {LocalizedString} */ (`This email is already registered.`), () => /** @type {LocalizedString} */ (`Este correo ya está registrado.`), () => /** @type {LocalizedString} */ (`このメールアドレスは既に登録されています。`)));
export { login_err_email_taken as "login_err_email_taken" };

/** @typedef {{}} Login_Err_Oauth_FailedInputs */

/**
* | output |
* | --- |
* | "Third-party sign-in failed. Please try again." |
**/
const login_err_oauth_failed = /** @type {__ParaglideOptionalMessage<Login_Err_Oauth_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_oauth_failed", () => /** @type {LocalizedString} */ (`第三方登入失敗，請再試一次。`), () => /** @type {LocalizedString} */ (`Third-party sign-in failed. Please try again.`), () => /** @type {LocalizedString} */ (`Falló el inicio de sesión externo. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`外部サービスでのサインインに失敗しました。もう一度お試しください。`)));
export { login_err_oauth_failed as "login_err_oauth_failed" };

/** @typedef {{}} Login_Err_Oauth_StateInputs */

/**
* | output |
* | --- |
* | "The sign-in timed out. Please try signing in again." |
**/
const login_err_oauth_state = /** @type {__ParaglideOptionalMessage<Login_Err_Oauth_StateInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_oauth_state", () => /** @type {LocalizedString} */ (`登入逾時了，請再按一次登入。`), () => /** @type {LocalizedString} */ (`The sign-in timed out. Please try signing in again.`), () => /** @type {LocalizedString} */ (`El inicio de sesión caducó. Vuelve a intentarlo.`), () => /** @type {LocalizedString} */ (`サインインがタイムアウトしました。もう一度サインインしてください。`)));
export { login_err_oauth_state as "login_err_oauth_state" };

/** @typedef {{}} Login_Err_Oauth_UnavailableInputs */

/**
* | output |
* | --- |
* | "This sign-in method is not configured." |
**/
const login_err_oauth_unavailable = /** @type {__ParaglideOptionalMessage<Login_Err_Oauth_UnavailableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_oauth_unavailable", () => /** @type {LocalizedString} */ (`這個登入方式尚未設定。`), () => /** @type {LocalizedString} */ (`This sign-in method is not configured.`), () => /** @type {LocalizedString} */ (`Este método de inicio de sesión no está configurado.`), () => /** @type {LocalizedString} */ (`このサインイン方法は設定されていません。`)));
export { login_err_oauth_unavailable as "login_err_oauth_unavailable" };

/** @typedef {{}} Login_Err_Oauth_UnverifiedInputs */

/**
* | output |
* | --- |
* | "The email on this third-party account is not verified. Verify it, then sign in again." |
**/
const login_err_oauth_unverified = /** @type {__ParaglideOptionalMessage<Login_Err_Oauth_UnverifiedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_oauth_unverified", () => /** @type {LocalizedString} */ (`這個第三方帳號的 Email 尚未驗證，請先完成驗證再登入。`), () => /** @type {LocalizedString} */ (`The email on this third-party account is not verified. Verify it, then sign in again.`), () => /** @type {LocalizedString} */ (`El correo de esta cuenta externa no está verificado. Verifícalo e inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`この外部アカウントのメールアドレスは検証されていません。検証してから再度サインインしてください。`)));
export { login_err_oauth_unverified as "login_err_oauth_unverified" };

/** @typedef {{}} Login_Err_Rate_LimitedInputs */

/**
* | output |
* | --- |
* | "Too many attempts. Please try again later." |
**/
const login_err_rate_limited = /** @type {__ParaglideOptionalMessage<Login_Err_Rate_LimitedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_rate_limited", () => /** @type {LocalizedString} */ (`嘗試太多次了，請稍後再試。`), () => /** @type {LocalizedString} */ (`Too many attempts. Please try again later.`), () => /** @type {LocalizedString} */ (`Demasiados intentos. Inténtalo más tarde.`), () => /** @type {LocalizedString} */ (`試行回数が多すぎます。後ほどお試しください。`)));
export { login_err_rate_limited as "login_err_rate_limited" };

/** @typedef {{}} Login_Err_ValidationInputs */

/**
* | output |
* | --- |
* | "Check the email format; passwords need at least 8 characters." |
**/
const login_err_validation = /** @type {__ParaglideOptionalMessage<Login_Err_ValidationInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_validation", () => /** @type {LocalizedString} */ (`請確認 Email 格式，密碼至少 8 個字元。`), () => /** @type {LocalizedString} */ (`Check the email format; passwords need at least 8 characters.`), () => /** @type {LocalizedString} */ (`Revisa el correo; la contraseña necesita al menos 8 caracteres.`), () => /** @type {LocalizedString} */ (`メールアドレスの形式を確認してください。パスワードは8文字以上必要です。`)));
export { login_err_validation as "login_err_validation" };

/** @typedef {{}} Login_Err_Weak_PasswordInputs */

/**
* | output |
* | --- |
* | "This password is too easy to guess. Choose another one." |
**/
const login_err_weak_password = /** @type {__ParaglideOptionalMessage<Login_Err_Weak_PasswordInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_err_weak_password", () => /** @type {LocalizedString} */ (`這個密碼太容易猜測，請換一組新的。`), () => /** @type {LocalizedString} */ (`This password is too easy to guess. Choose another one.`), () => /** @type {LocalizedString} */ (`Esta contraseña es demasiado fácil de adivinar. Elige otra.`), () => /** @type {LocalizedString} */ (`このパスワードは推測されやすいものです。別のパスワードを設定してください。`)));
export { login_err_weak_password as "login_err_weak_password" };

/** @typedef {{}} Login_FacebookInputs */

/**
* | output |
* | --- |
* | "Sign in with Facebook" |
**/
const login_facebook = /** @type {__ParaglideOptionalMessage<Login_FacebookInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_facebook", () => /** @type {LocalizedString} */ (`使用 Facebook 登入`), () => /** @type {LocalizedString} */ (`Sign in with Facebook`), () => /** @type {LocalizedString} */ (`Iniciar sesión con Facebook`), () => /** @type {LocalizedString} */ (`Facebook でサインイン`)));
export { login_facebook as "login_facebook" };

/** @typedef {{}} Login_ForgotInputs */

/**
* | output |
* | --- |
* | "Forgot password?" |
**/
const login_forgot = /** @type {__ParaglideOptionalMessage<Login_ForgotInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_forgot", () => /** @type {LocalizedString} */ (`忘記密碼？`), () => /** @type {LocalizedString} */ (`Forgot password?`), () => /** @type {LocalizedString} */ (`¿Olvidaste tu contraseña?`), () => /** @type {LocalizedString} */ (`パスワードをお忘れですか？`)));
export { login_forgot as "login_forgot" };

/** @typedef {{}} Login_GoogleInputs */

/**
* | output |
* | --- |
* | "Sign in with Google" |
**/
const login_google = /** @type {__ParaglideOptionalMessage<Login_GoogleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_google", () => /** @type {LocalizedString} */ (`使用 Google 登入`), () => /** @type {LocalizedString} */ (`Sign in with Google`), () => /** @type {LocalizedString} */ (`Iniciar sesión con Google`), () => /** @type {LocalizedString} */ (`Google でサインイン`)));
export { login_google as "login_google" };

/** @typedef {{}} Login_Guest_HintInputs */

/**
* | output |
* | --- |
* | "No account? Use an invite code to join one activity as a guest — the guest pass ends with the activity." |
**/
const login_guest_hint = /** @type {__ParaglideOptionalMessage<Login_Guest_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_guest_hint", () => /** @type {LocalizedString} */ (`沒有帳號也能用邀請碼以訪客參加一場活動；活動結束後訪客身分會失效。`), () => /** @type {LocalizedString} */ (`No account? Use an invite code to join one activity as a guest — the guest pass ends with the activity.`), () => /** @type {LocalizedString} */ (`¿Sin cuenta? Usa un código para unirte a una actividad como invitado; el acceso termina con la actividad.`), () => /** @type {LocalizedString} */ (`アカウントがなくても、招待コードでゲストとして1つのアクティビティに参加できます——ゲスト権限はアクティビティ終了とともに無効になります。`)));
export { login_guest_hint as "login_guest_hint" };

/** @typedef {{}} Login_Have_CodeInputs */

/**
* | output |
* | --- |
* | "Have an invite code?" |
**/
const login_have_code = /** @type {__ParaglideOptionalMessage<Login_Have_CodeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_have_code", () => /** @type {LocalizedString} */ (`有邀請碼？`), () => /** @type {LocalizedString} */ (`Have an invite code?`), () => /** @type {LocalizedString} */ (`¿Tienes un código?`), () => /** @type {LocalizedString} */ (`招待コードをお持ちですか？`)));
export { login_have_code as "login_have_code" };

/** @typedef {{}} Login_Hero_TaglineInputs */

/**
* | output |
* | --- |
* | "Enji · A classroom for Socratic questioning" |
**/
const login_hero_tagline = /** @type {__ParaglideOptionalMessage<Login_Hero_TaglineInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_hero_tagline", () => /** @type {LocalizedString} */ (`Enji · 反詰式對話教室`), () => /** @type {LocalizedString} */ (`Enji · A classroom for Socratic questioning`), () => /** @type {LocalizedString} */ (`Enji · Un aula de preguntas socráticas`), () => /** @type {LocalizedString} */ (`Enji · ソクラテス式問いの教室`)));
export { login_hero_tagline as "login_hero_tagline" };

/** @typedef {{}} Login_Hero_TitleInputs */

/**
* | output |
* | --- |
* | "Welcome back to the stoa." |
**/
const login_hero_title = /** @type {__ParaglideOptionalMessage<Login_Hero_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_hero_title", () => /** @type {LocalizedString} */ (`歡迎回到
柱廊下。`), () => /** @type {LocalizedString} */ (`Welcome back
to the stoa.`), () => /** @type {LocalizedString} */ (`Bienvenido de nuevo
a la stoa.`), () => /** @type {LocalizedString} */ (`おかえりなさい
柱廊の下へ。`)));
export { login_hero_title as "login_hero_title" };

/** @typedef {{}} Login_HintInputs */

/**
* | output |
* | --- |
* | "Guests don't need an account — enter from the invite link." |
**/
const login_hint = /** @type {__ParaglideOptionalMessage<Login_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_hint", () => /** @type {LocalizedString} */ (`訪客不需要帳號——從邀請連結進入即可。`), () => /** @type {LocalizedString} */ (`Guests don't need an account — enter from the invite link.`), () => /** @type {LocalizedString} */ (`Los invitados no necesitan cuenta — entra desde el enlace.`), () => /** @type {LocalizedString} */ (`ゲストにアカウントは不要です——招待リンクからご入場ください。`)));
export { login_hint as "login_hint" };

/** @typedef {{}} Login_IdentifierInputs */

/**
* | output |
* | --- |
* | "Email or student username" |
**/
const login_identifier = /** @type {__ParaglideOptionalMessage<Login_IdentifierInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_identifier", () => /** @type {LocalizedString} */ (`Email 或學生帳號`), () => /** @type {LocalizedString} */ (`Email or student username`), () => /** @type {LocalizedString} */ (`Email o usuario de estudiante`), () => /** @type {LocalizedString} */ (`メールアドレスまたは学生 ID`)));
export { login_identifier as "login_identifier" };

/** @typedef {{}} Login_Identifier_PlaceholderInputs */

/**
* | output |
* | --- |
* | "you@example.com or abc123-01" |
**/
const login_identifier_placeholder = /** @type {__ParaglideOptionalMessage<Login_Identifier_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_identifier_placeholder", () => /** @type {LocalizedString} */ (`you@example.com 或 abc123-01`), () => /** @type {LocalizedString} */ (`you@example.com or abc123-01`), () => /** @type {LocalizedString} */ (`tu@ejemplo.com o abc123-01`), () => /** @type {LocalizedString} */ (`you@example.com または abc123-01`)));
export { login_identifier_placeholder as "login_identifier_placeholder" };

/** @typedef {{}} Login_Notice_AllInputs */

/**
* | output |
* | --- |
* | "All" |
**/
const login_notice_all = /** @type {__ParaglideOptionalMessage<Login_Notice_AllInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_notice_all", () => /** @type {LocalizedString} */ (`全部`), () => /** @type {LocalizedString} */ (`All`), () => /** @type {LocalizedString} */ (`Todos`), () => /** @type {LocalizedString} */ (`すべて`)));
export { login_notice_all as "login_notice_all" };

/** @typedef {{}} Login_Notice_CloseInputs */

/**
* | output |
* | --- |
* | "Close announcements" |
**/
const login_notice_close = /** @type {__ParaglideOptionalMessage<Login_Notice_CloseInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_notice_close", () => /** @type {LocalizedString} */ (`關閉公告`), () => /** @type {LocalizedString} */ (`Close announcements`), () => /** @type {LocalizedString} */ (`Cerrar avisos`), () => /** @type {LocalizedString} */ (`お知らせを閉じる`)));
export { login_notice_close as "login_notice_close" };

/** @typedef {{}} Login_Notice_LessInputs */

/**
* | output |
* | --- |
* | "Less" |
**/
const login_notice_less = /** @type {__ParaglideOptionalMessage<Login_Notice_LessInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_notice_less", () => /** @type {LocalizedString} */ (`收合`), () => /** @type {LocalizedString} */ (`Less`), () => /** @type {LocalizedString} */ (`Menos`), () => /** @type {LocalizedString} */ (`折りたたむ`)));
export { login_notice_less as "login_notice_less" };

/** @typedef {{}} Login_Notice_MegaphoneInputs */

/**
* | output |
* | --- |
* | "System announcements" |
**/
const login_notice_megaphone = /** @type {__ParaglideOptionalMessage<Login_Notice_MegaphoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_notice_megaphone", () => /** @type {LocalizedString} */ (`系統公告`), () => /** @type {LocalizedString} */ (`System announcements`), () => /** @type {LocalizedString} */ (`Avisos del sistema`), () => /** @type {LocalizedString} */ (`システムからのお知らせ`)));
export { login_notice_megaphone as "login_notice_megaphone" };

/** @typedef {{}} Login_OrInputs */

/**
* | output |
* | --- |
* | "or" |
**/
const login_or = /** @type {__ParaglideOptionalMessage<Login_OrInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_or", () => /** @type {LocalizedString} */ (`或`), () => /** @type {LocalizedString} */ (`or`), () => /** @type {LocalizedString} */ (`o`), () => /** @type {LocalizedString} */ (`または`)));
export { login_or as "login_or" };

/** @typedef {{}} Login_PasswordInputs */

/**
* | output |
* | --- |
* | "Password" |
**/
const login_password = /** @type {__ParaglideOptionalMessage<Login_PasswordInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_password", () => /** @type {LocalizedString} */ (`密碼`), () => /** @type {LocalizedString} */ (`Password`), () => /** @type {LocalizedString} */ (`Contraseña`), () => /** @type {LocalizedString} */ (`パスワード`)));
export { login_password as "login_password" };

/** @typedef {{}} Login_Provider_OffInputs */

/**
* | output |
* | --- |
* | "Not configured" |
**/
const login_provider_off = /** @type {__ParaglideOptionalMessage<Login_Provider_OffInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_provider_off", () => /** @type {LocalizedString} */ (`尚未設定`), () => /** @type {LocalizedString} */ (`Not configured`), () => /** @type {LocalizedString} */ (`No configurado`), () => /** @type {LocalizedString} */ (`未設定`)));
export { login_provider_off as "login_provider_off" };

/** @typedef {{}} Login_Switch_AccountInputs */

/**
* | output |
* | --- |
* | "Sign out and switch account" |
**/
const login_switch_account = /** @type {__ParaglideOptionalMessage<Login_Switch_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_switch_account", () => /** @type {LocalizedString} */ (`登出並切換帳號`), () => /** @type {LocalizedString} */ (`Sign out and switch account`), () => /** @type {LocalizedString} */ (`Cerrar sesión y cambiar de cuenta`), () => /** @type {LocalizedString} */ (`サインアウトしてアカウントを切り替え`)));
export { login_switch_account as "login_switch_account" };

/** @typedef {{}} Login_Switch_To_LoginInputs */

/**
* | output |
* | --- |
* | "I already have an account" |
**/
const login_switch_to_login = /** @type {__ParaglideOptionalMessage<Login_Switch_To_LoginInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_switch_to_login", () => /** @type {LocalizedString} */ (`我已經有帳號`), () => /** @type {LocalizedString} */ (`I already have an account`), () => /** @type {LocalizedString} */ (`Ya tengo cuenta`), () => /** @type {LocalizedString} */ (`アカウントを持っています`)));
export { login_switch_to_login as "login_switch_to_login" };

/** @typedef {{}} Login_Switch_To_RegisterInputs */

/**
* | output |
* | --- |
* | "I don't have an account" |
**/
const login_switch_to_register = /** @type {__ParaglideOptionalMessage<Login_Switch_To_RegisterInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_switch_to_register", () => /** @type {LocalizedString} */ (`我沒有帳號`), () => /** @type {LocalizedString} */ (`I don't have an account`), () => /** @type {LocalizedString} */ (`No tengo cuenta`), () => /** @type {LocalizedString} */ (`アカウントを持っていません`)));
export { login_switch_to_register as "login_switch_to_register" };

/** @typedef {{}} Login_TitleInputs */

/**
* | output |
* | --- |
* | "Sign in" |
**/
const login_title = /** @type {__ParaglideOptionalMessage<Login_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("login_title", () => /** @type {LocalizedString} */ (`登入`), () => /** @type {LocalizedString} */ (`Sign in`), () => /** @type {LocalizedString} */ (`Iniciar sesión`), () => /** @type {LocalizedString} */ (`サインイン`)));
export { login_title as "login_title" };

/** @typedef {{}} Logout_Guest_BodyInputs */

/**
* | output |
* | --- |
* | "Your guest pass belongs to this activity only — once you sign out you can't get back into it." |
**/
const logout_guest_body = /** @type {__ParaglideOptionalMessage<Logout_Guest_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("logout_guest_body", () => /** @type {LocalizedString} */ (`訪客身分只屬於這場活動，登出後就無法再回到這個身分。`), () => /** @type {LocalizedString} */ (`Your guest pass belongs to this activity only — once you sign out you can't get back into it.`), () => /** @type {LocalizedString} */ (`Tu acceso de invitado es solo para esta actividad; si cierras sesión no podrás recuperarlo.`), () => /** @type {LocalizedString} */ (`ゲスト権限はこのアクティビティだけに属します——サインアウトすると二度と戻れません。`)));
export { logout_guest_body as "logout_guest_body" };

/** @typedef {{}} Logout_Guest_ConfirmInputs */

/**
* | output |
* | --- |
* | "Sign out anyway" |
**/
const logout_guest_confirm = /** @type {__ParaglideOptionalMessage<Logout_Guest_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("logout_guest_confirm", () => /** @type {LocalizedString} */ (`仍要登出`), () => /** @type {LocalizedString} */ (`Sign out anyway`), () => /** @type {LocalizedString} */ (`Salir de todos modos`), () => /** @type {LocalizedString} */ (`それでもサインアウト`)));
export { logout_guest_confirm as "logout_guest_confirm" };

/** @typedef {{}} Logout_Guest_TitleInputs */

/**
* | output |
* | --- |
* | "Sign out of this guest account?" |
**/
const logout_guest_title = /** @type {__ParaglideOptionalMessage<Logout_Guest_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("logout_guest_title", () => /** @type {LocalizedString} */ (`確定要登出訪客身分嗎？`), () => /** @type {LocalizedString} */ (`Sign out of this guest account?`), () => /** @type {LocalizedString} */ (`¿Cerrar la sesión de invitado?`), () => /** @type {LocalizedString} */ (`このゲストアカウントからサインアウトしますか？`)));
export { logout_guest_title as "logout_guest_title" };