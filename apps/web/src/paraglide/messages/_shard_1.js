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

/** @typedef {{}} Admin_PromoteInputs */

/**
* | output |
* | --- |
* | "Make admin" |
**/
const admin_promote = /** @type {__ParaglideOptionalMessage<Admin_PromoteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_promote", () => /** @type {LocalizedString} */ (`設為管理員`), () => /** @type {LocalizedString} */ (`Make admin`), () => /** @type {LocalizedString} */ (`Hacer administración`), () => /** @type {LocalizedString} */ (`管理者にする`)));
export { admin_promote as "admin_promote" };

/** @typedef {{}} Admin_Promote_BodyInputs */

/**
* | output |
* | --- |
* | "They can manage every account, provider key, and platform setting." |
**/
const admin_promote_body = /** @type {__ParaglideOptionalMessage<Admin_Promote_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_promote_body", () => /** @type {LocalizedString} */ (`對方將可管理所有帳號、供應商金鑰與平台設定。`), () => /** @type {LocalizedString} */ (`They can manage every account, provider key, and platform setting.`), () => /** @type {LocalizedString} */ (`Podrá gestionar todas las cuentas, claves de proveedor y ajustes de plataforma.`), () => /** @type {LocalizedString} */ (`すべてのアカウント、プロバイダーキー、プラットフォーム設定を管理できるようになります。`)));
export { admin_promote_body as "admin_promote_body" };

/** @typedef {{}} Admin_Promote_DisabledInputs */

/**
* | output |
* | --- |
* | "Restore the account before making it an admin." |
**/
const admin_promote_disabled = /** @type {__ParaglideOptionalMessage<Admin_Promote_DisabledInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_promote_disabled", () => /** @type {LocalizedString} */ (`帳號停用中，請先恢復再設為管理員。`), () => /** @type {LocalizedString} */ (`Restore the account before making it an admin.`), () => /** @type {LocalizedString} */ (`Restaura la cuenta antes de hacerla administración.`), () => /** @type {LocalizedString} */ (`停止中のアカウントです。復元してから管理者にしてください。`)));
export { admin_promote_disabled as "admin_promote_disabled" };

/** @typedef {{ name: NonNullable<unknown> }} Admin_Promote_LabelInputs */

/**
* | output |
* | --- |
* | "Make {name} an admin" |
**/
const admin_promote_label = /** @type {__ParaglideMessage<Admin_Promote_LabelInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_promote_label", i => /** @type {LocalizedString} */ (`將 ${i?.name} 設為管理員`), i => /** @type {LocalizedString} */ (`Make ${i?.name} an admin`), i => /** @type {LocalizedString} */ (`Hacer administración a ${i?.name}`), i => /** @type {LocalizedString} */ (`${i?.name} を管理者にする`)));
export { admin_promote_label as "admin_promote_label" };

/** @typedef {{ name: NonNullable<unknown> }} Admin_Promote_TitleInputs */

/**
* | output |
* | --- |
* | "Make “{name}” an admin?" |
**/
const admin_promote_title = /** @type {__ParaglideMessage<Admin_Promote_TitleInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_promote_title", i => /** @type {LocalizedString} */ (`將「${i?.name}」設為管理員？`), i => /** @type {LocalizedString} */ (`Make “${i?.name}” an admin?`), i => /** @type {LocalizedString} */ (`¿Convertir a «${i?.name}» en administración?`), i => /** @type {LocalizedString} */ (`「${i?.name}」を管理者にしますか？`)));
export { admin_promote_title as "admin_promote_title" };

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
* | "The build-time fallback chain; changes go through a providers.config.yaml PR." |
**/
const admin_providers_chain_desc = /** @type {__ParaglideOptionalMessage<Admin_Providers_Chain_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_chain_desc", () => /** @type {LocalizedString} */ (`build-time 設定的保底鏈；修改走 providers.config.yaml PR。`), () => /** @type {LocalizedString} */ (`The build-time fallback chain; changes go through a providers.config.yaml PR.`), () => /** @type {LocalizedString} */ (`La cadena de respaldo definida en build; los cambios van por PR de providers.config.yaml.`), () => /** @type {LocalizedString} */ (`ビルド時に設定されるフォールバックチェーン。変更は providers.config.yaml の PR で行います。`)));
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
* | "Runtime keyed members of the platform pool: add keys, set quotas, and approve ZDR — no deploy needed." |
**/
const admin_providers_pool_desc = /** @type {__ParaglideOptionalMessage<Admin_Providers_Pool_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_pool_desc", () => /** @type {LocalizedString} */ (`平台池的 runtime keyed 成員：新增、設定額度、通過 ZDR 核可後生效；不用等發版。`), () => /** @type {LocalizedString} */ (`Runtime keyed members of the platform pool: add keys, set quotas, and approve ZDR — no deploy needed.`), () => /** @type {LocalizedString} */ (`Miembros con key del pool en runtime: añade claves, fija cuotas y aprueba ZDR sin desplegar.`), () => /** @type {LocalizedString} */ (`プラットフォームプールのランタイム管理メンバー：キーの追加、クォータ設定、ZDR 承認がデプロイ不要で行えます。`)));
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

/** @typedef {{ n: NonNullable<unknown> }} Admin_Providers_Quota_LevelInputs */

/**
* | output |
* | --- |
* | "Quota {n}%" |
**/
const admin_providers_quota_level = /** @type {__ParaglideMessage<Admin_Providers_Quota_LevelInputs>} */ (/* @__PURE__ */ __paraglideMessage("admin_providers_quota_level", i => /** @type {LocalizedString} */ (`額度 ${i?.n}%`), i => /** @type {LocalizedString} */ (`Quota ${i?.n}%`), i => /** @type {LocalizedString} */ (`Cuota ${i?.n}%`), i => /** @type {LocalizedString} */ (`クォータ使用率 ${i?.n}%`)));
export { admin_providers_quota_level as "admin_providers_quota_level" };

/** @typedef {{}} Admin_Providers_Quota_OptionalInputs */

/**
* | output |
* | --- |
* | "Quota USD (optional)" |
**/
const admin_providers_quota_optional = /** @type {__ParaglideOptionalMessage<Admin_Providers_Quota_OptionalInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_providers_quota_optional", () => /** @type {LocalizedString} */ (`額度 USD（選填）`), () => /** @type {LocalizedString} */ (`Quota USD (optional)`), () => /** @type {LocalizedString} */ (`Cuota USD (opcional)`), () => /** @type {LocalizedString} */ (`クォータ USD（任意）`)));
export { admin_providers_quota_optional as "admin_providers_quota_optional" };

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

/** @typedef {{}} Admin_Search_EmptyInputs */

/**
* | output |
* | --- |
* | "No accounts match." |
**/
const admin_search_empty = /** @type {__ParaglideOptionalMessage<Admin_Search_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_search_empty", () => /** @type {LocalizedString} */ (`沒有符合的帳號。`), () => /** @type {LocalizedString} */ (`No accounts match.`), () => /** @type {LocalizedString} */ (`Ninguna cuenta coincide.`), () => /** @type {LocalizedString} */ (`一致するアカウントはありません。`)));
export { admin_search_empty as "admin_search_empty" };

/** @typedef {{}} Admin_Search_UsersInputs */

/**
* | output |
* | --- |
* | "Search accounts" |
**/
const admin_search_users = /** @type {__ParaglideOptionalMessage<Admin_Search_UsersInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("admin_search_users", () => /** @type {LocalizedString} */ (`搜尋帳號`), () => /** @type {LocalizedString} */ (`Search accounts`), () => /** @type {LocalizedString} */ (`Buscar cuentas`), () => /** @type {LocalizedString} */ (`アカウントを検索`)));
export { admin_search_users as "admin_search_users" };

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