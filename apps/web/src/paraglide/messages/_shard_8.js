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

/** @typedef {{}} Hero_Chip_JoinInputs */

/**
* | output |
* | --- |
* | "Join with a code" |
**/
const hero_chip_join = /** @type {__ParaglideOptionalMessage<Hero_Chip_JoinInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("hero_chip_join", () => /** @type {LocalizedString} */ (`用邀請碼加入`), () => /** @type {LocalizedString} */ (`Join with a code`), () => /** @type {LocalizedString} */ (`Unirse con código`), () => /** @type {LocalizedString} */ (`コードで参加`)));
export { hero_chip_join as "hero_chip_join" };

/** @typedef {{}} Home_AllInputs */

/**
* | output |
* | --- |
* | "All →" |
**/
const home_all = /** @type {__ParaglideOptionalMessage<Home_AllInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_all", () => /** @type {LocalizedString} */ (`全部 →`), () => /** @type {LocalizedString} */ (`All →`), () => /** @type {LocalizedString} */ (`Todo →`), () => /** @type {LocalizedString} */ (`すべて →`)));
export { home_all as "home_all" };

/** @typedef {{}} Home_Classroom_FeedInputs */

/**
* | output |
* | --- |
* | "Classroom activity" |
**/
const home_classroom_feed = /** @type {__ParaglideOptionalMessage<Home_Classroom_FeedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_classroom_feed", () => /** @type {LocalizedString} */ (`教室動態`), () => /** @type {LocalizedString} */ (`Classroom activity`), () => /** @type {LocalizedString} */ (`Actividad de aulas`), () => /** @type {LocalizedString} */ (`教室の動き`)));
export { home_classroom_feed as "home_classroom_feed" };

/** @typedef {{}} Home_ContinueInputs */

/**
* | output |
* | --- |
* | "Continue →" |
**/
const home_continue = /** @type {__ParaglideOptionalMessage<Home_ContinueInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_continue", () => /** @type {LocalizedString} */ (`繼續 →`), () => /** @type {LocalizedString} */ (`Continue →`), () => /** @type {LocalizedString} */ (`Continuar →`), () => /** @type {LocalizedString} */ (`続ける →`)));
export { home_continue as "home_continue" };

/** @typedef {{}} Home_Enter_ClassroomInputs */

/**
* | output |
* | --- |
* | "Enter the classroom" |
**/
const home_enter_classroom = /** @type {__ParaglideOptionalMessage<Home_Enter_ClassroomInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_enter_classroom", () => /** @type {LocalizedString} */ (`進入教室`), () => /** @type {LocalizedString} */ (`Enter the classroom`), () => /** @type {LocalizedString} */ (`Entrar a la clase`), () => /** @type {LocalizedString} */ (`教室に入る`)));
export { home_enter_classroom as "home_enter_classroom" };

/** @typedef {{}} Home_EyebrowInputs */

/**
* | output |
* | --- |
* | "Welcome back" |
**/
const home_eyebrow = /** @type {__ParaglideOptionalMessage<Home_EyebrowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_eyebrow", () => /** @type {LocalizedString} */ (`歡迎回來`), () => /** @type {LocalizedString} */ (`Welcome back`), () => /** @type {LocalizedString} */ (`Bienvenido de nuevo`), () => /** @type {LocalizedString} */ (`おかえりなさい`)));
export { home_eyebrow as "home_eyebrow" };

/** @typedef {{}} Home_Go_ChatInputs */

/**
* | output |
* | --- |
* | "Go to Ask" |
**/
const home_go_chat = /** @type {__ParaglideOptionalMessage<Home_Go_ChatInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_go_chat", () => /** @type {LocalizedString} */ (`前往提問區`), () => /** @type {LocalizedString} */ (`Go to Ask`), () => /** @type {LocalizedString} */ (`Ir a Preguntar`), () => /** @type {LocalizedString} */ (`問いへ進む`)));
export { home_go_chat as "home_go_chat" };

/** @typedef {{}} Home_Go_ClassroomsInputs */

/**
* | output |
* | --- |
* | "Go to classrooms" |
**/
const home_go_classrooms = /** @type {__ParaglideOptionalMessage<Home_Go_ClassroomsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_go_classrooms", () => /** @type {LocalizedString} */ (`前往教室`), () => /** @type {LocalizedString} */ (`Go to classrooms`), () => /** @type {LocalizedString} */ (`Ir a las aulas`), () => /** @type {LocalizedString} */ (`教室へ進む`)));
export { home_go_classrooms as "home_go_classrooms" };

/** @typedef {{ greeting: NonNullable<unknown>, name: NonNullable<unknown> }} Home_GreetingInputs */

/**
* | output |
* | --- |
* | "{greeting}, {name}" |
**/
const home_greeting = /** @type {__ParaglideMessage<Home_GreetingInputs>} */ (/* @__PURE__ */ __paraglideMessage("home_greeting", i => /** @type {LocalizedString} */ (`${i?.greeting}，${i?.name}`), i => /** @type {LocalizedString} */ (`${i?.greeting}, ${i?.name}`), i => /** @type {LocalizedString} */ (`${i?.greeting}, ${i?.name}`), i => /** @type {LocalizedString} */ (`${i?.greeting}、${i?.name}`)));
export { home_greeting as "home_greeting" };

/** @typedef {{}} Home_Manage_ClassroomsInputs */

/**
* | output |
* | --- |
* | "Manage classrooms" |
**/
const home_manage_classrooms = /** @type {__ParaglideOptionalMessage<Home_Manage_ClassroomsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_manage_classrooms", () => /** @type {LocalizedString} */ (`管理教室`), () => /** @type {LocalizedString} */ (`Manage classrooms`), () => /** @type {LocalizedString} */ (`Gestionar aulas`), () => /** @type {LocalizedString} */ (`教室を管理`)));
export { home_manage_classrooms as "home_manage_classrooms" };

/** @typedef {{}} Home_Open_ClassroomInputs */

/**
* | output |
* | --- |
* | "Open a new classroom" |
**/
const home_open_classroom = /** @type {__ParaglideOptionalMessage<Home_Open_ClassroomInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_open_classroom", () => /** @type {LocalizedString} */ (`開新的教室`), () => /** @type {LocalizedString} */ (`Open a new classroom`), () => /** @type {LocalizedString} */ (`Abrir una nueva clase`), () => /** @type {LocalizedString} */ (`新しい教室を開く`)));
export { home_open_classroom as "home_open_classroom" };

/** @typedef {{}} Home_PlaceholderInputs */

/**
* | output |
* | --- |
* | "Type a question you want to think through…" |
**/
const home_placeholder = /** @type {__ParaglideOptionalMessage<Home_PlaceholderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_placeholder", () => /** @type {LocalizedString} */ (`輸入一個你想想清楚的問題…`), () => /** @type {LocalizedString} */ (`Type a question you want to think through…`), () => /** @type {LocalizedString} */ (`Escribe una pregunta que quieras pensar a fondo…`), () => /** @type {LocalizedString} */ (`整理したい質問を入力…`)));
export { home_placeholder as "home_placeholder" };

/** @typedef {{}} Home_QuestionInputs */

/**
* | output |
* | --- |
* | "What would you like to question today?" |
**/
const home_question = /** @type {__ParaglideOptionalMessage<Home_QuestionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_question", () => /** @type {LocalizedString} */ (`今天，想追問什麼問題？`), () => /** @type {LocalizedString} */ (`What would you like to question today?`), () => /** @type {LocalizedString} */ (`¿Qué quieres cuestionar hoy?`), () => /** @type {LocalizedString} */ (`今日は、どんな問いを追いかけますか？`)));
export { home_question as "home_question" };

/** @typedef {{}} Home_QuoteInputs */

/**
* | output |
* | --- |
* | "The unexamined life is not worth living." |
**/
const home_quote = /** @type {__ParaglideOptionalMessage<Home_QuoteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_quote", () => /** @type {LocalizedString} */ (`未經審視的人生，不值得活。`), () => /** @type {LocalizedString} */ (`The unexamined life is not worth living.`), () => /** @type {LocalizedString} */ (`Una vida sin examen no merece ser vivida.`), () => /** @type {LocalizedString} */ (`検証されぬ人生は、生きるに値しない。`)));
export { home_quote as "home_quote" };

/** @typedef {{}} Home_Recent_ChatsInputs */

/**
* | output |
* | --- |
* | "Recent chats" |
**/
const home_recent_chats = /** @type {__ParaglideOptionalMessage<Home_Recent_ChatsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_recent_chats", () => /** @type {LocalizedString} */ (`最近的對話`), () => /** @type {LocalizedString} */ (`Recent chats`), () => /** @type {LocalizedString} */ (`Chats recientes`), () => /** @type {LocalizedString} */ (`最近のチャット`)));
export { home_recent_chats as "home_recent_chats" };

/** @typedef {{}} Home_ResumeInputs */

/**
* | output |
* | --- |
* | "Pick up where you left off" |
**/
const home_resume = /** @type {__ParaglideOptionalMessage<Home_ResumeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("home_resume", () => /** @type {LocalizedString} */ (`繼續上次的對話`), () => /** @type {LocalizedString} */ (`Pick up where you left off`), () => /** @type {LocalizedString} */ (`Retoma tu última conversación`), () => /** @type {LocalizedString} */ (`続きから再開`)));
export { home_resume as "home_resume" };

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