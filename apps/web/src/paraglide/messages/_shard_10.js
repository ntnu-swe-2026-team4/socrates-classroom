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

/** @typedef {{}} Health_Ledger_HealthyInputs */

/**
* | output |
* | --- |
* | "AI routing is healthy; no provider is cooling down." |
**/
const health_ledger_healthy = /** @type {__ParaglideOptionalMessage<Health_Ledger_HealthyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_ledger_healthy", () => /** @type {LocalizedString} */ (`AI 路由正常，目前沒有冷卻中的供應商。`), () => /** @type {LocalizedString} */ (`AI routing is healthy; no provider is cooling down.`), () => /** @type {LocalizedString} */ (`El enrutamiento de IA está sano; ningún proveedor está en enfriamiento.`), () => /** @type {LocalizedString} */ (`AI ルーティングは正常です。クールダウン中のプロバイダーはありません。`)));
export { health_ledger_healthy as "health_ledger_healthy" };

/** @typedef {{}} Health_Ledger_TitleInputs */

/**
* | output |
* | --- |
* | "AI provider routing" |
**/
const health_ledger_title = /** @type {__ParaglideOptionalMessage<Health_Ledger_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_ledger_title", () => /** @type {LocalizedString} */ (`AI 供應商路由`), () => /** @type {LocalizedString} */ (`AI provider routing`), () => /** @type {LocalizedString} */ (`Enrutamiento de proveedores de IA`), () => /** @type {LocalizedString} */ (`AI プロバイダーのルーティング`)));
export { health_ledger_title as "health_ledger_title" };

/** @typedef {{}} Health_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading…" |
**/
const health_loading = /** @type {__ParaglideOptionalMessage<Health_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_loading", () => /** @type {LocalizedString} */ (`載入中…`), () => /** @type {LocalizedString} */ (`Loading…`), () => /** @type {LocalizedString} */ (`Cargando…`), () => /** @type {LocalizedString} */ (`読み込み中…`)));
export { health_loading as "health_loading" };

/** @typedef {{}} Health_Panel_TitleInputs */

/**
* | output |
* | --- |
* | "System health" |
**/
const health_panel_title = /** @type {__ParaglideOptionalMessage<Health_Panel_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_panel_title", () => /** @type {LocalizedString} */ (`系統健康`), () => /** @type {LocalizedString} */ (`System health`), () => /** @type {LocalizedString} */ (`Salud del sistema`), () => /** @type {LocalizedString} */ (`システムヘルス`)));
export { health_panel_title as "health_panel_title" };

/** @typedef {{}} Health_RetryInputs */

/**
* | output |
* | --- |
* | "Retry" |
**/
const health_retry = /** @type {__ParaglideOptionalMessage<Health_RetryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_retry", () => /** @type {LocalizedString} */ (`重試`), () => /** @type {LocalizedString} */ (`Retry`), () => /** @type {LocalizedString} */ (`Reintentar`), () => /** @type {LocalizedString} */ (`再試行`)));
export { health_retry as "health_retry" };

/** @typedef {{}} Health_State_CooldownInputs */

/**
* | output |
* | --- |
* | "The AI service is temporarily busy; it will recover on its own." |
**/
const health_state_cooldown = /** @type {__ParaglideOptionalMessage<Health_State_CooldownInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_state_cooldown", () => /** @type {LocalizedString} */ (`AI 服務暫時忙碌，稍後會自動恢復。`), () => /** @type {LocalizedString} */ (`The AI service is temporarily busy; it will recover on its own.`), () => /** @type {LocalizedString} */ (`El servicio de IA está temporalmente ocupado; se recuperará solo.`), () => /** @type {LocalizedString} */ (`AI サービスは一時的に混雑しています。しばらくすると自動的に回復します。`)));
export { health_state_cooldown as "health_state_cooldown" };

/** @typedef {{}} Health_State_ReadyInputs */

/**
* | output |
* | --- |
* | "Serving normally" |
**/
const health_state_ready = /** @type {__ParaglideOptionalMessage<Health_State_ReadyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_state_ready", () => /** @type {LocalizedString} */ (`正常服務中`), () => /** @type {LocalizedString} */ (`Serving normally`), () => /** @type {LocalizedString} */ (`Sirviendo con normalidad`), () => /** @type {LocalizedString} */ (`正常に稼働中`)));
export { health_state_ready as "health_state_ready" };

/** @typedef {{}} Health_Storage_CriticalInputs */

/**
* | output |
* | --- |
* | "Storage is near the D1 limit; writes will soon fail. Clean up or shard now." |
**/
const health_storage_critical = /** @type {__ParaglideOptionalMessage<Health_Storage_CriticalInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_storage_critical", () => /** @type {LocalizedString} */ (`空間接近 D1 上限，寫入即將失敗，請立即清理或分片。`), () => /** @type {LocalizedString} */ (`Storage is near the D1 limit; writes will soon fail. Clean up or shard now.`), () => /** @type {LocalizedString} */ (`El espacio está cerca del límite de D1; las escrituras fallarán pronto. Limpia o divide ahora.`), () => /** @type {LocalizedString} */ (`容量が D1 の上限に近づいており、書き込みがまもなく失敗します。今すぐ整理またはシャーディングしてください。`)));
export { health_storage_critical as "health_storage_critical" };

/** @typedef {{}} Health_Storage_OkInputs */

/**
* | output |
* | --- |
* | "Plenty of headroom." |
**/
const health_storage_ok = /** @type {__ParaglideOptionalMessage<Health_Storage_OkInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_storage_ok", () => /** @type {LocalizedString} */ (`空間充裕。`), () => /** @type {LocalizedString} */ (`Plenty of headroom.`), () => /** @type {LocalizedString} */ (`Hay espacio de sobra.`), () => /** @type {LocalizedString} */ (`容量に余裕があります。`)));
export { health_storage_ok as "health_storage_ok" };

/** @typedef {{}} Health_Storage_TitleInputs */

/**
* | output |
* | --- |
* | "Database storage (D1)" |
**/
const health_storage_title = /** @type {__ParaglideOptionalMessage<Health_Storage_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_storage_title", () => /** @type {LocalizedString} */ (`資料庫空間（D1）`), () => /** @type {LocalizedString} */ (`Database storage (D1)`), () => /** @type {LocalizedString} */ (`Almacenamiento de la base de datos (D1)`), () => /** @type {LocalizedString} */ (`データベース容量（D1）`)));
export { health_storage_title as "health_storage_title" };

/** @typedef {{}} Health_Storage_UnknownInputs */

/**
* | output |
* | --- |
* | "Database size is temporarily unreadable." |
**/
const health_storage_unknown = /** @type {__ParaglideOptionalMessage<Health_Storage_UnknownInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_storage_unknown", () => /** @type {LocalizedString} */ (`暫時無法讀取資料庫大小。`), () => /** @type {LocalizedString} */ (`Database size is temporarily unreadable.`), () => /** @type {LocalizedString} */ (`El tamaño de la base de datos no se puede leer ahora.`), () => /** @type {LocalizedString} */ (`データベースサイズを一時的に取得できません。`)));
export { health_storage_unknown as "health_storage_unknown" };

/** @typedef {{ used: NonNullable<unknown>, limit: NonNullable<unknown>, percent: NonNullable<unknown> }} Health_Storage_UsageInputs */

/**
* | output |
* | --- |
* | "{used} of {limit} used ({percent})" |
**/
const health_storage_usage = /** @type {__ParaglideMessage<Health_Storage_UsageInputs>} */ (/* @__PURE__ */ __paraglideMessage("health_storage_usage", i => /** @type {LocalizedString} */ (`已用 ${i?.used} / ${i?.limit}（${i?.percent}）`), i => /** @type {LocalizedString} */ (`${i?.used} of ${i?.limit} used (${i?.percent})`), i => /** @type {LocalizedString} */ (`${i?.used} de ${i?.limit} usados (${i?.percent})`), i => /** @type {LocalizedString} */ (`使用済み ${i?.used} / ${i?.limit}（${i?.percent}）`)));
export { health_storage_usage as "health_storage_usage" };

/** @typedef {{}} Health_Storage_WarningInputs */

/**
* | output |
* | --- |
* | "Storage is filling up; start planning data cleanup or sharding." |
**/
const health_storage_warning = /** @type {__ParaglideOptionalMessage<Health_Storage_WarningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_storage_warning", () => /** @type {LocalizedString} */ (`空間漸滿，請開始規劃資料清理或分片。`), () => /** @type {LocalizedString} */ (`Storage is filling up; start planning data cleanup or sharding.`), () => /** @type {LocalizedString} */ (`El almacenamiento se está llenando; planifica la limpieza o el particionado de datos.`), () => /** @type {LocalizedString} */ (`容量が埋まりつつあります。データの整理やシャーディングを計画してください。`)));
export { health_storage_warning as "health_storage_warning" };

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

/** @typedef {{ minutes: NonNullable<unknown> }} Identity_Bind_Email_HintInputs */

/**
* | output |
* | --- |
* | "We will send a verification email. Open its link within {minutes} minutes to finish linking; your linked third-party sign-in keeps working." |
**/
const identity_bind_email_hint = /** @type {__ParaglideMessage<Identity_Bind_Email_HintInputs>} */ (/* @__PURE__ */ __paraglideMessage("identity_bind_email_hint", i => /** @type {LocalizedString} */ (`送出後會寄出驗證信，${i?.minutes} 分鐘內點信中的連結才會完成綁定；已綁的第三方登入不受影響。`), i => /** @type {LocalizedString} */ (`We will send a verification email. Open its link within ${i?.minutes} minutes to finish linking; your linked third-party sign-in keeps working.`), i => /** @type {LocalizedString} */ (`Enviaremos un correo de verificación. Abre su enlace en los próximos ${i?.minutes} minutos para terminar de vincularlo; tu acceso externo vinculado sigue funcionando.`), i => /** @type {LocalizedString} */ (`確認メールを送信します。${i?.minutes} 分以内にそのリンクを開くと紐付けが完了します。紐付け済みの外部サインインはそのまま使えます。`)));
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

/** @typedef {{}} Identity_Bind_Pending_CancelInputs */

/**
* | output |
* | --- |
* | "Cancel linking" |
**/
const identity_bind_pending_cancel = /** @type {__ParaglideOptionalMessage<Identity_Bind_Pending_CancelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_bind_pending_cancel", () => /** @type {LocalizedString} */ (`取消綁定`), () => /** @type {LocalizedString} */ (`Cancel linking`), () => /** @type {LocalizedString} */ (`Cancelar la vinculación`), () => /** @type {LocalizedString} */ (`紐付けを取り消す`)));
export { identity_bind_pending_cancel as "identity_bind_pending_cancel" };

/** @typedef {{ email: NonNullable<unknown>, minutes: NonNullable<unknown> }} Identity_Bind_Pending_HintInputs */

/**
* | output |
* | --- |
* | "We sent a verification link to {email}. Open it within {minutes} minutes to finish linking; until then the address does not belong to your account." |
**/
const identity_bind_pending_hint = /** @type {__ParaglideMessage<Identity_Bind_Pending_HintInputs>} */ (/* @__PURE__ */ __paraglideMessage("identity_bind_pending_hint", i => /** @type {LocalizedString} */ (`驗證信已寄到 ${i?.email}；${i?.minutes} 分鐘內點信中的連結才會完成綁定，在那之前這個信箱不屬於你的帳號。`), i => /** @type {LocalizedString} */ (`We sent a verification link to ${i?.email}. Open it within ${i?.minutes} minutes to finish linking; until then the address does not belong to your account.`), i => /** @type {LocalizedString} */ (`Enviamos un enlace de verificación a ${i?.email}. Ábrelo en los próximos ${i?.minutes} minutos para terminar de vincularlo; hasta entonces la dirección no pertenece a tu cuenta.`), i => /** @type {LocalizedString} */ (`確認メールを ${i?.email} に送信しました。${i?.minutes} 分以内にリンクを開くと紐付けが完了します。それまでは、このアドレスはあなたのアカウントに属していません。`)));
export { identity_bind_pending_hint as "identity_bind_pending_hint" };

/** @typedef {{}} Identity_Bind_Pending_TitleInputs */

/**
* | output |
* | --- |
* | "Email awaiting verification" |
**/
const identity_bind_pending_title = /** @type {__ParaglideOptionalMessage<Identity_Bind_Pending_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("identity_bind_pending_title", () => /** @type {LocalizedString} */ (`Email 綁定待驗證`), () => /** @type {LocalizedString} */ (`Email awaiting verification`), () => /** @type {LocalizedString} */ (`Correo pendiente de verificación`), () => /** @type {LocalizedString} */ (`メールアドレスの紐付け承認待ち`)));
export { identity_bind_pending_title as "identity_bind_pending_title" };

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