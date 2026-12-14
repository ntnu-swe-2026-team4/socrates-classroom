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

/** @typedef {{}} Admin_Providers_Teacher_DescInputs */

/**
* | output |
* | --- |
* | "Every account's own keys: usage, quota watermark, and managed suspension (a suspended member leaves that teacher's chain; the teacher still sees the setting)." |
**/
const admin_providers_teacher_desc = /** @type {__ParaglideOptionalMessage<Admin_Providers_Teacher_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_teacher_desc", () => /** @type {LocalizedString} */ (`所有帳號的自帶 key：用量、額度水位與代管停用（停用後該成員退出該老師的 chain，老師端仍看得到設定）。`), () => /** @type {LocalizedString} */ (`Every account's own keys: usage, quota watermark, and managed suspension (a suspended member leaves that teacher's chain; the teacher still sees the setting).`), () => /** @type {LocalizedString} */ (`Las claves propias de cada cuenta: uso, nivel de cuota y suspensión administrada (el miembro suspendido sale de la cadena de ese docente; el docente sigue viendo la configuración).`), () => /** @type {LocalizedString} */ (`各アカウントの自前キーの利用量・クォータ水位・管理停止（停止するとその教師のチェーンから外れます。教師側では設定が見えます）。`)));
export { admin_providers_teacher_desc as "admin_providers_teacher_desc" };

/** @typedef {{}} Admin_Providers_Teacher_DisableInputs */

/**
* | output |
* | --- |
* | "Suspend" |
**/
const admin_providers_teacher_disable = /** @type {__ParaglideOptionalMessage<Admin_Providers_Teacher_DisableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_teacher_disable", () => /** @type {LocalizedString} */ (`代管停用`), () => /** @type {LocalizedString} */ (`Suspend`), () => /** @type {LocalizedString} */ (`Suspender`), () => /** @type {LocalizedString} */ (`停止`)));
export { admin_providers_teacher_disable as "admin_providers_teacher_disable" };

/** @typedef {{}} Admin_Providers_Teacher_Disable_BodyInputs */

/**
* | output |
* | --- |
* | "The member leaves this teacher's chain immediately; the setting is kept and can be restored." |
**/
const admin_providers_teacher_disable_body = /** @type {__ParaglideOptionalMessage<Admin_Providers_Teacher_Disable_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_teacher_disable_body", () => /** @type {LocalizedString} */ (`該成員立刻退出這位老師的 chain；老師的設定保留，可隨時恢復。`), () => /** @type {LocalizedString} */ (`The member leaves this teacher's chain immediately; the setting is kept and can be restored.`), () => /** @type {LocalizedString} */ (`El miembro sale de la cadena de este docente de inmediato; la configuración se conserva y puede restaurarse.`), () => /** @type {LocalizedString} */ (`このメンバーは直ちにその教師のチェーンから外れます。設定は保持され、いつでも復元できます。`)));
export { admin_providers_teacher_disable_body as "admin_providers_teacher_disable_body" };

/** @typedef {{ name: NonNullable<unknown>, provider: NonNullable<unknown> }} Admin_Providers_Teacher_Disable_TitleInputs */

/**
* | output |
* | --- |
* | "Suspend {name}'s {provider} key?" |
**/
const admin_providers_teacher_disable_title = /** @type {__ParaglideMessage<Admin_Providers_Teacher_Disable_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_providers_teacher_disable_title", i => /** @type {LocalizedString} */ (`代管停用 ${i?.name} 的 ${i?.provider} key？`), i => /** @type {LocalizedString} */ (`Suspend ${i?.name}'s ${i?.provider} key?`), i => /** @type {LocalizedString} */ (`¿Suspender la clave de ${i?.provider} de ${i?.name}?`), i => /** @type {LocalizedString} */ (`${i?.name} の ${i?.provider} キーを停止しますか？`)));
export { admin_providers_teacher_disable_title as "admin_providers_teacher_disable_title" };

/** @typedef {{}} Admin_Providers_Teacher_DisabledInputs */

/**
* | output |
* | --- |
* | "Suspended" |
**/
const admin_providers_teacher_disabled = /** @type {__ParaglideOptionalMessage<Admin_Providers_Teacher_DisabledInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_teacher_disabled", () => /** @type {LocalizedString} */ (`代管停用`), () => /** @type {LocalizedString} */ (`Suspended`), () => /** @type {LocalizedString} */ (`Suspendida`), () => /** @type {LocalizedString} */ (`停止中`)));
export { admin_providers_teacher_disabled as "admin_providers_teacher_disabled" };

/** @typedef {{}} Admin_Providers_Teacher_EmptyInputs */

/**
* | output |
* | --- |
* | "No teacher has set a key yet." |
**/
const admin_providers_teacher_empty = /** @type {__ParaglideOptionalMessage<Admin_Providers_Teacher_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_teacher_empty", () => /** @type {LocalizedString} */ (`還沒有老師設定 key。`), () => /** @type {LocalizedString} */ (`No teacher has set a key yet.`), () => /** @type {LocalizedString} */ (`Ningún docente ha configurado una clave todavía.`), () => /** @type {LocalizedString} */ (`キーを設定した教師はまだいません。`)));
export { admin_providers_teacher_empty as "admin_providers_teacher_empty" };

/** @typedef {{}} Admin_Providers_Teacher_EnableInputs */

/**
* | output |
* | --- |
* | "Restore" |
**/
const admin_providers_teacher_enable = /** @type {__ParaglideOptionalMessage<Admin_Providers_Teacher_EnableInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_teacher_enable", () => /** @type {LocalizedString} */ (`恢復`), () => /** @type {LocalizedString} */ (`Restore`), () => /** @type {LocalizedString} */ (`Restaurar`), () => /** @type {LocalizedString} */ (`復元`)));
export { admin_providers_teacher_enable as "admin_providers_teacher_enable" };

/** @typedef {{}} Admin_Providers_Teacher_Enable_BodyInputs */

/**
* | output |
* | --- |
* | "The member rejoins this teacher's chain." |
**/
const admin_providers_teacher_enable_body = /** @type {__ParaglideOptionalMessage<Admin_Providers_Teacher_Enable_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_teacher_enable_body", () => /** @type {LocalizedString} */ (`該成員重新進入這位老師的 chain。`), () => /** @type {LocalizedString} */ (`The member rejoins this teacher's chain.`), () => /** @type {LocalizedString} */ (`El miembro vuelve a la cadena de este docente.`), () => /** @type {LocalizedString} */ (`このメンバーはその教師のチェーンに復帰します。`)));
export { admin_providers_teacher_enable_body as "admin_providers_teacher_enable_body" };

/** @typedef {{ name: NonNullable<unknown>, provider: NonNullable<unknown> }} Admin_Providers_Teacher_Enable_TitleInputs */

/**
* | output |
* | --- |
* | "Restore {name}'s {provider} key?" |
**/
const admin_providers_teacher_enable_title = /** @type {__ParaglideMessage<Admin_Providers_Teacher_Enable_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_providers_teacher_enable_title", i => /** @type {LocalizedString} */ (`恢復 ${i?.name} 的 ${i?.provider} key？`), i => /** @type {LocalizedString} */ (`Restore ${i?.name}'s ${i?.provider} key?`), i => /** @type {LocalizedString} */ (`¿Restaurar la clave de ${i?.provider} de ${i?.name}?`), i => /** @type {LocalizedString} */ (`${i?.name} の ${i?.provider} キーを復元しますか？`)));
export { admin_providers_teacher_enable_title as "admin_providers_teacher_enable_title" };

/** @typedef {{}} Admin_Providers_Teacher_TitleInputs */

/**
* | output |
* | --- |
* | "Teacher keys survey" |
**/
const admin_providers_teacher_title = /** @type {__ParaglideOptionalMessage<Admin_Providers_Teacher_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_teacher_title", () => /** @type {LocalizedString} */ (`Teacher keys 總覽`), () => /** @type {LocalizedString} */ (`Teacher keys survey`), () => /** @type {LocalizedString} */ (`Resumen de teacher keys`), () => /** @type {LocalizedString} */ (`教師キー一覧`)));
export { admin_providers_teacher_title as "admin_providers_teacher_title" };

/** @typedef {{}} Admin_Providers_Zdr_ApproveInputs */

/**
* | output |
* | --- |
* | "Approve ZDR" |
**/
const admin_providers_zdr_approve = /** @type {__ParaglideOptionalMessage<Admin_Providers_Zdr_ApproveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_zdr_approve", () => /** @type {LocalizedString} */ (`ZDR 核可`), () => /** @type {LocalizedString} */ (`Approve ZDR`), () => /** @type {LocalizedString} */ (`Aprobar ZDR`), () => /** @type {LocalizedString} */ (`ZDR を承認`)));
export { admin_providers_zdr_approve as "admin_providers_zdr_approve" };

/** @typedef {{}} Admin_Providers_Zdr_ApprovedInputs */

/**
* | output |
* | --- |
* | "ZDR approved" |
**/
const admin_providers_zdr_approved = /** @type {__ParaglideOptionalMessage<Admin_Providers_Zdr_ApprovedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_zdr_approved", () => /** @type {LocalizedString} */ (`ZDR 已核可`), () => /** @type {LocalizedString} */ (`ZDR approved`), () => /** @type {LocalizedString} */ (`ZDR aprobado`), () => /** @type {LocalizedString} */ (`ZDR 承認済み`)));
export { admin_providers_zdr_approved as "admin_providers_zdr_approved" };

/** @typedef {{}} Admin_Providers_Zdr_DescInputs */

/**
* | output |
* | --- |
* | "Paste the official data-retention page; the member joins the provider chain only after approval." |
**/
const admin_providers_zdr_desc = /** @type {__ParaglideOptionalMessage<Admin_Providers_Zdr_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_zdr_desc", () => /** @type {LocalizedString} */ (`貼上官方資料保留（retention）說明頁連結；核可後這把 key 的 model entry 才會進 provider chain。`), () => /** @type {LocalizedString} */ (`Paste the official data-retention page; the member joins the provider chain only after approval.`), () => /** @type {LocalizedString} */ (`Pega la página oficial de retención de datos; el miembro entra en la cadena solo tras la aprobación.`), () => /** @type {LocalizedString} */ (`公式のデータ保持（retention）説明ページを貼り付けてください。承認後にこのキーのモデルエントリーがプロバイダーチェーンに入ります。`)));
export { admin_providers_zdr_desc as "admin_providers_zdr_desc" };

/** @typedef {{}} Admin_Providers_Zdr_NoteInputs */

/**
* | output |
* | --- |
* | "Student traffic only rides fresh, ZDR-verified platform members; unapproved or stale keys serve nothing." |
**/
const admin_providers_zdr_note = /** @type {__ParaglideOptionalMessage<Admin_Providers_Zdr_NoteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_zdr_note", () => /** @type {LocalizedString} */ (`學生流量只走通過 ZDR 查證且查證未過期的 platform 成員；未核可或查證過期的 key 不會服務任何請求。`), () => /** @type {LocalizedString} */ (`Student traffic only rides fresh, ZDR-verified platform members; unapproved or stale keys serve nothing.`), () => /** @type {LocalizedString} */ (`El tráfico estudiante solo usa miembros de plataforma verificados por ZDR y no vencidas; las claves sin aprobar o vencidas no sirven nada.`), () => /** @type {LocalizedString} */ (`学生のトラフィックは ZDR 検証が有効な期限内のプラットフォームメンバーのみを使います。未承認・期限切れのキーは何も処理しません。`)));
export { admin_providers_zdr_note as "admin_providers_zdr_note" };

/** @typedef {{}} Admin_Providers_Zdr_SourceInputs */

/**
* | output |
* | --- |
* | "Official retention statement URL" |
**/
const admin_providers_zdr_source = /** @type {__ParaglideOptionalMessage<Admin_Providers_Zdr_SourceInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_zdr_source", () => /** @type {LocalizedString} */ (`官方 retention 說明 URL`), () => /** @type {LocalizedString} */ (`Official retention statement URL`), () => /** @type {LocalizedString} */ (`URL oficial de la declaración de retención`), () => /** @type {LocalizedString} */ (`公式 retention 声明の URL`)));
export { admin_providers_zdr_source as "admin_providers_zdr_source" };

/** @typedef {{}} Admin_Providers_Zdr_StaleInputs */

/**
* | output |
* | --- |
* | "ZDR verification stale" |
**/
const admin_providers_zdr_stale = /** @type {__ParaglideOptionalMessage<Admin_Providers_Zdr_StaleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_zdr_stale", () => /** @type {LocalizedString} */ (`ZDR 查證過期`), () => /** @type {LocalizedString} */ (`ZDR verification stale`), () => /** @type {LocalizedString} */ (`Verificación ZDR vencida`), () => /** @type {LocalizedString} */ (`ZDR 検証が期限切れ`)));
export { admin_providers_zdr_stale as "admin_providers_zdr_stale" };

/** @typedef {{ provider: NonNullable<unknown> }} Admin_Providers_Zdr_TitleInputs */

/**
* | output |
* | --- |
* | "Approve ZDR for {provider}" |
**/
const admin_providers_zdr_title = /** @type {__ParaglideMessage<Admin_Providers_Zdr_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_providers_zdr_title", i => /** @type {LocalizedString} */ (`核可 ${i?.provider} 的 ZDR`), i => /** @type {LocalizedString} */ (`Approve ZDR for ${i?.provider}`), i => /** @type {LocalizedString} */ (`Aprobar ZDR de ${i?.provider}`), i => /** @type {LocalizedString} */ (`${i?.provider} の ZDR を承認`)));
export { admin_providers_zdr_title as "admin_providers_zdr_title" };

/** @typedef {{}} Admin_Providers_Zdr_UnverifiedInputs */

/**
* | output |
* | --- |
* | "ZDR unverified" |
**/
const admin_providers_zdr_unverified = /** @type {__ParaglideOptionalMessage<Admin_Providers_Zdr_UnverifiedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_zdr_unverified", () => /** @type {LocalizedString} */ (`ZDR 未核可`), () => /** @type {LocalizedString} */ (`ZDR unverified`), () => /** @type {LocalizedString} */ (`ZDR sin verificar`), () => /** @type {LocalizedString} */ (`ZDR 未検証`)));
export { admin_providers_zdr_unverified as "admin_providers_zdr_unverified" };

/** @typedef {{ date: NonNullable<unknown> }} Admin_Providers_Zdr_VerifiedInputs */

/**
* | output |
* | --- |
* | "Verified on {date}" |
**/
const admin_providers_zdr_verified = /** @type {__ParaglideMessage<Admin_Providers_Zdr_VerifiedInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_providers_zdr_verified", i => /** @type {LocalizedString} */ (`查證日期：${i?.date}`), i => /** @type {LocalizedString} */ (`Verified on ${i?.date}`), i => /** @type {LocalizedString} */ (`Verificado el ${i?.date}`), i => /** @type {LocalizedString} */ (`検証日：${i?.date}`)));
export { admin_providers_zdr_verified as "admin_providers_zdr_verified" };

/** @typedef {{}} Admin_Stat_ClassroomsInputs */

/**
* | output |
* | --- |
* | "Classrooms" |
**/
const admin_stat_classrooms = /** @type {__ParaglideOptionalMessage<Admin_Stat_ClassroomsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_stat_classrooms", () => /** @type {LocalizedString} */ (`教室`), () => /** @type {LocalizedString} */ (`Classrooms`), () => /** @type {LocalizedString} */ (`Aulas`), () => /** @type {LocalizedString} */ (`クラスルーム`)));
export { admin_stat_classrooms as "admin_stat_classrooms" };

/** @typedef {{}} Admin_Stat_RunningInputs */

/**
* | output |
* | --- |
* | "Activities running" |
**/
const admin_stat_running = /** @type {__ParaglideOptionalMessage<Admin_Stat_RunningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_stat_running", () => /** @type {LocalizedString} */ (`進行中的活動`), () => /** @type {LocalizedString} */ (`Activities running`), () => /** @type {LocalizedString} */ (`Actividades en curso`), () => /** @type {LocalizedString} */ (`実行中のアクティビティ`)));
export { admin_stat_running as "admin_stat_running" };

/** @typedef {{}} Admin_Stat_UsersInputs */

/**
* | output |
* | --- |
* | "Registered accounts" |
**/
const admin_stat_users = /** @type {__ParaglideOptionalMessage<Admin_Stat_UsersInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_stat_users", () => /** @type {LocalizedString} */ (`註冊帳號`), () => /** @type {LocalizedString} */ (`Registered accounts`), () => /** @type {LocalizedString} */ (`Cuentas registradas`), () => /** @type {LocalizedString} */ (`登録アカウント数`)));
export { admin_stat_users as "admin_stat_users" };

/** @typedef {{}} Admin_Tab_AuditInputs */

/**
* | output |
* | --- |
* | "Audit log" |
**/
const admin_tab_audit = /** @type {__ParaglideOptionalMessage<Admin_Tab_AuditInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_tab_audit", () => /** @type {LocalizedString} */ (`稽核日誌`), () => /** @type {LocalizedString} */ (`Audit log`), () => /** @type {LocalizedString} */ (`Registro de auditoría`), () => /** @type {LocalizedString} */ (`監査ログ`)));
export { admin_tab_audit as "admin_tab_audit" };

/** @typedef {{}} Admin_Tab_NotifyInputs */

/**
* | output |
* | --- |
* | "Notices" |
**/
const admin_tab_notify = /** @type {__ParaglideOptionalMessage<Admin_Tab_NotifyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_tab_notify", () => /** @type {LocalizedString} */ (`系統通知`), () => /** @type {LocalizedString} */ (`Notices`), () => /** @type {LocalizedString} */ (`Avisos`), () => /** @type {LocalizedString} */ (`システム通知`)));
export { admin_tab_notify as "admin_tab_notify" };

/** @typedef {{}} Admin_Tab_OverviewInputs */

/**
* | output |
* | --- |
* | "Overview" |
**/
const admin_tab_overview = /** @type {__ParaglideOptionalMessage<Admin_Tab_OverviewInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_tab_overview", () => /** @type {LocalizedString} */ (`總覽`), () => /** @type {LocalizedString} */ (`Overview`), () => /** @type {LocalizedString} */ (`Resumen`), () => /** @type {LocalizedString} */ (`概要`)));
export { admin_tab_overview as "admin_tab_overview" };

/** @typedef {{}} Admin_Tab_ProvidersInputs */

/**
* | output |
* | --- |
* | "Providers" |
**/
const admin_tab_providers = /** @type {__ParaglideOptionalMessage<Admin_Tab_ProvidersInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_tab_providers", () => /** @type {LocalizedString} */ (`Provider 管理`), () => /** @type {LocalizedString} */ (`Providers`), () => /** @type {LocalizedString} */ (`Proveedores`), () => /** @type {LocalizedString} */ (`プロバイダー管理`)));
export { admin_tab_providers as "admin_tab_providers" };

/** @typedef {{}} Admin_Tab_TopicsInputs */

/**
* | output |
* | --- |
* | "System topics" |
**/
const admin_tab_topics = /** @type {__ParaglideOptionalMessage<Admin_Tab_TopicsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_tab_topics", () => /** @type {LocalizedString} */ (`系統題`), () => /** @type {LocalizedString} */ (`System topics`), () => /** @type {LocalizedString} */ (`Temas del sistema`), () => /** @type {LocalizedString} */ (`システム題材`)));
export { admin_tab_topics as "admin_tab_topics" };

/** @typedef {{}} Admin_Tab_UsageInputs */

/**
* | output |
* | --- |
* | "Usage" |
**/
const admin_tab_usage = /** @type {__ParaglideOptionalMessage<Admin_Tab_UsageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_tab_usage", () => /** @type {LocalizedString} */ (`用量觀測`), () => /** @type {LocalizedString} */ (`Usage`), () => /** @type {LocalizedString} */ (`Uso`), () => /** @type {LocalizedString} */ (`使用量`)));
export { admin_tab_usage as "admin_tab_usage" };

/** @typedef {{}} Admin_Tab_UsersInputs */

/**
* | output |
* | --- |
* | "Users" |
**/
const admin_tab_users = /** @type {__ParaglideOptionalMessage<Admin_Tab_UsersInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_tab_users", () => /** @type {LocalizedString} */ (`使用者`), () => /** @type {LocalizedString} */ (`Users`), () => /** @type {LocalizedString} */ (`Usuarios`), () => /** @type {LocalizedString} */ (`ユーザー`)));
export { admin_tab_users as "admin_tab_users" };

/** @typedef {{}} Admin_TabsInputs */

/**
* | output |
* | --- |
* | "Admin sections" |
**/
const admin_tabs = /** @type {__ParaglideOptionalMessage<Admin_TabsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_tabs", () => /** @type {LocalizedString} */ (`管理分頁`), () => /** @type {LocalizedString} */ (`Admin sections`), () => /** @type {LocalizedString} */ (`Secciones de administración`), () => /** @type {LocalizedString} */ (`管理セクション`)));
export { admin_tabs as "admin_tabs" };

/** @typedef {{}} Admin_TitleInputs */

/**
* | output |
* | --- |
* | "Admin console" |
**/
const admin_title = /** @type {__ParaglideOptionalMessage<Admin_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_title", () => /** @type {LocalizedString} */ (`管理後台`), () => /** @type {LocalizedString} */ (`Admin console`), () => /** @type {LocalizedString} */ (`Panel de administración`), () => /** @type {LocalizedString} */ (`管理コンソール`)));
export { admin_title as "admin_title" };

/** @typedef {{}} Admin_Topic_Add_PromptInputs */

/**
* | output |
* | --- |
* | "Add prompt" |
**/
const admin_topic_add_prompt = /** @type {__ParaglideOptionalMessage<Admin_Topic_Add_PromptInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_add_prompt", () => /** @type {LocalizedString} */ (`新增引導問題`), () => /** @type {LocalizedString} */ (`Add prompt`), () => /** @type {LocalizedString} */ (`Añadir pregunta`), () => /** @type {LocalizedString} */ (`問いかけを追加`)));
export { admin_topic_add_prompt as "admin_topic_add_prompt" };

/** @typedef {{}} Admin_Topic_Auto_LanguageInputs */

/**
* | output |
* | --- |
* | "Detect automatically" |
**/
const admin_topic_auto_language = /** @type {__ParaglideOptionalMessage<Admin_Topic_Auto_LanguageInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_auto_language", () => /** @type {LocalizedString} */ (`自動辨識`), () => /** @type {LocalizedString} */ (`Detect automatically`), () => /** @type {LocalizedString} */ (`Detectar automáticamente`), () => /** @type {LocalizedString} */ (`自動判定`)));
export { admin_topic_auto_language as "admin_topic_auto_language" };

/** @typedef {{}} Admin_Topic_AxesInputs */

/**
* | output |
* | --- |
* | "Value axes (optional)" |
**/
const admin_topic_axes = /** @type {__ParaglideOptionalMessage<Admin_Topic_AxesInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_axes", () => /** @type {LocalizedString} */ (`價值軸（選填）`), () => /** @type {LocalizedString} */ (`Value axes (optional)`), () => /** @type {LocalizedString} */ (`Ejes de valor (opcional)`), () => /** @type {LocalizedString} */ (`価値軸（任意）`)));
export { admin_topic_axes as "admin_topic_axes" };

/** @typedef {{}} Admin_Topic_CreateInputs */

/**
* | output |
* | --- |
* | "Add system topic" |
**/
const admin_topic_create = /** @type {__ParaglideOptionalMessage<Admin_Topic_CreateInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_create", () => /** @type {LocalizedString} */ (`新增系統題`), () => /** @type {LocalizedString} */ (`Add system topic`), () => /** @type {LocalizedString} */ (`Añadir tema del sistema`), () => /** @type {LocalizedString} */ (`システム題材を追加`)));
export { admin_topic_create as "admin_topic_create" };

/** @typedef {{}} Admin_Topic_DeleteInputs */

/**
* | output |
* | --- |
* | "Delete" |
**/
const admin_topic_delete = /** @type {__ParaglideOptionalMessage<Admin_Topic_DeleteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_delete", () => /** @type {LocalizedString} */ (`刪除`), () => /** @type {LocalizedString} */ (`Delete`), () => /** @type {LocalizedString} */ (`Eliminar`), () => /** @type {LocalizedString} */ (`削除`)));
export { admin_topic_delete as "admin_topic_delete" };

/** @typedef {{}} Admin_Topic_Delete_ConfirmInputs */

/**
* | output |
* | --- |
* | "Delete topic" |
**/
const admin_topic_delete_confirm = /** @type {__ParaglideOptionalMessage<Admin_Topic_Delete_ConfirmInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_delete_confirm", () => /** @type {LocalizedString} */ (`刪除題目`), () => /** @type {LocalizedString} */ (`Delete topic`), () => /** @type {LocalizedString} */ (`Eliminar tema`), () => /** @type {LocalizedString} */ (`題材を削除`)));
export { admin_topic_delete_confirm as "admin_topic_delete_confirm" };

/** @typedef {{}} Admin_Topic_Delete_DetailInputs */

/**
* | output |
* | --- |
* | "This removes the topic from the topic pool. Existing activities and reports remain available." |
**/
const admin_topic_delete_detail = /** @type {__ParaglideOptionalMessage<Admin_Topic_Delete_DetailInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_delete_detail", () => /** @type {LocalizedString} */ (`刪除後，這題會從題庫移除。既有活動和報告仍可查看。`), () => /** @type {LocalizedString} */ (`This removes the topic from the topic pool. Existing activities and reports remain available.`), () => /** @type {LocalizedString} */ (`El tema se retirará del catálogo. Las actividades y los informes existentes seguirán disponibles.`), () => /** @type {LocalizedString} */ (`題材プールから削除されます。既存のアクティビティとレポートは引き続き閲覧できます。`)));
export { admin_topic_delete_detail as "admin_topic_delete_detail" };

/** @typedef {{ title: NonNullable<unknown> }} Admin_Topic_Delete_LabelInputs */

/**
* | output |
* | --- |
* | "Delete {title}" |
**/
const admin_topic_delete_label = /** @type {__ParaglideMessage<Admin_Topic_Delete_LabelInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_delete_label", i => /** @type {LocalizedString} */ (`刪除「${i?.title}」`), i => /** @type {LocalizedString} */ (`Delete ${i?.title}`), i => /** @type {LocalizedString} */ (`Eliminar ${i?.title}`), i => /** @type {LocalizedString} */ (`${i?.title} を削除`)));
export { admin_topic_delete_label as "admin_topic_delete_label" };

/** @typedef {{ title: NonNullable<unknown> }} Admin_Topic_Delete_TitleInputs */

/**
* | output |
* | --- |
* | "Delete {title}?" |
**/
const admin_topic_delete_title = /** @type {__ParaglideMessage<Admin_Topic_Delete_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_delete_title", i => /** @type {LocalizedString} */ (`要刪除「${i?.title}」嗎？`), i => /** @type {LocalizedString} */ (`Delete ${i?.title}?`), i => /** @type {LocalizedString} */ (`¿Eliminar ${i?.title}?`), i => /** @type {LocalizedString} */ (`${i?.title} を削除しますか？`)));
export { admin_topic_delete_title as "admin_topic_delete_title" };

/** @typedef {{}} Admin_Topic_DeletingInputs */

/**
* | output |
* | --- |
* | "Deleting topic" |
**/
const admin_topic_deleting = /** @type {__ParaglideOptionalMessage<Admin_Topic_DeletingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_deleting", () => /** @type {LocalizedString} */ (`正在刪除題目`), () => /** @type {LocalizedString} */ (`Deleting topic`), () => /** @type {LocalizedString} */ (`Eliminando tema`), () => /** @type {LocalizedString} */ (`題材を削除中`)));
export { admin_topic_deleting as "admin_topic_deleting" };

/** @typedef {{}} Admin_Topic_EditInputs */

/**
* | output |
* | --- |
* | "Edit system topic" |
**/
const admin_topic_edit = /** @type {__ParaglideOptionalMessage<Admin_Topic_EditInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_edit", () => /** @type {LocalizedString} */ (`編輯系統題`), () => /** @type {LocalizedString} */ (`Edit system topic`), () => /** @type {LocalizedString} */ (`Editar tema del sistema`), () => /** @type {LocalizedString} */ (`システム題材を編集`)));
export { admin_topic_edit as "admin_topic_edit" };

/** @typedef {{}} Admin_Topic_Edit_ActionInputs */

/**
* | output |
* | --- |
* | "Edit" |
**/
const admin_topic_edit_action = /** @type {__ParaglideOptionalMessage<Admin_Topic_Edit_ActionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_edit_action", () => /** @type {LocalizedString} */ (`編輯`), () => /** @type {LocalizedString} */ (`Edit`), () => /** @type {LocalizedString} */ (`Editar`), () => /** @type {LocalizedString} */ (`編集`)));
export { admin_topic_edit_action as "admin_topic_edit_action" };

/** @typedef {{ title: NonNullable<unknown> }} Admin_Topic_Edit_LabelInputs */

/**
* | output |
* | --- |
* | "Edit {title}" |
**/
const admin_topic_edit_label = /** @type {__ParaglideMessage<Admin_Topic_Edit_LabelInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_edit_label", i => /** @type {LocalizedString} */ (`編輯「${i?.title}」`), i => /** @type {LocalizedString} */ (`Edit ${i?.title}`), i => /** @type {LocalizedString} */ (`Editar ${i?.title}`), i => /** @type {LocalizedString} */ (`${i?.title} を編集`)));
export { admin_topic_edit_label as "admin_topic_edit_label" };

/** @typedef {{}} Admin_Topic_EmptyInputs */

/**
* | output |
* | --- |
* | "There are no system topics yet." |
**/
const admin_topic_empty = /** @type {__ParaglideOptionalMessage<Admin_Topic_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_empty", () => /** @type {LocalizedString} */ (`目前沒有系統題。`), () => /** @type {LocalizedString} */ (`There are no system topics yet.`), () => /** @type {LocalizedString} */ (`Todavía no hay temas del sistema.`), () => /** @type {LocalizedString} */ (`システム題材はまだありません。`)));
export { admin_topic_empty as "admin_topic_empty" };

/** @typedef {{ number: NonNullable<unknown> }} Admin_Topic_PromptInputs */

/**
* | output |
* | --- |
* | "Prompt {number}" |
**/
const admin_topic_prompt = /** @type {__ParaglideMessage<Admin_Topic_PromptInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_prompt", i => /** @type {LocalizedString} */ (`引導問題 ${i?.number}`), i => /** @type {LocalizedString} */ (`Prompt ${i?.number}`), i => /** @type {LocalizedString} */ (`Pregunta ${i?.number}`), i => /** @type {LocalizedString} */ (`問いかけ ${i?.number}`)));
export { admin_topic_prompt as "admin_topic_prompt" };

/** @typedef {{}} Admin_Topic_PromptsInputs */

/**
* | output |
* | --- |
* | "Discussion prompts" |
**/
const admin_topic_prompts = /** @type {__ParaglideOptionalMessage<Admin_Topic_PromptsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_topic_prompts", () => /** @type {LocalizedString} */ (`引導問題`), () => /** @type {LocalizedString} */ (`Discussion prompts`), () => /** @type {LocalizedString} */ (`Preguntas de debate`), () => /** @type {LocalizedString} */ (`議論の問いかけ`)));
export { admin_topic_prompts as "admin_topic_prompts" };

/** @typedef {{ number: NonNullable<unknown> }} Admin_Topic_Remove_PromptInputs */

/**
* | output |
* | --- |
* | "Remove prompt {number}" |
**/
const admin_topic_remove_prompt = /** @type {__ParaglideMessage<Admin_Topic_Remove_PromptInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_topic_remove_prompt", i => /** @type {LocalizedString} */ (`移除引導問題 ${i?.number}`), i => /** @type {LocalizedString} */ (`Remove prompt ${i?.number}`), i => /** @type {LocalizedString} */ (`Quitar pregunta ${i?.number}`), i => /** @type {LocalizedString} */ (`問いかけ ${i?.number} を削除`)));
export { admin_topic_remove_prompt as "admin_topic_remove_prompt" };