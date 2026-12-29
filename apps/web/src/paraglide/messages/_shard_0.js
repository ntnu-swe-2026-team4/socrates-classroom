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

/** @typedef {{}} Account_LogoutInputs */

/**
* | output |
* | --- |
* | "Sign out" |
**/
const account_logout = /** @type {__ParaglideOptionalMessage<Account_LogoutInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("account_logout", () => /** @type {LocalizedString} */ (`登出`), () => /** @type {LocalizedString} */ (`Sign out`), () => /** @type {LocalizedString} */ (`Salir`), () => /** @type {LocalizedString} */ (`サインアウト`)));
export { account_logout as "account_logout" };

/** @typedef {{}} Account_Name_HintInputs */

/**
* | output |
* | --- |
* | "Teachers and classmates see this name in classrooms." |
**/
const account_name_hint = /** @type {__ParaglideOptionalMessage<Account_Name_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("account_name_hint", () => /** @type {LocalizedString} */ (`老師和同學在教室裡會看到這個名字。`), () => /** @type {LocalizedString} */ (`Teachers and classmates see this name in classrooms.`), () => /** @type {LocalizedString} */ (`Docentes y compañeros verán este nombre en las aulas.`), () => /** @type {LocalizedString} */ (`教師やクラスメイトに表示される名前です。`)));
export { account_name_hint as "account_name_hint" };

/** @typedef {{}} Account_RoleInputs */

/**
* | output |
* | --- |
* | "Signed in as" |
**/
const account_role = /** @type {__ParaglideOptionalMessage<Account_RoleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("account_role", () => /** @type {LocalizedString} */ (`登入身分`), () => /** @type {LocalizedString} */ (`Signed in as`), () => /** @type {LocalizedString} */ (`Sesión como`), () => /** @type {LocalizedString} */ (`サインイン中の身分`)));
export { account_role as "account_role" };

/** @typedef {{}} Account_TitleInputs */

/**
* | output |
* | --- |
* | "Account" |
**/
const account_title = /** @type {__ParaglideOptionalMessage<Account_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("account_title", () => /** @type {LocalizedString} */ (`帳號`), () => /** @type {LocalizedString} */ (`Account`), () => /** @type {LocalizedString} */ (`Cuenta`), () => /** @type {LocalizedString} */ (`アカウント`)));
export { account_title as "account_title" };

/** @typedef {{}} Activity_Code_HintInputs */

/**
* | output |
* | --- |
* | "Students enter this activity code or scan the QR code to enter this exact activity. It stops working as soon as the activity finishes." |
**/
const activity_code_hint = /** @type {__ParaglideOptionalMessage<Activity_Code_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("activity_code_hint", () => /** @type {LocalizedString} */ (`學生輸入這組活動邀請碼或掃描 QR code，就會直接進入這場活動；活動結束後立即失效。`), () => /** @type {LocalizedString} */ (`Students enter this activity code or scan the QR code to enter this exact activity. It stops working as soon as the activity finishes.`), () => /** @type {LocalizedString} */ (`El alumnado introduce este código de actividad o escanea el código QR para entrar en esta actividad concreta. Deja de funcionar en cuanto termina la actividad.`), () => /** @type {LocalizedString} */ (`生徒はこの活動コードを入力するか QR コードを読み取ると、この活動に直接参加できます。活動が終了すると直ちに無効になります。`)));
export { activity_code_hint as "activity_code_hint" };

/** @typedef {{}} Activity_Code_TitleInputs */

/**
* | output |
* | --- |
* | "Activity invite code" |
**/
const activity_code_title = /** @type {__ParaglideOptionalMessage<Activity_Code_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("activity_code_title", () => /** @type {LocalizedString} */ (`活動邀請碼`), () => /** @type {LocalizedString} */ (`Activity invite code`), () => /** @type {LocalizedString} */ (`Código de actividad`), () => /** @type {LocalizedString} */ (`活動の招待コード`)));
export { activity_code_title as "activity_code_title" };

/** @typedef {{ minutes: NonNullable<unknown> }} Activity_Idle_Timeout_CurrentInputs */

/**
* | output |
* | --- |
* | "Idle threshold: {minutes} min" |
**/
const activity_idle_timeout_current = /** @type {__ParaglideMessage<Activity_Idle_Timeout_CurrentInputs>} */ (/* @__PURE__ */ __paraglideMessage("activity_idle_timeout_current", i => /** @type {LocalizedString} */ (`閒置門檻：${i?.minutes} 分鐘`), i => /** @type {LocalizedString} */ (`Idle threshold: ${i?.minutes} min`), i => /** @type {LocalizedString} */ (`Umbral de inactividad: ${i?.minutes} min`), i => /** @type {LocalizedString} */ (`アイドルしきい値：${i?.minutes} 分`)));
export { activity_idle_timeout_current as "activity_idle_timeout_current" };

/** @typedef {{}} Activity_Idle_Timeout_HintInputs */

/**
* | output |
* | --- |
* | "Defaults to 5 minutes; enter a whole number from 1 to 120." |
**/
const activity_idle_timeout_hint = /** @type {__ParaglideOptionalMessage<Activity_Idle_Timeout_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("activity_idle_timeout_hint", () => /** @type {LocalizedString} */ (`預設 5 分鐘，可設定 1–120 分鐘。`), () => /** @type {LocalizedString} */ (`Defaults to 5 minutes; enter a whole number from 1 to 120.`), () => /** @type {LocalizedString} */ (`Predeterminado: 5 minutos; introduce un número entero del 1 al 120.`), () => /** @type {LocalizedString} */ (`既定は5分です。1〜120の整数を入力してください。`)));
export { activity_idle_timeout_hint as "activity_idle_timeout_hint" };

/** @typedef {{}} Activity_Idle_Timeout_InvalidInputs */

/**
* | output |
* | --- |
* | "Enter a whole number from 1 to 120." |
**/
const activity_idle_timeout_invalid = /** @type {__ParaglideOptionalMessage<Activity_Idle_Timeout_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("activity_idle_timeout_invalid", () => /** @type {LocalizedString} */ (`請輸入 1 到 120 的整數。`), () => /** @type {LocalizedString} */ (`Enter a whole number from 1 to 120.`), () => /** @type {LocalizedString} */ (`Introduce un número entero del 1 al 120.`), () => /** @type {LocalizedString} */ (`1〜120の整数を入力してください。`)));
export { activity_idle_timeout_invalid as "activity_idle_timeout_invalid" };

/** @typedef {{}} Activity_Idle_Timeout_LabelInputs */

/**
* | output |
* | --- |
* | "Student idle threshold (minutes)" |
**/
const activity_idle_timeout_label = /** @type {__ParaglideOptionalMessage<Activity_Idle_Timeout_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("activity_idle_timeout_label", () => /** @type {LocalizedString} */ (`學生閒置門檻（分鐘）`), () => /** @type {LocalizedString} */ (`Student idle threshold (minutes)`), () => /** @type {LocalizedString} */ (`Umbral de inactividad del estudiante (minutos)`), () => /** @type {LocalizedString} */ (`生徒のアイドル判定（分）`)));
export { activity_idle_timeout_label as "activity_idle_timeout_label" };

/** @typedef {{}} Activity_Idle_Timeout_SaveInputs */

/**
* | output |
* | --- |
* | "Save threshold" |
**/
const activity_idle_timeout_save = /** @type {__ParaglideOptionalMessage<Activity_Idle_Timeout_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("activity_idle_timeout_save", () => /** @type {LocalizedString} */ (`儲存門檻`), () => /** @type {LocalizedString} */ (`Save threshold`), () => /** @type {LocalizedString} */ (`Guardar umbral`), () => /** @type {LocalizedString} */ (`しきい値を保存`)));
export { activity_idle_timeout_save as "activity_idle_timeout_save" };

/** @typedef {{}} Activity_Idle_Timeout_SavedInputs */

/**
* | output |
* | --- |
* | "Idle threshold saved" |
**/
const activity_idle_timeout_saved = /** @type {__ParaglideOptionalMessage<Activity_Idle_Timeout_SavedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("activity_idle_timeout_saved", () => /** @type {LocalizedString} */ (`已儲存閒置門檻`), () => /** @type {LocalizedString} */ (`Idle threshold saved`), () => /** @type {LocalizedString} */ (`Umbral de inactividad guardado`), () => /** @type {LocalizedString} */ (`アイドルしきい値を保存しました`)));
export { activity_idle_timeout_saved as "activity_idle_timeout_saved" };

/** @typedef {{}} Admin_Audit_ActorInputs */

/**
* | output |
* | --- |
* | "Actor" |
**/
const admin_audit_actor = /** @type {__ParaglideOptionalMessage<Admin_Audit_ActorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_actor", () => /** @type {LocalizedString} */ (`操作者`), () => /** @type {LocalizedString} */ (`Actor`), () => /** @type {LocalizedString} */ (`Autor`), () => /** @type {LocalizedString} */ (`操作者`)));
export { admin_audit_actor as "admin_audit_actor" };

/** @typedef {{}} Admin_Audit_Actor_RemovedInputs */

/**
* | output |
* | --- |
* | "account deleted" |
**/
const admin_audit_actor_removed = /** @type {__ParaglideOptionalMessage<Admin_Audit_Actor_RemovedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_actor_removed", () => /** @type {LocalizedString} */ (`帳號已刪除`), () => /** @type {LocalizedString} */ (`account deleted`), () => /** @type {LocalizedString} */ (`cuenta eliminada`), () => /** @type {LocalizedString} */ (`アカウント削除済み`)));
export { admin_audit_actor_removed as "admin_audit_actor_removed" };

/** @typedef {{}} Admin_Audit_AfterInputs */

/**
* | output |
* | --- |
* | "After" |
**/
const admin_audit_after = /** @type {__ParaglideOptionalMessage<Admin_Audit_AfterInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_after", () => /** @type {LocalizedString} */ (`後`), () => /** @type {LocalizedString} */ (`After`), () => /** @type {LocalizedString} */ (`Después`), () => /** @type {LocalizedString} */ (`変更後`)));
export { admin_audit_after as "admin_audit_after" };

/** @typedef {{}} Admin_Audit_ApplyInputs */

/**
* | output |
* | --- |
* | "Apply filters" |
**/
const admin_audit_apply = /** @type {__ParaglideOptionalMessage<Admin_Audit_ApplyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_apply", () => /** @type {LocalizedString} */ (`套用篩選`), () => /** @type {LocalizedString} */ (`Apply filters`), () => /** @type {LocalizedString} */ (`Aplicar filtros`), () => /** @type {LocalizedString} */ (`絞り込みを適用`)));
export { admin_audit_apply as "admin_audit_apply" };

/** @typedef {{}} Admin_Audit_BeforeInputs */

/**
* | output |
* | --- |
* | "Before" |
**/
const admin_audit_before = /** @type {__ParaglideOptionalMessage<Admin_Audit_BeforeInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_before", () => /** @type {LocalizedString} */ (`前`), () => /** @type {LocalizedString} */ (`Before`), () => /** @type {LocalizedString} */ (`Antes`), () => /** @type {LocalizedString} */ (`変更前`)));
export { admin_audit_before as "admin_audit_before" };

/** @typedef {{}} Admin_Audit_ClearInputs */

/**
* | output |
* | --- |
* | "Clear" |
**/
const admin_audit_clear = /** @type {__ParaglideOptionalMessage<Admin_Audit_ClearInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_clear", () => /** @type {LocalizedString} */ (`清除`), () => /** @type {LocalizedString} */ (`Clear`), () => /** @type {LocalizedString} */ (`Limpiar`), () => /** @type {LocalizedString} */ (`クリア`)));
export { admin_audit_clear as "admin_audit_clear" };

/** @typedef {{}} Admin_Audit_DiffInputs */

/**
* | output |
* | --- |
* | "Change summary" |
**/
const admin_audit_diff = /** @type {__ParaglideOptionalMessage<Admin_Audit_DiffInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_diff", () => /** @type {LocalizedString} */ (`變更摘要`), () => /** @type {LocalizedString} */ (`Change summary`), () => /** @type {LocalizedString} */ (`Resumen del cambio`), () => /** @type {LocalizedString} */ (`変更概要`)));
export { admin_audit_diff as "admin_audit_diff" };

/** @typedef {{}} Admin_Audit_EmptyInputs */

/**
* | output |
* | --- |
* | "No actions match the filters." |
**/
const admin_audit_empty = /** @type {__ParaglideOptionalMessage<Admin_Audit_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_empty", () => /** @type {LocalizedString} */ (`沒有符合條件的紀錄。`), () => /** @type {LocalizedString} */ (`No actions match the filters.`), () => /** @type {LocalizedString} */ (`Ninguna acción coincide con los filtros.`), () => /** @type {LocalizedString} */ (`条件に一致する記録はありません。`)));
export { admin_audit_empty as "admin_audit_empty" };

/** @typedef {{}} Admin_Audit_Load_MoreInputs */

/**
* | output |
* | --- |
* | "Load more" |
**/
const admin_audit_load_more = /** @type {__ParaglideOptionalMessage<Admin_Audit_Load_MoreInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_load_more", () => /** @type {LocalizedString} */ (`載入更多`), () => /** @type {LocalizedString} */ (`Load more`), () => /** @type {LocalizedString} */ (`Cargar más`), () => /** @type {LocalizedString} */ (`さらに読み込む`)));
export { admin_audit_load_more as "admin_audit_load_more" };

/** @typedef {{}} Admin_Audit_SinceInputs */

/**
* | output |
* | --- |
* | "Since" |
**/
const admin_audit_since = /** @type {__ParaglideOptionalMessage<Admin_Audit_SinceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_since", () => /** @type {LocalizedString} */ (`起始時間`), () => /** @type {LocalizedString} */ (`Since`), () => /** @type {LocalizedString} */ (`Desde`), () => /** @type {LocalizedString} */ (`開始日時`)));
export { admin_audit_since as "admin_audit_since" };

/** @typedef {{}} Admin_Audit_TargetInputs */

/**
* | output |
* | --- |
* | "Target (prefix match)" |
**/
const admin_audit_target = /** @type {__ParaglideOptionalMessage<Admin_Audit_TargetInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_target", () => /** @type {LocalizedString} */ (`對象（前綴比對）`), () => /** @type {LocalizedString} */ (`Target (prefix match)`), () => /** @type {LocalizedString} */ (`Objetivo (coincidencia de prefijo)`), () => /** @type {LocalizedString} */ (`対象（前方一致）`)));
export { admin_audit_target as "admin_audit_target" };

/** @typedef {{}} Admin_Audit_UntilInputs */

/**
* | output |
* | --- |
* | "Until" |
**/
const admin_audit_until = /** @type {__ParaglideOptionalMessage<Admin_Audit_UntilInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_audit_until", () => /** @type {LocalizedString} */ (`結束時間`), () => /** @type {LocalizedString} */ (`Until`), () => /** @type {LocalizedString} */ (`Hasta`), () => /** @type {LocalizedString} */ (`終了日時`)));
export { admin_audit_until as "admin_audit_until" };

/** @typedef {{}} Admin_Badge_AdminInputs */

/**
* | output |
* | --- |
* | "Admin" |
**/
const admin_badge_admin = /** @type {__ParaglideOptionalMessage<Admin_Badge_AdminInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_badge_admin", () => /** @type {LocalizedString} */ (`管理員`), () => /** @type {LocalizedString} */ (`Admin`), () => /** @type {LocalizedString} */ (`Administración`), () => /** @type {LocalizedString} */ (`管理者`)));
export { admin_badge_admin as "admin_badge_admin" };

/** @typedef {{}} Admin_Badge_DisabledInputs */

/**
* | output |
* | --- |
* | "Disabled" |
**/
const admin_badge_disabled = /** @type {__ParaglideOptionalMessage<Admin_Badge_DisabledInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_badge_disabled", () => /** @type {LocalizedString} */ (`已停用`), () => /** @type {LocalizedString} */ (`Disabled`), () => /** @type {LocalizedString} */ (`Deshabilitada`), () => /** @type {LocalizedString} */ (`停止中`)));
export { admin_badge_disabled as "admin_badge_disabled" };

/** @typedef {{}} Admin_Bulk_ConflictInputs */

/**
* | output |
* | --- |
* | "This email is already in use" |
**/
const admin_bulk_conflict = /** @type {__ParaglideOptionalMessage<Admin_Bulk_ConflictInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_bulk_conflict", () => /** @type {LocalizedString} */ (`此 Email 已被使用`), () => /** @type {LocalizedString} */ (`This email is already in use`), () => /** @type {LocalizedString} */ (`Este email ya está en uso`), () => /** @type {LocalizedString} */ (`この Email は既に使われています`)));
export { admin_bulk_conflict as "admin_bulk_conflict" };

/** @typedef {{}} Admin_Bulk_DescInputs */

/**
* | output |
* | --- |
* | "Paste CSV, one account per line: name,email (optional third column for a custom password, 15–128 characters). Omitted passwords are generated as temporary pa..." |
**/
const admin_bulk_desc = /** @type {__ParaglideOptionalMessage<Admin_Bulk_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_bulk_desc", () => /** @type {LocalizedString} */ (`貼上 CSV，每行一筆：姓名,Email（第三欄可選自訂密碼，需 15–128 個字元）。省略密碼時系統會產生臨時密碼，建立後只在這裡顯示一次，請自行轉交。`), () => /** @type {LocalizedString} */ (`Paste CSV, one account per line: name,email (optional third column for a custom password, 15–128 characters). Omitted passwords are generated as temporary passwords, shown only once here; pass them on yourself.`), () => /** @type {LocalizedString} */ (`Pega un CSV, una cuenta por línea: nombre,email (tercera columna opcional para una contraseña personalizada, 15–128 caracteres). Las contraseñas omitidas se generan como temporales y solo se muestran una vez aquí; entrégaselas tú.`), () => /** @type {LocalizedString} */ (`CSV を貼り付けてください。1 行に 1 件：氏名,Email（3 列目は任意のカスタムパスワード、15〜128 文字）。パスワードを省略した場合は一時パスワードが生成され、作成後にここに一度だけ表示されます。ご自身で相手に伝えてください。`)));
export { admin_bulk_desc as "admin_bulk_desc" };

/** @typedef {{ created: NonNullable<unknown>, failed: NonNullable<unknown> }} Admin_Bulk_DoneInputs */

/**
* | output |
* | --- |
* | "{created} created, {failed} failed." |
**/
const admin_bulk_done = /** @type {__ParaglideMessage<Admin_Bulk_DoneInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_bulk_done", i => /** @type {LocalizedString} */ (`已建立 ${i?.created} 個帳號，${i?.failed} 筆失敗。`), i => /** @type {LocalizedString} */ (`${i?.created} created, ${i?.failed} failed.`), i => /** @type {LocalizedString} */ (`${i?.created} creadas, ${i?.failed} con error.`), i => /** @type {LocalizedString} */ (`${i?.created} 件のアカウントを作成し、${i?.failed} 件が失敗しました。`)));
export { admin_bulk_done as "admin_bulk_done" };

/** @typedef {{}} Admin_Bulk_EmptyInputs */

/**
* | output |
* | --- |
* | "No rows to create." |
**/
const admin_bulk_empty = /** @type {__ParaglideOptionalMessage<Admin_Bulk_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_bulk_empty", () => /** @type {LocalizedString} */ (`沒有可建立的資料。`), () => /** @type {LocalizedString} */ (`No rows to create.`), () => /** @type {LocalizedString} */ (`No hay filas para crear.`), () => /** @type {LocalizedString} */ (`作成できるデータがありません。`)));
export { admin_bulk_empty as "admin_bulk_empty" };

/** @typedef {{}} Admin_Bulk_ErrorInputs */

/**
* | output |
* | --- |
* | "Could not create this account" |
**/
const admin_bulk_error = /** @type {__ParaglideOptionalMessage<Admin_Bulk_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_bulk_error", () => /** @type {LocalizedString} */ (`建立失敗`), () => /** @type {LocalizedString} */ (`Could not create this account`), () => /** @type {LocalizedString} */ (`No se pudo crear esta cuenta`), () => /** @type {LocalizedString} */ (`作成に失敗しました`)));
export { admin_bulk_error as "admin_bulk_error" };

/** @typedef {{ line: NonNullable<unknown> }} Admin_Bulk_Failed_LineInputs */

/**
* | output |
* | --- |
* | "Line {line}" |
**/
const admin_bulk_failed_line = /** @type {__ParaglideMessage<Admin_Bulk_Failed_LineInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_bulk_failed_line", i => /** @type {LocalizedString} */ (`第 ${i?.line} 列`), i => /** @type {LocalizedString} */ (`Line ${i?.line}`), i => /** @type {LocalizedString} */ (`Línea ${i?.line}`), i => /** @type {LocalizedString} */ (`${i?.line} 行目`)));
export { admin_bulk_failed_line as "admin_bulk_failed_line" };

/** @typedef {{}} Admin_Bulk_Failed_RowsInputs */

/**
* | output |
* | --- |
* | "Failed to create:" |
**/
const admin_bulk_failed_rows = /** @type {__ParaglideOptionalMessage<Admin_Bulk_Failed_RowsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_bulk_failed_rows", () => /** @type {LocalizedString} */ (`建立失敗：`), () => /** @type {LocalizedString} */ (`Failed to create:`), () => /** @type {LocalizedString} */ (`No se pudieron crear:`), () => /** @type {LocalizedString} */ (`作成に失敗しました：`)));
export { admin_bulk_failed_rows as "admin_bulk_failed_rows" };

/** @typedef {{ lines: NonNullable<unknown> }} Admin_Bulk_InvalidInputs */

/**
* | output |
* | --- |
* | "Invalid line(s): {lines}." |
**/
const admin_bulk_invalid = /** @type {__ParaglideMessage<Admin_Bulk_InvalidInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_bulk_invalid", i => /** @type {LocalizedString} */ (`第 ${i?.lines} 行格式無效。`), i => /** @type {LocalizedString} */ (`Invalid line(s): ${i?.lines}.`), i => /** @type {LocalizedString} */ (`Línea(s) no válida(s): ${i?.lines}.`), i => /** @type {LocalizedString} */ (`${i?.lines} 行目の形式が無効です。`)));
export { admin_bulk_invalid as "admin_bulk_invalid" };

/** @typedef {{ count: NonNullable<unknown> }} Admin_Bulk_SubmitInputs */

/**
* | output |
* | --- |
* | "Create {count} accounts" |
**/
const admin_bulk_submit = /** @type {__ParaglideMessage<Admin_Bulk_SubmitInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_bulk_submit", i => /** @type {LocalizedString} */ (`建立 ${i?.count} 筆帳號`), i => /** @type {LocalizedString} */ (`Create ${i?.count} accounts`), i => /** @type {LocalizedString} */ (`Crear ${i?.count} cuentas`), i => /** @type {LocalizedString} */ (`${i?.count} 件のアカウントを作成`)));
export { admin_bulk_submit as "admin_bulk_submit" };

/** @typedef {{}} Admin_Bulk_Temp_PasswordInputs */

/**
* | output |
* | --- |
* | "Temporary password" |
**/
const admin_bulk_temp_password = /** @type {__ParaglideOptionalMessage<Admin_Bulk_Temp_PasswordInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_bulk_temp_password", () => /** @type {LocalizedString} */ (`臨時密碼`), () => /** @type {LocalizedString} */ (`Temporary password`), () => /** @type {LocalizedString} */ (`Contraseña temporal`), () => /** @type {LocalizedString} */ (`一時パスワード`)));
export { admin_bulk_temp_password as "admin_bulk_temp_password" };

/** @typedef {{}} Admin_Bulk_Temp_Password_ColonInputs */

/**
* | output |
* | --- |
* | "Temporary password:" |
**/
const admin_bulk_temp_password_colon = /** @type {__ParaglideOptionalMessage<Admin_Bulk_Temp_Password_ColonInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_bulk_temp_password_colon", () => /** @type {LocalizedString} */ (`臨時密碼：`), () => /** @type {LocalizedString} */ (`Temporary password: `), () => /** @type {LocalizedString} */ (`Contraseña temporal: `), () => /** @type {LocalizedString} */ (`一時パスワード：`)));
export { admin_bulk_temp_password_colon as "admin_bulk_temp_password_colon" };

/** @typedef {{}} Admin_Bulk_TitleInputs */

/**
* | output |
* | --- |
* | "Bulk create accounts" |
**/
const admin_bulk_title = /** @type {__ParaglideOptionalMessage<Admin_Bulk_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_bulk_title", () => /** @type {LocalizedString} */ (`批量建立帳號`), () => /** @type {LocalizedString} */ (`Bulk create accounts`), () => /** @type {LocalizedString} */ (`Crear cuentas en lote`), () => /** @type {LocalizedString} */ (`アカウントの一括作成`)));
export { admin_bulk_title as "admin_bulk_title" };

/** @typedef {{ max: NonNullable<unknown> }} Admin_Bulk_Too_ManyInputs */

/**
* | output |
* | --- |
* | "Up to {max} rows at a time." |
**/
const admin_bulk_too_many = /** @type {__ParaglideMessage<Admin_Bulk_Too_ManyInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_bulk_too_many", i => /** @type {LocalizedString} */ (`一次最多 ${i?.max} 筆。`), i => /** @type {LocalizedString} */ (`Up to ${i?.max} rows at a time.`), i => /** @type {LocalizedString} */ (`Máximo ${i?.max} filas por vez.`), i => /** @type {LocalizedString} */ (`一度に最大 ${i?.max} 件です。`)));
export { admin_bulk_too_many as "admin_bulk_too_many" };

/** @typedef {{}} Admin_Create_DescInputs */

/**
* | output |
* | --- |
* | "Create a sign-in account for someone. The initial password needs 15–128 characters; pass it on yourself." |
**/
const admin_create_desc = /** @type {__ParaglideOptionalMessage<Admin_Create_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_create_desc", () => /** @type {LocalizedString} */ (`直接幫對方建立一個可以登入的帳號，初始密碼需 15–128 個字元，請自行轉交。`), () => /** @type {LocalizedString} */ (`Create a sign-in account for someone. The initial password needs 15–128 characters; pass it on yourself.`), () => /** @type {LocalizedString} */ (`Crea una cuenta para otra persona. La contraseña inicial necesita 15–128 caracteres; entrégasela tú.`), () => /** @type {LocalizedString} */ (`ログインできるアカウントを作成します。初期パスワードは 15〜128 文字必要です。相手に直接お伝えください。`)));
export { admin_create_desc as "admin_create_desc" };

/** @typedef {{ name: NonNullable<unknown> }} Admin_Create_DoneInputs */

/**
* | output |
* | --- |
* | "Created {name}" |
**/
const admin_create_done = /** @type {__ParaglideMessage<Admin_Create_DoneInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_create_done", i => /** @type {LocalizedString} */ (`已建立 ${i?.name}`), i => /** @type {LocalizedString} */ (`Created ${i?.name}`), i => /** @type {LocalizedString} */ (`Cuenta ${i?.name} creada`), i => /** @type {LocalizedString} */ (`${i?.name} を作成しました`)));
export { admin_create_done as "admin_create_done" };

/** @typedef {{}} Admin_Create_EmailInputs */

/**
* | output |
* | --- |
* | "Email" |
**/
const admin_create_email = /** @type {__ParaglideOptionalMessage<Admin_Create_EmailInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_create_email", () => /** @type {LocalizedString} */ (`Email`), () => /** @type {LocalizedString} */ (`Email`), () => /** @type {LocalizedString} */ (`Email`), () => /** @type {LocalizedString} */ (`Email`)));
export { admin_create_email as "admin_create_email" };

/** @typedef {{}} Admin_Create_FailedInputs */

/**
* | output |
* | --- |
* | "Could not create the account: this email may already be in use." |
**/
const admin_create_failed = /** @type {__ParaglideOptionalMessage<Admin_Create_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_create_failed", () => /** @type {LocalizedString} */ (`建立失敗：這個 Email 可能已經被使用。`), () => /** @type {LocalizedString} */ (`Could not create the account: this email may already be in use.`), () => /** @type {LocalizedString} */ (`No se pudo crear la cuenta: puede que este correo ya esté en uso.`), () => /** @type {LocalizedString} */ (`アカウントを作成できませんでした：このメールアドレスは既に使われている可能性があります。`)));
export { admin_create_failed as "admin_create_failed" };

/** @typedef {{}} Admin_Create_NameInputs */

/**
* | output |
* | --- |
* | "Name" |
**/
const admin_create_name = /** @type {__ParaglideOptionalMessage<Admin_Create_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_create_name", () => /** @type {LocalizedString} */ (`姓名`), () => /** @type {LocalizedString} */ (`Name`), () => /** @type {LocalizedString} */ (`Nombre`), () => /** @type {LocalizedString} */ (`氏名`)));
export { admin_create_name as "admin_create_name" };

/** @typedef {{}} Admin_Create_PasswordInputs */

/**
* | output |
* | --- |
* | "Initial password" |
**/
const admin_create_password = /** @type {__ParaglideOptionalMessage<Admin_Create_PasswordInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_create_password", () => /** @type {LocalizedString} */ (`初始密碼`), () => /** @type {LocalizedString} */ (`Initial password`), () => /** @type {LocalizedString} */ (`Contraseña inicial`), () => /** @type {LocalizedString} */ (`初期パスワード`)));
export { admin_create_password as "admin_create_password" };

/** @typedef {{}} Admin_Create_SubmitInputs */

/**
* | output |
* | --- |
* | "Create" |
**/
const admin_create_submit = /** @type {__ParaglideOptionalMessage<Admin_Create_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_create_submit", () => /** @type {LocalizedString} */ (`建立`), () => /** @type {LocalizedString} */ (`Create`), () => /** @type {LocalizedString} */ (`Crear`), () => /** @type {LocalizedString} */ (`作成`)));
export { admin_create_submit as "admin_create_submit" };

/** @typedef {{}} Admin_Create_TitleInputs */

/**
* | output |
* | --- |
* | "Create an account" |
**/
const admin_create_title = /** @type {__ParaglideOptionalMessage<Admin_Create_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_create_title", () => /** @type {LocalizedString} */ (`建立帳號`), () => /** @type {LocalizedString} */ (`Create an account`), () => /** @type {LocalizedString} */ (`Crear una cuenta`), () => /** @type {LocalizedString} */ (`アカウントを作成`)));
export { admin_create_title as "admin_create_title" };

/** @typedef {{ date: NonNullable<unknown> }} Admin_Created_AtInputs */

/**
* | output |
* | --- |
* | "Created {date}" |
**/
const admin_created_at = /** @type {__ParaglideMessage<Admin_Created_AtInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_created_at", i => /** @type {LocalizedString} */ (`建立於 ${i?.date}`), i => /** @type {LocalizedString} */ (`Created ${i?.date}`), i => /** @type {LocalizedString} */ (`Creada ${i?.date}`), i => /** @type {LocalizedString} */ (`${i?.date} に作成`)));
export { admin_created_at as "admin_created_at" };