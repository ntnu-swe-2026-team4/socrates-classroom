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

/** @typedef {{}} Admin_Create_DescInputs */

/**
* | output |
* | --- |
* | "Create a sign-in account for someone. The initial password needs at least 8 characters; pass it on yourself." |
**/
const admin_create_desc = /** @type {__ParaglideOptionalMessage<Admin_Create_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_create_desc", () => /** @type {LocalizedString} */ (`直接幫對方建立一個可以登入的帳號，初始密碼至少 8 個字元，請自行轉交。`), () => /** @type {LocalizedString} */ (`Create a sign-in account for someone. The initial password needs at least 8 characters; pass it on yourself.`), () => /** @type {LocalizedString} */ (`Crea una cuenta para otra persona. La contraseña inicial necesita al menos 8 caracteres; entrégasela tú.`), () => /** @type {LocalizedString} */ (`ログインできるアカウントを作成します。初期パスワードは8文字以上必要です。相手に直接お伝えください。`)));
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

/** @typedef {{}} Admin_DisableInputs */

/**
* | output |
* | --- |
* | "Disable" |
**/
const admin_disable = /** @type {__ParaglideOptionalMessage<Admin_DisableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_disable", () => /** @type {LocalizedString} */ (`停用`), () => /** @type {LocalizedString} */ (`Disable`), () => /** @type {LocalizedString} */ (`Deshabilitar`), () => /** @type {LocalizedString} */ (`停止`)));
export { admin_disable as "admin_disable" };

/** @typedef {{}} Admin_Disable_BodyInputs */

/**
* | output |
* | --- |
* | "They are signed out at once and cannot sign in again. Their data is kept and the account can be restored later." |
**/
const admin_disable_body = /** @type {__ParaglideOptionalMessage<Admin_Disable_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_disable_body", () => /** @type {LocalizedString} */ (`對方會立刻被登出，而且無法再登入；資料會保留，之後可以恢復。`), () => /** @type {LocalizedString} */ (`They are signed out at once and cannot sign in again. Their data is kept and the account can be restored later.`), () => /** @type {LocalizedString} */ (`Se cerrará su sesión de inmediato y no podrá volver a entrar. Sus datos se conservan y la cuenta se puede restaurar.`), () => /** @type {LocalizedString} */ (`直ちにサインアウトされ、再度サインインできなくなります。データは保持され、後で復元できます。`)));
export { admin_disable_body as "admin_disable_body" };

/** @typedef {{ name: NonNullable<unknown> }} Admin_Disable_TitleInputs */

/**
* | output |
* | --- |
* | "Disable the account of “{name}”?" |
**/
const admin_disable_title = /** @type {__ParaglideMessage<Admin_Disable_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_disable_title", i => /** @type {LocalizedString} */ (`停用「${i?.name}」的帳號？`), i => /** @type {LocalizedString} */ (`Disable the account of “${i?.name}”?`), i => /** @type {LocalizedString} */ (`¿Desactivar la cuenta de «${i?.name}»?`), i => /** @type {LocalizedString} */ (`「${i?.name}」のアカウントを停止しますか？`)));
export { admin_disable_title as "admin_disable_title" };

/** @typedef {{}} Admin_EnableInputs */

/**
* | output |
* | --- |
* | "Restore" |
**/
const admin_enable = /** @type {__ParaglideOptionalMessage<Admin_EnableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_enable", () => /** @type {LocalizedString} */ (`恢復`), () => /** @type {LocalizedString} */ (`Restore`), () => /** @type {LocalizedString} */ (`Restaurar`), () => /** @type {LocalizedString} */ (`復元`)));
export { admin_enable as "admin_enable" };

/** @typedef {{}} Admin_EyebrowInputs */

/**
* | output |
* | --- |
* | "Administration" |
**/
const admin_eyebrow = /** @type {__ParaglideOptionalMessage<Admin_EyebrowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_eyebrow", () => /** @type {LocalizedString} */ (`系統管理`), () => /** @type {LocalizedString} */ (`Administration`), () => /** @type {LocalizedString} */ (`Administración`), () => /** @type {LocalizedString} */ (`システム管理`)));
export { admin_eyebrow as "admin_eyebrow" };

/** @typedef {{}} Admin_List_TitleInputs */

/**
* | output |
* | --- |
* | "All accounts" |
**/
const admin_list_title = /** @type {__ParaglideOptionalMessage<Admin_List_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_list_title", () => /** @type {LocalizedString} */ (`所有帳號`), () => /** @type {LocalizedString} */ (`All accounts`), () => /** @type {LocalizedString} */ (`Todas las cuentas`), () => /** @type {LocalizedString} */ (`すべてのアカウント`)));
export { admin_list_title as "admin_list_title" };

/** @typedef {{}} Admin_Providers_AddInputs */

/**
* | output |
* | --- |
* | "Add key" |
**/
const admin_providers_add = /** @type {__ParaglideOptionalMessage<Admin_Providers_AddInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_add", () => /** @type {LocalizedString} */ (`新增 key`), () => /** @type {LocalizedString} */ (`Add key`), () => /** @type {LocalizedString} */ (`Añadir clave`), () => /** @type {LocalizedString} */ (`キーを追加`)));
export { admin_providers_add as "admin_providers_add" };

/** @typedef {{}} Admin_Providers_Chain_DescInputs */

/**
* | output |
* | --- |
* | "The build-time fallback chain; changes go through a providers.config.yaml PR. Health/cooldown data awaits #80." |
**/
const admin_providers_chain_desc = /** @type {__ParaglideOptionalMessage<Admin_Providers_Chain_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_chain_desc", () => /** @type {LocalizedString} */ (`build-time 設定的保底鏈；修改走 providers.config.yaml PR。health/cooldown 資料源待 #80。`), () => /** @type {LocalizedString} */ (`The build-time fallback chain; changes go through a providers.config.yaml PR. Health/cooldown data awaits #80.`), () => /** @type {LocalizedString} */ (`La cadena de respaldo definida en build; los cambios van por PR de providers.config.yaml. Datos de health/cooldown pendientes de #80.`), () => /** @type {LocalizedString} */ (`ビルド時に設定されるフォールバックチェーン。変更は providers.config.yaml の PR で行います。ヘルス／クールダウンデータは #80 を待ちます。`)));
export { admin_providers_chain_desc as "admin_providers_chain_desc" };

/** @typedef {{ concurrency: NonNullable<unknown>, priority: NonNullable<unknown> }} Admin_Providers_Chain_MemberInputs */

/**
* | output |
* | --- |
* | "concurrency {concurrency} · priority {priority}" |
**/
const admin_providers_chain_member = /** @type {__ParaglideMessage<Admin_Providers_Chain_MemberInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_providers_chain_member", i => /** @type {LocalizedString} */ (`併發 ${i?.concurrency}・priority ${i?.priority}`), i => /** @type {LocalizedString} */ (`concurrency ${i?.concurrency} · priority ${i?.priority}`), i => /** @type {LocalizedString} */ (`concurrencia ${i?.concurrency} · prioridad ${i?.priority}`), i => /** @type {LocalizedString} */ (`同時実行 ${i?.concurrency}・優先度 ${i?.priority}`)));
export { admin_providers_chain_member as "admin_providers_chain_member" };

/** @typedef {{}} Admin_Providers_Chain_TitleInputs */

/**
* | output |
* | --- |
* | "YAML platform chain (read-only)" |
**/
const admin_providers_chain_title = /** @type {__ParaglideOptionalMessage<Admin_Providers_Chain_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_chain_title", () => /** @type {LocalizedString} */ (`YAML 平台鏈（唯讀）`), () => /** @type {LocalizedString} */ (`YAML platform chain (read-only)`), () => /** @type {LocalizedString} */ (`Cadena YAML de plataforma (solo lectura)`), () => /** @type {LocalizedString} */ (`YAML プラットフォームチェーン（読み取り専用）`)));
export { admin_providers_chain_title as "admin_providers_chain_title" };

/** @typedef {{}} Admin_Providers_ConflictInputs */

/**
* | output |
* | --- |
* | "This provider already has an admin key." |
**/
const admin_providers_conflict = /** @type {__ParaglideOptionalMessage<Admin_Providers_ConflictInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_conflict", () => /** @type {LocalizedString} */ (`這個 provider 已有一把 admin key。`), () => /** @type {LocalizedString} */ (`This provider already has an admin key.`), () => /** @type {LocalizedString} */ (`Este proveedor ya tiene una admin key.`), () => /** @type {LocalizedString} */ (`このプロバイダーには既に管理者キーがあります。`)));
export { admin_providers_conflict as "admin_providers_conflict" };

/** @typedef {{}} Admin_Providers_DeleteInputs */

/**
* | output |
* | --- |
* | "Delete" |
**/
const admin_providers_delete = /** @type {__ParaglideOptionalMessage<Admin_Providers_DeleteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_delete", () => /** @type {LocalizedString} */ (`刪除`), () => /** @type {LocalizedString} */ (`Delete`), () => /** @type {LocalizedString} */ (`Eliminar`), () => /** @type {LocalizedString} */ (`削除`)));
export { admin_providers_delete as "admin_providers_delete" };

/** @typedef {{}} Admin_Providers_Delete_BodyInputs */

/**
* | output |
* | --- |
* | "Its members leave the chain immediately; usage records are kept." |
**/
const admin_providers_delete_body = /** @type {__ParaglideOptionalMessage<Admin_Providers_Delete_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_delete_body", () => /** @type {LocalizedString} */ (`成員立刻退出 chain，用量紀錄保留。`), () => /** @type {LocalizedString} */ (`Its members leave the chain immediately; usage records are kept.`), () => /** @type {LocalizedString} */ (`Sus miembros salen de la cadena de inmediato; los registros de uso se conservan.`), () => /** @type {LocalizedString} */ (`メンバーは直ちにチェーンから外れます。利用記録は保持されます。`)));
export { admin_providers_delete_body as "admin_providers_delete_body" };

/** @typedef {{ provider: NonNullable<unknown> }} Admin_Providers_Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete the {provider} admin key?" |
**/
const admin_providers_delete_title = /** @type {__ParaglideMessage<Admin_Providers_Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_providers_delete_title", i => /** @type {LocalizedString} */ (`刪除 ${i?.provider} 的 admin key？`), i => /** @type {LocalizedString} */ (`Delete the ${i?.provider} admin key?`), i => /** @type {LocalizedString} */ (`¿Eliminar la admin key de ${i?.provider}?`), i => /** @type {LocalizedString} */ (`${i?.provider} の管理者キーを削除しますか？`)));
export { admin_providers_delete_title as "admin_providers_delete_title" };

/** @typedef {{}} Admin_Providers_KeyInputs */

/**
* | output |
* | --- |
* | "Key (stored encrypted; only the last four show afterwards)" |
**/
const admin_providers_key = /** @type {__ParaglideOptionalMessage<Admin_Providers_KeyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_key", () => /** @type {LocalizedString} */ (`Key（只存加密，之後只顯示末四碼）`), () => /** @type {LocalizedString} */ (`Key (stored encrypted; only the last four show afterwards)`), () => /** @type {LocalizedString} */ (`Clave (se guarda cifrada; solo se muestran los últimos cuatro)`), () => /** @type {LocalizedString} */ (`キー（暗号化して保存され、以降は末尾4桁のみ表示されます）`)));
export { admin_providers_key as "admin_providers_key" };

/** @typedef {{ cost: NonNullable<unknown>, tokens: NonNullable<unknown> }} Admin_Providers_Month_UsageInputs */

/**
* | output |
* | --- |
* | "This month {cost} / {tokens} tokens" |
**/
const admin_providers_month_usage = /** @type {__ParaglideMessage<Admin_Providers_Month_UsageInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_providers_month_usage", i => /** @type {LocalizedString} */ (`本月 ${i?.cost}／${i?.tokens} tokens`), i => /** @type {LocalizedString} */ (`This month ${i?.cost} / ${i?.tokens} tokens`), i => /** @type {LocalizedString} */ (`Este mes ${i?.cost} / ${i?.tokens} tokens`), i => /** @type {LocalizedString} */ (`今月 ${i?.cost}／${i?.tokens} トークン`)));
export { admin_providers_month_usage as "admin_providers_month_usage" };

/** @typedef {{}} Admin_Providers_Pool_DescInputs */

/**
* | output |
* | --- |
* | "Runtime keyed members of the platform pool: add keys, set monthly quotas, and approve ZDR — no deploy needed." |
**/
const admin_providers_pool_desc = /** @type {__ParaglideOptionalMessage<Admin_Providers_Pool_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_pool_desc", () => /** @type {LocalizedString} */ (`平台池的 runtime keyed 成員：新增、設定月額度、通過 ZDR 核可後生效；不用等發版。`), () => /** @type {LocalizedString} */ (`Runtime keyed members of the platform pool: add keys, set monthly quotas, and approve ZDR — no deploy needed.`), () => /** @type {LocalizedString} */ (`Miembros con key del pool en runtime: añade claves, fija cuotas mensuales y aprueba ZDR sin desplegar.`), () => /** @type {LocalizedString} */ (`プラットフォームプールのランタイム管理メンバー：キーの追加、月次クォータ設定、ZDR 承認がデプロイ不要で行えます。`)));
export { admin_providers_pool_desc as "admin_providers_pool_desc" };

/** @typedef {{}} Admin_Providers_Pool_EmptyInputs */

/**
* | output |
* | --- |
* | "No admin keys yet." |
**/
const admin_providers_pool_empty = /** @type {__ParaglideOptionalMessage<Admin_Providers_Pool_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_pool_empty", () => /** @type {LocalizedString} */ (`還沒有 admin key。`), () => /** @type {LocalizedString} */ (`No admin keys yet.`), () => /** @type {LocalizedString} */ (`Aún no hay admin keys.`), () => /** @type {LocalizedString} */ (`管理者キーはまだありません。`)));
export { admin_providers_pool_empty as "admin_providers_pool_empty" };

/** @typedef {{}} Admin_Providers_Pool_TitleInputs */

/**
* | output |
* | --- |
* | "Platform pool admin keys" |
**/
const admin_providers_pool_title = /** @type {__ParaglideOptionalMessage<Admin_Providers_Pool_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_pool_title", () => /** @type {LocalizedString} */ (`平台池 admin keys`), () => /** @type {LocalizedString} */ (`Platform pool admin keys`), () => /** @type {LocalizedString} */ (`Admin keys del pool de plataforma`), () => /** @type {LocalizedString} */ (`プラットフォームプールの管理者キー`)));
export { admin_providers_pool_title as "admin_providers_pool_title" };

/** @typedef {{ n: NonNullable<unknown> }} Admin_Providers_QuotaInputs */

/**
* | output |
* | --- |
* | "Quota {n} USD" |
**/
const admin_providers_quota = /** @type {__ParaglideMessage<Admin_Providers_QuotaInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_providers_quota", i => /** @type {LocalizedString} */ (`額度 ${i?.n}`), i => /** @type {LocalizedString} */ (`Quota ${i?.n} USD`), i => /** @type {LocalizedString} */ (`Cuota ${i?.n}`), i => /** @type {LocalizedString} */ (`クォータ ${i?.n} USD`)));
export { admin_providers_quota as "admin_providers_quota" };

/** @typedef {{}} Admin_Providers_Quota_OptionalInputs */

/**
* | output |
* | --- |
* | "Monthly quota USD (optional)" |
**/
const admin_providers_quota_optional = /** @type {__ParaglideOptionalMessage<Admin_Providers_Quota_OptionalInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_quota_optional", () => /** @type {LocalizedString} */ (`每月額度 USD（選填）`), () => /** @type {LocalizedString} */ (`Monthly quota USD (optional)`), () => /** @type {LocalizedString} */ (`Cuota mensual USD (opcional)`), () => /** @type {LocalizedString} */ (`月次クォータ USD（任意）`)));
export { admin_providers_quota_optional as "admin_providers_quota_optional" };