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

/** @typedef {{}} Health_EmptyInputs */

/**
* | output |
* | --- |
* | "No provider status yet." |
**/
const health_empty = /** @type {__ParaglideOptionalMessage<Health_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_empty", () => /** @type {LocalizedString} */ (`目前沒有任何供應商狀態。`), () => /** @type {LocalizedString} */ (`No provider status yet.`), () => /** @type {LocalizedString} */ (`Todavía no hay estado de proveedores.`), () => /** @type {LocalizedString} */ (`プロバイダーの状態はまだありません。`)));
export { health_empty as "health_empty" };

/** @typedef {{}} Health_ErrorInputs */

/**
* | output |
* | --- |
* | "Health status is temporarily unreadable." |
**/
const health_error = /** @type {__ParaglideOptionalMessage<Health_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_error", () => /** @type {LocalizedString} */ (`健康狀態暫時讀不到。`), () => /** @type {LocalizedString} */ (`Health status is temporarily unreadable.`), () => /** @type {LocalizedString} */ (`El estado de salud no se puede leer ahora.`), () => /** @type {LocalizedString} */ (`ヘルス状態を一時的に取得できません。`)));
export { health_error as "health_error" };

/** @typedef {{}} Health_Failure_CreditInputs */

/**
* | output |
* | --- |
* | "Provider credits exhausted" |
**/
const health_failure_credit = /** @type {__ParaglideOptionalMessage<Health_Failure_CreditInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_failure_credit", () => /** @type {LocalizedString} */ (`供應商額度（credits）不足`), () => /** @type {LocalizedString} */ (`Provider credits exhausted`), () => /** @type {LocalizedString} */ (`Créditos del proveedor agotados`), () => /** @type {LocalizedString} */ (`プロバイダーのクレジットが不足しています`)));
export { health_failure_credit as "health_failure_credit" };

/** @typedef {{}} Health_Failure_GeneralInputs */

/**
* | output |
* | --- |
* | "Provider reported an error" |
**/
const health_failure_general = /** @type {__ParaglideOptionalMessage<Health_Failure_GeneralInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_failure_general", () => /** @type {LocalizedString} */ (`供應商發生錯誤`), () => /** @type {LocalizedString} */ (`Provider reported an error`), () => /** @type {LocalizedString} */ (`El proveedor reportó un error`), () => /** @type {LocalizedString} */ (`プロバイダーでエラーが発生しました`)));
export { health_failure_general as "health_failure_general" };

/** @typedef {{}} Health_Failure_QuotaInputs */

/**
* | output |
* | --- |
* | "Provider quota exhausted" |
**/
const health_failure_quota = /** @type {__ParaglideOptionalMessage<Health_Failure_QuotaInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_failure_quota", () => /** @type {LocalizedString} */ (`供應商配額用盡`), () => /** @type {LocalizedString} */ (`Provider quota exhausted`), () => /** @type {LocalizedString} */ (`Cuota del proveedor agotada`), () => /** @type {LocalizedString} */ (`プロバイダーのクォータを使い切りました`)));
export { health_failure_quota as "health_failure_quota" };

/** @typedef {{}} Health_Failure_Rate_LimitInputs */

/**
* | output |
* | --- |
* | "Provider is rate limiting requests" |
**/
const health_failure_rate_limit = /** @type {__ParaglideOptionalMessage<Health_Failure_Rate_LimitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_failure_rate_limit", () => /** @type {LocalizedString} */ (`供應商回報請求過多（速率限制）`), () => /** @type {LocalizedString} */ (`Provider is rate limiting requests`), () => /** @type {LocalizedString} */ (`El proveedor está limitando las solicitudes`), () => /** @type {LocalizedString} */ (`プロバイダーがリクエスト過多（レート制限）を返しています`)));
export { health_failure_rate_limit as "health_failure_rate_limit" };

/** @typedef {{ n: NonNullable<unknown> }} Health_FailuresInputs */

/**
* | output |
* | --- |
* | "{n} consecutive failures" |
**/
const health_failures = /** @type {__ParaglideMessage<Health_FailuresInputs>} */ (/* @__PURE__ */ __paraglideMessage("health_failures", i => /** @type {LocalizedString} */ (`連續失敗 ${i?.n}`), i => /** @type {LocalizedString} */ (`${i?.n} consecutive failures`), i => /** @type {LocalizedString} */ (`${i?.n} fallos consecutivos`), i => /** @type {LocalizedString} */ (`連続失敗 ${i?.n}`)));
export { health_failures as "health_failures" };

/** @typedef {{ n: NonNullable<unknown> }} Health_In_FlightInputs */

/**
* | output |
* | --- |
* | "{n} in flight" |
**/
const health_in_flight = /** @type {__ParaglideMessage<Health_In_FlightInputs>} */ (/* @__PURE__ */ __paraglideMessage("health_in_flight", i => /** @type {LocalizedString} */ (`進行中 ${i?.n}`), i => /** @type {LocalizedString} */ (`${i?.n} in flight`), i => /** @type {LocalizedString} */ (`${i?.n} en curso`), i => /** @type {LocalizedString} */ (`処理中 ${i?.n}`)));
export { health_in_flight as "health_in_flight" };

/** @typedef {{}} Health_Ledger_DegradedInputs */

/**
* | output |
* | --- |
* | "AI routing status is temporarily incomplete; the data below may be missing entries." |
**/
const health_ledger_degraded = /** @type {__ParaglideOptionalMessage<Health_Ledger_DegradedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("health_ledger_degraded", () => /** @type {LocalizedString} */ (`AI 路由狀態暫時無法完整讀取，以下資料可能缺漏。`), () => /** @type {LocalizedString} */ (`AI routing status is temporarily incomplete; the data below may be missing entries.`), () => /** @type {LocalizedString} */ (`El estado del enrutamiento de IA está temporalmente incompleto; los datos pueden faltar.`), () => /** @type {LocalizedString} */ (`AI ルーティングの状態を一時的に完全には取得できません。以下のデータに欠落がある可能性があります。`)));
export { health_ledger_degraded as "health_ledger_degraded" };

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