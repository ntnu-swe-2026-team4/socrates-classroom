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

/** @typedef {{}} First_Topic_AddInputs */

/**
* | output |
* | --- |
* | "Write a discussion question or ask AI for suggestions." |
**/
const first_topic_add = /** @type {__ParaglideOptionalMessage<First_Topic_AddInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("first_topic_add", () => /** @type {LocalizedString} */ (`自己寫下討論命題，或請 AI 提供幾個選擇。`), () => /** @type {LocalizedString} */ (`Write a discussion question or ask AI for suggestions.`), () => /** @type {LocalizedString} */ (`Escribe una pregunta para el debate o pide sugerencias a la IA.`), () => /** @type {LocalizedString} */ (`自分で議題を書くか、AI に候補を提案してもらいます。`)));
export { first_topic_add as "first_topic_add" };

/** @typedef {{}} First_Topic_CopyInputs */

/**
* | output |
* | --- |
* | "Copy a system topic or reuse one from another class you teach." |
**/
const first_topic_copy = /** @type {__ParaglideOptionalMessage<First_Topic_CopyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("first_topic_copy", () => /** @type {LocalizedString} */ (`從系統題庫或你教的其他班級選一題，複製到這間教室。`), () => /** @type {LocalizedString} */ (`Copy a system topic or reuse one from another class you teach.`), () => /** @type {LocalizedString} */ (`Copia un tema del sistema o de otra clase que impartes.`), () => /** @type {LocalizedString} */ (`題材ライブラリや担当する他のクラスから題材を選び、このクラスルームにコピーします。`)));
export { first_topic_copy as "first_topic_copy" };

/** @typedef {{}} First_Topic_SkipInputs */

/**
* | output |
* | --- |
* | "Go to the classroom and set up later" |
**/
const first_topic_skip = /** @type {__ParaglideOptionalMessage<First_Topic_SkipInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("first_topic_skip", () => /** @type {LocalizedString} */ (`先進教室，稍後再設定`), () => /** @type {LocalizedString} */ (`Go to the classroom and set up later`), () => /** @type {LocalizedString} */ (`Entrar al aula y configurarla más tarde`), () => /** @type {LocalizedString} */ (`先にクラスルームに入り、あとで設定する`)));
export { first_topic_skip as "first_topic_skip" };

/** @typedef {{ n: NonNullable<unknown> }} First_Topic_StepInputs */

/**
* | output |
* | --- |
* | "First topic · Step {n} of 2" |
**/
const first_topic_step = /** @type {__ParaglideMessage<First_Topic_StepInputs>} */ (/* @__PURE__ */ __paraglideMessage("first_topic_step", i => /** @type {LocalizedString} */ (`準備第一個議題 · 第 ${i?.n} 步，共 2 步`), i => /** @type {LocalizedString} */ (`First topic · Step ${i?.n} of 2`), i => /** @type {LocalizedString} */ (`Primer tema · Paso ${i?.n} de 2`), i => /** @type {LocalizedString} */ (`最初の題材を準備 · ステップ ${i?.n} / 2`)));
export { first_topic_step as "first_topic_step" };

/** @typedef {{}} First_Topic_TitleInputs */

/**
* | output |
* | --- |
* | "How would you like to start the first discussion?" |
**/
const first_topic_title = /** @type {__ParaglideOptionalMessage<First_Topic_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("first_topic_title", () => /** @type {LocalizedString} */ (`第一場討論要從哪裡開始？`), () => /** @type {LocalizedString} */ (`How would you like to start the first discussion?`), () => /** @type {LocalizedString} */ (`¿Cómo quieres empezar el primer debate?`), () => /** @type {LocalizedString} */ (`最初の議論をどう始めますか？`)));
export { first_topic_title as "first_topic_title" };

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

/** @typedef {{}} Guest_Login_AltInputs */

/**
* | output |
* | --- |
* | "Want to try first?" |
**/
const guest_login_alt = /** @type {__ParaglideOptionalMessage<Guest_Login_AltInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_login_alt", () => /** @type {LocalizedString} */ (`想先體驗看看？`), () => /** @type {LocalizedString} */ (`Want to try first?`), () => /** @type {LocalizedString} */ (`¿Quieres probar primero?`), () => /** @type {LocalizedString} */ (`まず試してみたい方はこちら`)));
export { guest_login_alt as "guest_login_alt" };

/** @typedef {{}} Guest_Mode_BadgeInputs */

/**
* | output |
* | --- |
* | "Guest trial" |
**/
const guest_mode_badge = /** @type {__ParaglideOptionalMessage<Guest_Mode_BadgeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_mode_badge", () => /** @type {LocalizedString} */ (`試用模式`), () => /** @type {LocalizedString} */ (`Guest trial`), () => /** @type {LocalizedString} */ (`Modo prueba`), () => /** @type {LocalizedString} */ (`ゲスト体験`)));
export { guest_mode_badge as "guest_mode_badge" };

/** @typedef {{}} Guest_Mode_Classroom_BadgeInputs */

/**
* | output |
* | --- |
* | "Guest mode" |
**/
const guest_mode_classroom_badge = /** @type {__ParaglideOptionalMessage<Guest_Mode_Classroom_BadgeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_mode_classroom_badge", () => /** @type {LocalizedString} */ (`訪客身分`), () => /** @type {LocalizedString} */ (`Guest mode`), () => /** @type {LocalizedString} */ (`Modo invitado`), () => /** @type {LocalizedString} */ (`ゲストモード`)));
export { guest_mode_classroom_badge as "guest_mode_classroom_badge" };

/** @typedef {{}} Guest_Mode_Classroom_HintInputs */

/**
* | output |
* | --- |
* | "Participating as a guest — no account required." |
**/
const guest_mode_classroom_hint = /** @type {__ParaglideOptionalMessage<Guest_Mode_Classroom_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_mode_classroom_hint", () => /** @type {LocalizedString} */ (`訪客身分參與中，不需註冊帳號即可對話。`), () => /** @type {LocalizedString} */ (`Participating as a guest — no account required.`), () => /** @type {LocalizedString} */ (`Participas como invitado: no necesitas crear una cuenta.`), () => /** @type {LocalizedString} */ (`ゲストとして参加中——アカウントは不要です。`)));
export { guest_mode_classroom_hint as "guest_mode_classroom_hint" };

/** @typedef {{}} Guest_Trial_BannerInputs */

/**
* | output |
* | --- |
* | "You are in guest trial mode — chat freely without signing up. Sign in to save history and preferences." |
**/
const guest_trial_banner = /** @type {__ParaglideOptionalMessage<Guest_Trial_BannerInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_trial_banner", () => /** @type {LocalizedString} */ (`目前為訪客試用模式，不需註冊即可直接對話；登入可保存紀錄與偏好。`), () => /** @type {LocalizedString} */ (`You are in guest trial mode — chat freely without signing up. Sign in to save history and preferences.`), () => /** @type {LocalizedString} */ (`Estás en modo de prueba: dialoga sin registrarte. Inicia sesión para guardar tu historial y preferencias.`), () => /** @type {LocalizedString} */ (`ゲスト体験モードです——登録せずに自由に対話できます。履歴と設定を保存するにはサインインしてください。`)));
export { guest_trial_banner as "guest_trial_banner" };

/** @typedef {{}} Guest_Trial_ErrorInputs */

/**
* | output |
* | --- |
* | "Could not start a guest session. Please try again." |
**/
const guest_trial_error = /** @type {__ParaglideOptionalMessage<Guest_Trial_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_trial_error", () => /** @type {LocalizedString} */ (`無法啟動訪客試用，請重試。`), () => /** @type {LocalizedString} */ (`Could not start a guest session. Please try again.`), () => /** @type {LocalizedString} */ (`No se pudo iniciar la sesión de prueba. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`ゲストセッションを開始できませんでした。もう一度お試しください。`)));
export { guest_trial_error as "guest_trial_error" };

/** @typedef {{}} Guest_Trial_LoginInputs */

/**
* | output |
* | --- |
* | "Sign in to save" |
**/
const guest_trial_login = /** @type {__ParaglideOptionalMessage<Guest_Trial_LoginInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_trial_login", () => /** @type {LocalizedString} */ (`登入保存紀錄`), () => /** @type {LocalizedString} */ (`Sign in to save`), () => /** @type {LocalizedString} */ (`Iniciar sesión`), () => /** @type {LocalizedString} */ (`履歴を保存するにはサインイン`)));
export { guest_trial_login as "guest_trial_login" };

/** @typedef {{}} Guest_Trial_NewInputs */

/**
* | output |
* | --- |
* | "New chat" |
**/
const guest_trial_new = /** @type {__ParaglideOptionalMessage<Guest_Trial_NewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_trial_new", () => /** @type {LocalizedString} */ (`開新對話`), () => /** @type {LocalizedString} */ (`New chat`), () => /** @type {LocalizedString} */ (`Nuevo chat`), () => /** @type {LocalizedString} */ (`新しいチャット`)));
export { guest_trial_new as "guest_trial_new" };

/** @typedef {{}} Guest_Trial_StatementInputs */

/**
* | output |
* | --- |
* | "Hello, I'm Socrates. No sign-up needed — pick a question below or share whatever is on your mind." |
**/
const guest_trial_statement = /** @type {__ParaglideOptionalMessage<Guest_Trial_StatementInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_trial_statement", () => /** @type {LocalizedString} */ (`你好，我是蘇格拉底。不用註冊，現在就能開始——點下面任何一個問題，或直接說出你最近在想的事。`), () => /** @type {LocalizedString} */ (`Hello, I'm Socrates. No sign-up needed — pick a question below or share whatever is on your mind.`), () => /** @type {LocalizedString} */ (`Hola, soy Sócrates. Sin registro: elige una pregunta abajo o comparte lo que tengas en mente.`), () => /** @type {LocalizedString} */ (`こんにちは、ソクラテスです。登録は不要——下の問いを選ぶか、今考えていることをそのまま話してください。`)));
export { guest_trial_statement as "guest_trial_statement" };

/** @typedef {{}} Guest_Trial_TitleInputs */

/**
* | output |
* | --- |
* | "Guest trial dialogue" |
**/
const guest_trial_title = /** @type {__ParaglideOptionalMessage<Guest_Trial_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_trial_title", () => /** @type {LocalizedString} */ (`訪客試用對話`), () => /** @type {LocalizedString} */ (`Guest trial dialogue`), () => /** @type {LocalizedString} */ (`Diálogo de prueba`), () => /** @type {LocalizedString} */ (`ゲスト体験対話`)));
export { guest_trial_title as "guest_trial_title" };

/** @typedef {{}} Guest_Try_CtaInputs */

/**
* | output |
* | --- |
* | "Try now — no sign-up" |
**/
const guest_try_cta = /** @type {__ParaglideOptionalMessage<Guest_Try_CtaInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_try_cta", () => /** @type {LocalizedString} */ (`免登入試用`), () => /** @type {LocalizedString} */ (`Try now — no sign-up`), () => /** @type {LocalizedString} */ (`Probar sin registro`), () => /** @type {LocalizedString} */ (`登録なしで試す`)));
export { guest_try_cta as "guest_try_cta" };

/** @typedef {{}} Guest_Try_ShortInputs */

/**
* | output |
* | --- |
* | "Try" |
**/
const guest_try_short = /** @type {__ParaglideOptionalMessage<Guest_Try_ShortInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_try_short", () => /** @type {LocalizedString} */ (`試用`), () => /** @type {LocalizedString} */ (`Try`), () => /** @type {LocalizedString} */ (`Probar`), () => /** @type {LocalizedString} */ (`試す`)));
export { guest_try_short as "guest_try_short" };

/** @typedef {{}} Guest_Try_SubInputs */

/**
* | output |
* | --- |
* | "Start a Socratic dialogue instantly, no account needed" |
**/
const guest_try_sub = /** @type {__ParaglideOptionalMessage<Guest_Try_SubInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guest_try_sub", () => /** @type {LocalizedString} */ (`不需註冊帳號，立即與蘇格拉底對話`), () => /** @type {LocalizedString} */ (`Start a Socratic dialogue instantly, no account needed`), () => /** @type {LocalizedString} */ (`Inicia un diálogo socrático al instante, sin crear cuenta`), () => /** @type {LocalizedString} */ (`アカウント不要で、すぐにソクラテス式対話を始められます`)));
export { guest_try_sub as "guest_try_sub" };

/** @typedef {{}} Guidance_AbsolutistInputs */

/**
* | output |
* | --- |
* | "I often want to know the right answer." |
**/
const guidance_absolutist = /** @type {__ParaglideOptionalMessage<Guidance_AbsolutistInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_absolutist", () => /** @type {LocalizedString} */ (`我常想知道這題的正確答案。`), () => /** @type {LocalizedString} */ (`I often want to know the right answer.`), () => /** @type {LocalizedString} */ (`A menudo quiero saber cuál es la respuesta correcta.`), () => /** @type {LocalizedString} */ (`この問いの正解を知りたいと思うことが多い。`)));
export { guidance_absolutist as "guidance_absolutist" };

/** @typedef {{}} Guidance_Absolutist_LabelInputs */

/**
* | output |
* | --- |
* | "More guidance" |
**/
const guidance_absolutist_label = /** @type {__ParaglideOptionalMessage<Guidance_Absolutist_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_absolutist_label", () => /** @type {LocalizedString} */ (`多一點引導`), () => /** @type {LocalizedString} */ (`More guidance`), () => /** @type {LocalizedString} */ (`Más apoyo`), () => /** @type {LocalizedString} */ (`ヒントを多めに`)));
export { guidance_absolutist_label as "guidance_absolutist_label" };

/** @typedef {{}} Guidance_AccountInputs */

/**
* | output |
* | --- |
* | "You can change this in Settings under Dialogue. Changes apply to new dialogues." |
**/
const guidance_account = /** @type {__ParaglideOptionalMessage<Guidance_AccountInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_account", () => /** @type {LocalizedString} */ (`可在「設定」的「對話體驗」調整，從下一場新對話生效。`), () => /** @type {LocalizedString} */ (`You can change this in Settings under Dialogue. Changes apply to new dialogues.`), () => /** @type {LocalizedString} */ (`Puedes cambiarlo en Diálogo dentro de Ajustes. Los cambios se aplican a los diálogos nuevos.`), () => /** @type {LocalizedString} */ (`「設定」の「対話」で変更できます。次に新しく始める対話から反映されます。`)));
export { guidance_account as "guidance_account" };

/** @typedef {{}} Guidance_ErrorInputs */

/**
* | output |
* | --- |
* | "Couldn’t save your choice. Please try again." |
**/
const guidance_error = /** @type {__ParaglideOptionalMessage<Guidance_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_error", () => /** @type {LocalizedString} */ (`無法儲存引導量，請再試一次。`), () => /** @type {LocalizedString} */ (`Couldn’t save your choice. Please try again.`), () => /** @type {LocalizedString} */ (`No se pudo guardar tu elección. Inténtalo de nuevo.`), () => /** @type {LocalizedString} */ (`ガイドの度合いを保存できませんでした。もう一度お試しください。`)));
export { guidance_error as "guidance_error" };

/** @typedef {{}} Guidance_EvaluativistInputs */

/**
* | output |
* | --- |
* | "Both sides may have a point, but one makes a stronger case." |
**/
const guidance_evaluativist = /** @type {__ParaglideOptionalMessage<Guidance_EvaluativistInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_evaluativist", () => /** @type {LocalizedString} */ (`兩邊都可能有對的地方，但一邊比較站得住腳。`), () => /** @type {LocalizedString} */ (`Both sides may have a point, but one makes a stronger case.`), () => /** @type {LocalizedString} */ (`Ambas partes pueden tener razón, pero una tiene argumentos más sólidos.`), () => /** @type {LocalizedString} */ (`両方に一理あるかもしれないけれど、どちらかのほうが説得力があると思う。`)));
export { guidance_evaluativist as "guidance_evaluativist" };

/** @typedef {{}} Guidance_Evaluativist_LabelInputs */

/**
* | output |
* | --- |
* | "Deeper challenge" |
**/
const guidance_evaluativist_label = /** @type {__ParaglideOptionalMessage<Guidance_Evaluativist_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_evaluativist_label", () => /** @type {LocalizedString} */ (`深入挑戰`), () => /** @type {LocalizedString} */ (`Deeper challenge`), () => /** @type {LocalizedString} */ (`Mayor desafío`), () => /** @type {LocalizedString} */ (`さらに深く考える`)));
export { guidance_evaluativist_label as "guidance_evaluativist_label" };

/** @typedef {{}} Guidance_GuestInputs */

/**
* | output |
* | --- |
* | "Your choice applies only to this dialogue. Start a new dialogue to choose again." |
**/
const guidance_guest = /** @type {__ParaglideOptionalMessage<Guidance_GuestInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_guest", () => /** @type {LocalizedString} */ (`這項選擇只適用於本次對話。開始新對話時可以重新選擇。`), () => /** @type {LocalizedString} */ (`Your choice applies only to this dialogue. Start a new dialogue to choose again.`), () => /** @type {LocalizedString} */ (`Tu elección solo se aplica a este diálogo. Inicia otro para volver a elegir.`), () => /** @type {LocalizedString} */ (`この選択は今回の対話にのみ適用されます。新しい対話を始めると、もう一度選べます。`)));
export { guidance_guest as "guidance_guest" };

/** @typedef {{}} Guidance_IntroInputs */

/**
* | output |
* | --- |
* | "Which sounds most like you? Choose how much guidance you want. Your choice won’t affect your score." |
**/
const guidance_intro = /** @type {__ParaglideOptionalMessage<Guidance_IntroInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_intro", () => /** @type {LocalizedString} */ (`哪一句最像你？選擇你希望得到的引導量。這不影響評分。`), () => /** @type {LocalizedString} */ (`Which sounds most like you? Choose how much guidance you want. Your choice won’t affect your score.`), () => /** @type {LocalizedString} */ (`¿Qué frase te describe mejor? Elige cuánto apoyo quieres. Tu elección no afecta a la puntuación.`), () => /** @type {LocalizedString} */ (`あなたの考えに一番近いものはどれですか？どの程度のガイドが欲しいかを選んでください。成績には影響しません。`)));
export { guidance_intro as "guidance_intro" };

/** @typedef {{}} Guidance_MultiplistInputs */

/**
* | output |
* | --- |
* | "I know there’s no single right answer. This is just my opinion and everyone is different." |
**/
const guidance_multiplist = /** @type {__ParaglideOptionalMessage<Guidance_MultiplistInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_multiplist", () => /** @type {LocalizedString} */ (`我知道沒有標準答案，但這只是我的看法，每個人都不一樣。`), () => /** @type {LocalizedString} */ (`I know there’s no single right answer. This is just my opinion and everyone is different.`), () => /** @type {LocalizedString} */ (`Sé que no hay una única respuesta correcta. Es solo mi opinión y cada persona piensa distinto.`), () => /** @type {LocalizedString} */ (`正解が一つではないのはわかる。でもこれは私の意見で、人それぞれだと思う。`)));
export { guidance_multiplist as "guidance_multiplist" };

/** @typedef {{}} Guidance_Multiplist_LabelInputs */

/**
* | output |
* | --- |
* | "Compare reasons" |
**/
const guidance_multiplist_label = /** @type {__ParaglideOptionalMessage<Guidance_Multiplist_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_multiplist_label", () => /** @type {LocalizedString} */ (`一起比較理由`), () => /** @type {LocalizedString} */ (`Compare reasons`), () => /** @type {LocalizedString} */ (`Comparar razones`), () => /** @type {LocalizedString} */ (`理由を一緒に比較`)));
export { guidance_multiplist_label as "guidance_multiplist_label" };

/** @typedef {{ level: NonNullable<unknown> }} Guidance_ReportInputs */

/**
* | output |
* | --- |
* | "Guidance for this dialogue · {level}" |
**/
const guidance_report = /** @type {__ParaglideMessage<Guidance_ReportInputs>} */ (/* @__PURE__ */ __paraglideMessage("guidance_report", i => /** @type {LocalizedString} */ (`本次引導量為${i?.level}`), i => /** @type {LocalizedString} */ (`Guidance for this dialogue · ${i?.level}`), i => /** @type {LocalizedString} */ (`Apoyo en este diálogo · ${i?.level}`), i => /** @type {LocalizedString} */ (`今回のガイドの度合いは「${i?.level}」です`)));
export { guidance_report as "guidance_report" };

/** @typedef {{}} Guidance_StartInputs */

/**
* | output |
* | --- |
* | "Start dialogue" |
**/
const guidance_start = /** @type {__ParaglideOptionalMessage<Guidance_StartInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_start", () => /** @type {LocalizedString} */ (`開始對話`), () => /** @type {LocalizedString} */ (`Start dialogue`), () => /** @type {LocalizedString} */ (`Iniciar diálogo`), () => /** @type {LocalizedString} */ (`対話を始める`)));
export { guidance_start as "guidance_start" };

/** @typedef {{}} Guidance_TitleInputs */

/**
* | output |
* | --- |
* | "Dialogue guidance" |
**/
const guidance_title = /** @type {__ParaglideOptionalMessage<Guidance_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("guidance_title", () => /** @type {LocalizedString} */ (`對話引導量`), () => /** @type {LocalizedString} */ (`Dialogue guidance`), () => /** @type {LocalizedString} */ (`Apoyo en el diálogo`), () => /** @type {LocalizedString} */ (`ガイドの度合い`)));
export { guidance_title as "guidance_title" };

/** @typedef {{}} Health_Credential_AdminInputs */

/**
* | output |
* | --- |
* | "Platform BYOK key" |
**/
const health_credential_admin = /** @type {__ParaglideOptionalMessage<Health_Credential_AdminInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_credential_admin", () => /** @type {LocalizedString} */ (`平台 BYOK key`), () => /** @type {LocalizedString} */ (`Platform BYOK key`), () => /** @type {LocalizedString} */ (`Clave BYOK de plataforma`), () => /** @type {LocalizedString} */ (`プラットフォーム BYOK キー`)));
export { health_credential_admin as "health_credential_admin" };

/** @typedef {{}} Health_Credential_PlatformInputs */

/**
* | output |
* | --- |
* | "Platform providers" |
**/
const health_credential_platform = /** @type {__ParaglideOptionalMessage<Health_Credential_PlatformInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_credential_platform", () => /** @type {LocalizedString} */ (`平台供應商`), () => /** @type {LocalizedString} */ (`Platform providers`), () => /** @type {LocalizedString} */ (`Proveedores de plataforma`), () => /** @type {LocalizedString} */ (`プラットフォームプロバイダー`)));
export { health_credential_platform as "health_credential_platform" };