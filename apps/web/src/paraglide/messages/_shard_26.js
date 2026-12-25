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

/** @typedef {{}} Usage_Month_SubtitleInputs */

/**
* | output |
* | --- |
* | "LLM usage and spend attributed to your account, accumulated on the UTC calendar month." |
**/
const usage_month_subtitle = /** @type {__ParaglideOptionalMessage<Usage_Month_SubtitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_month_subtitle", () => /** @type {LocalizedString} */ (`記在你帳上的本月 LLM 用量與花費，依 UTC 月曆累計。`), () => /** @type {LocalizedString} */ (`LLM usage and spend attributed to your account, accumulated on the UTC calendar month.`), () => /** @type {LocalizedString} */ (`Uso y gasto de LLM atribuidos a tu cuenta, acumulados en el mes calendario UTC.`), () => /** @type {LocalizedString} */ (`あなたのアカウントに紐づく今月の LLM 使用量と支出（UTC の暦月で累計）。`)));
export { usage_month_subtitle as "usage_month_subtitle" };

/** @typedef {{}} Usage_Month_TitleInputs */

/**
* | output |
* | --- |
* | "This month's spend" |
**/
const usage_month_title = /** @type {__ParaglideOptionalMessage<Usage_Month_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_month_title", () => /** @type {LocalizedString} */ (`本月花費`), () => /** @type {LocalizedString} */ (`This month's spend`), () => /** @type {LocalizedString} */ (`Gasto de este mes`), () => /** @type {LocalizedString} */ (`今月の支出`)));
export { usage_month_title as "usage_month_title" };

/** @typedef {{}} Usage_No_KeysInputs */

/**
* | output |
* | --- |
* | "You have no API keys yet. This panel only tracks usage on your own keys, so it starts recording once you add one." |
**/
const usage_no_keys = /** @type {__ParaglideOptionalMessage<Usage_No_KeysInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_no_keys", () => /** @type {LocalizedString} */ (`你還沒有自備 API key。這裡只記錄你自己的 key 用掉的量，新增 key 之後就會開始記錄。`), () => /** @type {LocalizedString} */ (`You have no API keys yet. This panel only tracks usage on your own keys, so it starts recording once you add one.`), () => /** @type {LocalizedString} */ (`Aún no tienes keys de API propias. Este panel solo registra el uso de tus propias keys y empieza a registrar cuando agregues una.`), () => /** @type {LocalizedString} */ (`API キーはまだありません。このパネルは自分のキーの使用量のみを記録するため、キーを追加すると記録が始まります。`)));
export { usage_no_keys as "usage_no_keys" };

/** @typedef {{}} Usage_No_Keys_ActionInputs */

/**
* | output |
* | --- |
* | "Add an API key" |
**/
const usage_no_keys_action = /** @type {__ParaglideOptionalMessage<Usage_No_Keys_ActionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_no_keys_action", () => /** @type {LocalizedString} */ (`前往新增 API key`), () => /** @type {LocalizedString} */ (`Add an API key`), () => /** @type {LocalizedString} */ (`Agregar una key de API`), () => /** @type {LocalizedString} */ (`API キーを追加`)));
export { usage_no_keys_action as "usage_no_keys_action" };

/** @typedef {{}} Usage_No_QuotaInputs */

/**
* | output |
* | --- |
* | "No quota set" |
**/
const usage_no_quota = /** @type {__ParaglideOptionalMessage<Usage_No_QuotaInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_no_quota", () => /** @type {LocalizedString} */ (`未設定額度`), () => /** @type {LocalizedString} */ (`No quota set`), () => /** @type {LocalizedString} */ (`Sin cuota`), () => /** @type {LocalizedString} */ (`クォータ未設定`)));
export { usage_no_quota as "usage_no_quota" };

/** @typedef {{ quota: NonNullable<unknown> }} Usage_Of_QuotaInputs */

/**
* | output |
* | --- |
* | "quota {quota} tokens" |
**/
const usage_of_quota = /** @type {__ParaglideMessage<Usage_Of_QuotaInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_of_quota", i => /** @type {LocalizedString} */ (`額度 ${i?.quota} tokens`), i => /** @type {LocalizedString} */ (`quota ${i?.quota} tokens`), i => /** @type {LocalizedString} */ (`cuota ${i?.quota} tokens`), i => /** @type {LocalizedString} */ (`クォータ ${i?.quota} トークン`)));
export { usage_of_quota as "usage_of_quota" };

/** @typedef {{}} Usage_Owner_PlatformInputs */

/**
* | output |
* | --- |
* | "Platform key" |
**/
const usage_owner_platform = /** @type {__ParaglideOptionalMessage<Usage_Owner_PlatformInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_owner_platform", () => /** @type {LocalizedString} */ (`平台 key`), () => /** @type {LocalizedString} */ (`Platform key`), () => /** @type {LocalizedString} */ (`Key de plataforma`), () => /** @type {LocalizedString} */ (`プラットフォームキー`)));
export { usage_owner_platform as "usage_owner_platform" };

/** @typedef {{}} Usage_Panel_TitleInputs */

/**
* | output |
* | --- |
* | "LLM usage" |
**/
const usage_panel_title = /** @type {__ParaglideOptionalMessage<Usage_Panel_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_panel_title", () => /** @type {LocalizedString} */ (`LLM 用量`), () => /** @type {LocalizedString} */ (`LLM usage`), () => /** @type {LocalizedString} */ (`Uso de LLM`), () => /** @type {LocalizedString} */ (`LLM 使用量`)));
export { usage_panel_title as "usage_panel_title" };

/** @typedef {{ percent: NonNullable<unknown> }} Usage_PercentInputs */

/**
* | output |
* | --- |
* | "{percent}% used" |
**/
const usage_percent = /** @type {__ParaglideMessage<Usage_PercentInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_percent", i => /** @type {LocalizedString} */ (`已使用 ${i?.percent}%`), i => /** @type {LocalizedString} */ (`${i?.percent}% used`), i => /** @type {LocalizedString} */ (`${i?.percent}% usado`), i => /** @type {LocalizedString} */ (`${i?.percent}% 使用`)));
export { usage_percent as "usage_percent" };

/** @typedef {{}} Usage_Quota_InvalidInputs */

/**
* | output |
* | --- |
* | "Enter a whole number of at least 1,000 tokens." |
**/
const usage_quota_invalid = /** @type {__ParaglideOptionalMessage<Usage_Quota_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_quota_invalid", () => /** @type {LocalizedString} */ (`額度請填整數，至少 1,000 tokens。`), () => /** @type {LocalizedString} */ (`Enter a whole number of at least 1,000 tokens.`), () => /** @type {LocalizedString} */ (`Escribe un número entero de al menos 1.000 tokens.`), () => /** @type {LocalizedString} */ (`1,000 トークン以上の整数を入力してください。`)));
export { usage_quota_invalid as "usage_quota_invalid" };

/** @typedef {{}} Usage_Quota_LabelInputs */

/**
* | output |
* | --- |
* | "Monthly quota (tokens)" |
**/
const usage_quota_label = /** @type {__ParaglideOptionalMessage<Usage_Quota_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_quota_label", () => /** @type {LocalizedString} */ (`每月額度（tokens）`), () => /** @type {LocalizedString} */ (`Monthly quota (tokens)`), () => /** @type {LocalizedString} */ (`Cuota mensual (tokens)`), () => /** @type {LocalizedString} */ (`月次クォータ（トークン）`)));
export { usage_quota_label as "usage_quota_label" };

/** @typedef {{}} Usage_Quota_RemoveInputs */

/**
* | output |
* | --- |
* | "Remove quota" |
**/
const usage_quota_remove = /** @type {__ParaglideOptionalMessage<Usage_Quota_RemoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_quota_remove", () => /** @type {LocalizedString} */ (`移除額度`), () => /** @type {LocalizedString} */ (`Remove quota`), () => /** @type {LocalizedString} */ (`Quitar cuota`), () => /** @type {LocalizedString} */ (`クォータを削除`)));
export { usage_quota_remove as "usage_quota_remove" };

/** @typedef {{ from: NonNullable<unknown>, to: NonNullable<unknown> }} Usage_RangeInputs */

/**
* | output |
* | --- |
* | "{from} to {to}" |
**/
const usage_range = /** @type {__ParaglideMessage<Usage_RangeInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_range", i => /** @type {LocalizedString} */ (`${i?.from} 至 ${i?.to}`), i => /** @type {LocalizedString} */ (`${i?.from} to ${i?.to}`), i => /** @type {LocalizedString} */ (`${i?.from} a ${i?.to}`), i => /** @type {LocalizedString} */ (`${i?.from} 〜 ${i?.to}`)));
export { usage_range as "usage_range" };

/** @typedef {{ date: NonNullable<unknown> }} Usage_ResetsInputs */

/**
* | output |
* | --- |
* | "Resets {date}" |
**/
const usage_resets = /** @type {__ParaglideMessage<Usage_ResetsInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_resets", i => /** @type {LocalizedString} */ (`${i?.date} 重置`), i => /** @type {LocalizedString} */ (`Resets ${i?.date}`), i => /** @type {LocalizedString} */ (`Se reinicia el ${i?.date}`), i => /** @type {LocalizedString} */ (`${i?.date} にリセット`)));
export { usage_resets as "usage_resets" };

/** @typedef {{}} Usage_RetryInputs */

/**
* | output |
* | --- |
* | "Retry" |
**/
const usage_retry = /** @type {__ParaglideOptionalMessage<Usage_RetryInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_retry", () => /** @type {LocalizedString} */ (`重試`), () => /** @type {LocalizedString} */ (`Retry`), () => /** @type {LocalizedString} */ (`Reintentar`), () => /** @type {LocalizedString} */ (`再試行`)));
export { usage_retry as "usage_retry" };

/** @typedef {{}} Usage_Source_AllInputs */

/**
* | output |
* | --- |
* | "All" |
**/
const usage_source_all = /** @type {__ParaglideOptionalMessage<Usage_Source_AllInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_source_all", () => /** @type {LocalizedString} */ (`全部`), () => /** @type {LocalizedString} */ (`All`), () => /** @type {LocalizedString} */ (`Todo`), () => /** @type {LocalizedString} */ (`すべて`)));
export { usage_source_all as "usage_source_all" };

/** @typedef {{}} Usage_Source_LabelInputs */

/**
* | output |
* | --- |
* | "Source pool" |
**/
const usage_source_label = /** @type {__ParaglideOptionalMessage<Usage_Source_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_source_label", () => /** @type {LocalizedString} */ (`來源池`), () => /** @type {LocalizedString} */ (`Source pool`), () => /** @type {LocalizedString} */ (`Pool de origen`), () => /** @type {LocalizedString} */ (`ソースプール`)));
export { usage_source_label as "usage_source_label" };

/** @typedef {{}} Usage_Source_PlatformInputs */

/**
* | output |
* | --- |
* | "Platform keys" |
**/
const usage_source_platform = /** @type {__ParaglideOptionalMessage<Usage_Source_PlatformInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_source_platform", () => /** @type {LocalizedString} */ (`平台 key`), () => /** @type {LocalizedString} */ (`Platform keys`), () => /** @type {LocalizedString} */ (`Keys de plataforma`), () => /** @type {LocalizedString} */ (`プラットフォームキー`)));
export { usage_source_platform as "usage_source_platform" };

/** @typedef {{}} Usage_Source_TeacherInputs */

/**
* | output |
* | --- |
* | "Teacher keys" |
**/
const usage_source_teacher = /** @type {__ParaglideOptionalMessage<Usage_Source_TeacherInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_source_teacher", () => /** @type {LocalizedString} */ (`老師 key`), () => /** @type {LocalizedString} */ (`Teacher keys`), () => /** @type {LocalizedString} */ (`Keys de profesores`), () => /** @type {LocalizedString} */ (`教師キー`)));
export { usage_source_teacher as "usage_source_teacher" };

/** @typedef {{ platform: NonNullable<unknown>, platformPct: NonNullable<unknown>, teacher: NonNullable<unknown>, teacherPct: NonNullable<unknown> }} Usage_SplitInputs */

/**
* | output |
* | --- |
* | "Platform keys {platform} ({platformPct}%) · Teacher keys {teacher} ({teacherPct}%)" |
**/
const usage_split = /** @type {__ParaglideMessage<Usage_SplitInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_split", i => /** @type {LocalizedString} */ (`平台 key ${i?.platform}（${i?.platformPct}%）· 老師 key ${i?.teacher}（${i?.teacherPct}%）`), i => /** @type {LocalizedString} */ (`Platform keys ${i?.platform} (${i?.platformPct}%) · Teacher keys ${i?.teacher} (${i?.teacherPct}%)`), i => /** @type {LocalizedString} */ (`Keys de plataforma ${i?.platform} (${i?.platformPct}%) · Keys de profesores ${i?.teacher} (${i?.teacherPct}%)`), i => /** @type {LocalizedString} */ (`プラットフォームキー ${i?.platform}（${i?.platformPct}%）· 教師キー ${i?.teacher}（${i?.teacherPct}%）`)));
export { usage_split as "usage_split" };

/** @typedef {{}} Usage_Threshold_EmailedInputs */

/**
* | output |
* | --- |
* | "Email sent" |
**/
const usage_threshold_emailed = /** @type {__ParaglideOptionalMessage<Usage_Threshold_EmailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_threshold_emailed", () => /** @type {LocalizedString} */ (`已寄出通知`), () => /** @type {LocalizedString} */ (`Email sent`), () => /** @type {LocalizedString} */ (`Correo enviado`), () => /** @type {LocalizedString} */ (`メール送信済み`)));
export { usage_threshold_emailed as "usage_threshold_emailed" };

/** @typedef {{}} Usage_Threshold_PendingInputs */

/**
* | output |
* | --- |
* | "Reached, email pending" |
**/
const usage_threshold_pending = /** @type {__ParaglideOptionalMessage<Usage_Threshold_PendingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_threshold_pending", () => /** @type {LocalizedString} */ (`已到達，待寄送`), () => /** @type {LocalizedString} */ (`Reached, email pending`), () => /** @type {LocalizedString} */ (`Alcanzado, correo pendiente`), () => /** @type {LocalizedString} */ (`到達済み、送信待ち`)));
export { usage_threshold_pending as "usage_threshold_pending" };

/** @typedef {{}} Usage_Threshold_WaitingInputs */

/**
* | output |
* | --- |
* | "Not reached" |
**/
const usage_threshold_waiting = /** @type {__ParaglideOptionalMessage<Usage_Threshold_WaitingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_threshold_waiting", () => /** @type {LocalizedString} */ (`未到達`), () => /** @type {LocalizedString} */ (`Not reached`), () => /** @type {LocalizedString} */ (`No alcanzado`), () => /** @type {LocalizedString} */ (`未到達`)));
export { usage_threshold_waiting as "usage_threshold_waiting" };

/** @typedef {{}} Usage_TitleInputs */

/**
* | output |
* | --- |
* | "Usage" |
**/
const usage_title = /** @type {__ParaglideOptionalMessage<Usage_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_title", () => /** @type {LocalizedString} */ (`用量`), () => /** @type {LocalizedString} */ (`Usage`), () => /** @type {LocalizedString} */ (`Uso`), () => /** @type {LocalizedString} */ (`使用量`)));
export { usage_title as "usage_title" };

/** @typedef {{ tokens: NonNullable<unknown>, requests: NonNullable<unknown> }} Usage_TokensInputs */

/**
* | output |
* | --- |
* | "{tokens} tokens · {requests} turns" |
**/
const usage_tokens = /** @type {__ParaglideMessage<Usage_TokensInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_tokens", i => /** @type {LocalizedString} */ (`${i?.tokens} tokens · ${i?.requests} 輪對話`), i => /** @type {LocalizedString} */ (`${i?.tokens} tokens · ${i?.requests} turns`), i => /** @type {LocalizedString} */ (`${i?.tokens} tokens · ${i?.requests} turnos`), i => /** @type {LocalizedString} */ (`${i?.tokens} トークン · ${i?.requests} ラウンド`)));
export { usage_tokens as "usage_tokens" };

/** @typedef {{}} Verify_Account_CaptionInputs */

/**
* | output |
* | --- |
* | "This link belongs to the account:" |
**/
const verify_account_caption = /** @type {__ParaglideOptionalMessage<Verify_Account_CaptionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_account_caption", () => /** @type {LocalizedString} */ (`這個連結屬於以下帳號：`), () => /** @type {LocalizedString} */ (`This link belongs to the account:`), () => /** @type {LocalizedString} */ (`Este enlace pertenece a la cuenta:`), () => /** @type {LocalizedString} */ (`このリンクは次のアカウントのものです：`)));
export { verify_account_caption as "verify_account_caption" };

/** @typedef {{}} Verify_Account_WarningInputs */

/**
* | output |
* | --- |
* | "If you did not register this account, do not verify it." |
**/
const verify_account_warning = /** @type {__ParaglideOptionalMessage<Verify_Account_WarningInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_account_warning", () => /** @type {LocalizedString} */ (`如果這個帳號不是你註冊的，請不要按驗證。`), () => /** @type {LocalizedString} */ (`If you did not register this account, do not verify it.`), () => /** @type {LocalizedString} */ (`Si no registraste esta cuenta, no la verifiques.`), () => /** @type {LocalizedString} */ (`このアカウントを登録した覚えがない場合は、認証しないでください。`)));
export { verify_account_warning as "verify_account_warning" };

/** @typedef {{}} Verify_BusyInputs */

/**
* | output |
* | --- |
* | "Verifying this link…" |
**/
const verify_busy = /** @type {__ParaglideOptionalMessage<Verify_BusyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_busy", () => /** @type {LocalizedString} */ (`正在驗證這個連結…`), () => /** @type {LocalizedString} */ (`Verifying this link…`), () => /** @type {LocalizedString} */ (`Verificando este enlace…`), () => /** @type {LocalizedString} */ (`このリンクを確認中…`)));
export { verify_busy as "verify_busy" };

/** @typedef {{}} Verify_Cancel_DoneInputs */

/**
* | output |
* | --- |
* | "The email change has been cancelled." |
**/
const verify_cancel_done = /** @type {__ParaglideOptionalMessage<Verify_Cancel_DoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_cancel_done", () => /** @type {LocalizedString} */ (`信箱變更已取消。`), () => /** @type {LocalizedString} */ (`The email change has been cancelled.`), () => /** @type {LocalizedString} */ (`El cambio de correo se ha cancelado.`), () => /** @type {LocalizedString} */ (`メール変更は取り消されました。`)));
export { verify_cancel_done as "verify_cancel_done" };

/** @typedef {{}} Verify_Cancel_HintInputs */

/**
* | output |
* | --- |
* | "This link cancels the requested email change." |
**/
const verify_cancel_hint = /** @type {__ParaglideOptionalMessage<Verify_Cancel_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_cancel_hint", () => /** @type {LocalizedString} */ (`這個連結會取消申請中的信箱變更。`), () => /** @type {LocalizedString} */ (`This link cancels the requested email change.`), () => /** @type {LocalizedString} */ (`Este enlace cancela el cambio de correo solicitado.`), () => /** @type {LocalizedString} */ (`このリンクは申請中のメール変更を取り消します。`)));
export { verify_cancel_hint as "verify_cancel_hint" };

/** @typedef {{}} Verify_Cancel_SubmitInputs */

/**
* | output |
* | --- |
* | "Cancel the change" |
**/
const verify_cancel_submit = /** @type {__ParaglideOptionalMessage<Verify_Cancel_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_cancel_submit", () => /** @type {LocalizedString} */ (`取消變更`), () => /** @type {LocalizedString} */ (`Cancel the change`), () => /** @type {LocalizedString} */ (`Cancelar el cambio`), () => /** @type {LocalizedString} */ (`変更を取り消す`)));
export { verify_cancel_submit as "verify_cancel_submit" };

/** @typedef {{}} Verify_Cancel_TitleInputs */

/**
* | output |
* | --- |
* | "Cancel the email change" |
**/
const verify_cancel_title = /** @type {__ParaglideOptionalMessage<Verify_Cancel_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_cancel_title", () => /** @type {LocalizedString} */ (`取消信箱變更`), () => /** @type {LocalizedString} */ (`Cancel the email change`), () => /** @type {LocalizedString} */ (`Cancelar el cambio de correo`), () => /** @type {LocalizedString} */ (`メール変更の取り消し`)));
export { verify_cancel_title as "verify_cancel_title" };

/** @typedef {{}} Verify_Change_DoneInputs */

/**
* | output |
* | --- |
* | "The sign-in email has been updated." |
**/
const verify_change_done = /** @type {__ParaglideOptionalMessage<Verify_Change_DoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_change_done", () => /** @type {LocalizedString} */ (`登入信箱已更新。`), () => /** @type {LocalizedString} */ (`The sign-in email has been updated.`), () => /** @type {LocalizedString} */ (`El correo de acceso se ha actualizado.`), () => /** @type {LocalizedString} */ (`サインイン用メールアドレスを更新しました。`)));
export { verify_change_done as "verify_change_done" };

/** @typedef {{}} Verify_Change_HintInputs */

/**
* | output |
* | --- |
* | "This link switches the account sign-in email to this address." |
**/
const verify_change_hint = /** @type {__ParaglideOptionalMessage<Verify_Change_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_change_hint", () => /** @type {LocalizedString} */ (`這個連結會把帳號的登入信箱換成這個地址。`), () => /** @type {LocalizedString} */ (`This link switches the account sign-in email to this address.`), () => /** @type {LocalizedString} */ (`Este enlace cambia el correo de acceso de la cuenta a esta dirección.`), () => /** @type {LocalizedString} */ (`このリンクは、アカウントのサインイン用メールアドレスをこのアドレスに切り替えます。`)));
export { verify_change_hint as "verify_change_hint" };

/** @typedef {{}} Verify_Change_SubmitInputs */

/**
* | output |
* | --- |
* | "Complete the change" |
**/
const verify_change_submit = /** @type {__ParaglideOptionalMessage<Verify_Change_SubmitInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_change_submit", () => /** @type {LocalizedString} */ (`完成變更`), () => /** @type {LocalizedString} */ (`Complete the change`), () => /** @type {LocalizedString} */ (`Completar el cambio`), () => /** @type {LocalizedString} */ (`変更を完了`)));
export { verify_change_submit as "verify_change_submit" };

/** @typedef {{}} Verify_Change_TitleInputs */

/**
* | output |
* | --- |
* | "Confirm the email change" |
**/
const verify_change_title = /** @type {__ParaglideOptionalMessage<Verify_Change_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_change_title", () => /** @type {LocalizedString} */ (`確認信箱變更`), () => /** @type {LocalizedString} */ (`Confirm the email change`), () => /** @type {LocalizedString} */ (`Confirmar el cambio de correo`), () => /** @type {LocalizedString} */ (`メール変更の確認`)));
export { verify_change_title as "verify_change_title" };

/** @typedef {{}} Verify_ContinueInputs */

/**
* | output |
* | --- |
* | "Go to the classroom" |
**/
const verify_continue = /** @type {__ParaglideOptionalMessage<Verify_ContinueInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_continue", () => /** @type {LocalizedString} */ (`回到教室`), () => /** @type {LocalizedString} */ (`Go to the classroom`), () => /** @type {LocalizedString} */ (`Ir al aula`), () => /** @type {LocalizedString} */ (`教室へ戻る`)));
export { verify_continue as "verify_continue" };

/** @typedef {{}} Verify_DoneInputs */

/**
* | output |
* | --- |
* | "Your email is verified. Password resets and notices will go to this address." |
**/
const verify_done = /** @type {__ParaglideOptionalMessage<Verify_DoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_done", () => /** @type {LocalizedString} */ (`信箱已驗證，之後的重設密碼與通知信都會寄到這裡。`), () => /** @type {LocalizedString} */ (`Your email is verified. Password resets and notices will go to this address.`), () => /** @type {LocalizedString} */ (`Tu correo está verificado. Los restablecimientos y avisos llegarán a esta dirección.`), () => /** @type {LocalizedString} */ (`メールアドレスの検証が完了しました。以後のパスワード再設定や通知はこのアドレスに届きます。`)));
export { verify_done as "verify_done" };

/** @typedef {{}} Verify_Gate_Email_ToInputs */

/**
* | output |
* | --- |
* | "We sent a verification email to" |
**/
const verify_gate_email_to = /** @type {__ParaglideOptionalMessage<Verify_Gate_Email_ToInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_email_to", () => /** @type {LocalizedString} */ (`驗證信已寄到`), () => /** @type {LocalizedString} */ (`We sent a verification email to`), () => /** @type {LocalizedString} */ (`Te enviamos un correo de verificación a`), () => /** @type {LocalizedString} */ (`確認メールを送信しました：`)));
export { verify_gate_email_to as "verify_gate_email_to" };

/** @typedef {{}} Verify_Gate_FailedInputs */

/**
* | output |
* | --- |
* | "Resend failed. Please try again later." |
**/
const verify_gate_failed = /** @type {__ParaglideOptionalMessage<Verify_Gate_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_failed", () => /** @type {LocalizedString} */ (`重寄失敗，請稍後再試。`), () => /** @type {LocalizedString} */ (`Resend failed. Please try again later.`), () => /** @type {LocalizedString} */ (`No se pudo reenviar. Inténtalo más tarde.`), () => /** @type {LocalizedString} */ (`再送に失敗しました。後ほどお試しください。`)));
export { verify_gate_failed as "verify_gate_failed" };

/** @typedef {{}} Verify_Gate_HintInputs */

/**
* | output |
* | --- |
* | "Open the link in the email to finish verifying and continue. Didn't get it? Resend below." |
**/
const verify_gate_hint = /** @type {__ParaglideOptionalMessage<Verify_Gate_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_hint", () => /** @type {LocalizedString} */ (`點擊信中的連結完成驗證，即可繼續使用；若沒收到，可以重新寄送。`), () => /** @type {LocalizedString} */ (`Open the link in the email to finish verifying and continue. Didn't get it? Resend below.`), () => /** @type {LocalizedString} */ (`Abre el enlace del correo para terminar de verificar y continuar. ¿No llegó? Reenvíalo abajo.`), () => /** @type {LocalizedString} */ (`メール内のリンクを開いて認証を完了すると続行できます。届かない場合は下から再送できます。`)));
export { verify_gate_hint as "verify_gate_hint" };

/** @typedef {{}} Verify_Gate_LogoutInputs */

/**
* | output |
* | --- |
* | "Log out" |
**/
const verify_gate_logout = /** @type {__ParaglideOptionalMessage<Verify_Gate_LogoutInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_logout", () => /** @type {LocalizedString} */ (`登出`), () => /** @type {LocalizedString} */ (`Log out`), () => /** @type {LocalizedString} */ (`Cerrar sesión`), () => /** @type {LocalizedString} */ (`サインアウト`)));
export { verify_gate_logout as "verify_gate_logout" };

/** @typedef {{}} Verify_Gate_ResendInputs */

/**
* | output |
* | --- |
* | "Resend verification email" |
**/
const verify_gate_resend = /** @type {__ParaglideOptionalMessage<Verify_Gate_ResendInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_resend", () => /** @type {LocalizedString} */ (`重新寄送驗證信`), () => /** @type {LocalizedString} */ (`Resend verification email`), () => /** @type {LocalizedString} */ (`Reenviar correo de verificación`), () => /** @type {LocalizedString} */ (`確認メールを再送`)));
export { verify_gate_resend as "verify_gate_resend" };

/** @typedef {{}} Verify_Gate_SentInputs */

/**
* | output |
* | --- |
* | "Resent" |
**/
const verify_gate_sent = /** @type {__ParaglideOptionalMessage<Verify_Gate_SentInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_sent", () => /** @type {LocalizedString} */ (`已重新寄送`), () => /** @type {LocalizedString} */ (`Resent`), () => /** @type {LocalizedString} */ (`Reenviado`), () => /** @type {LocalizedString} */ (`再送しました`)));
export { verify_gate_sent as "verify_gate_sent" };

/** @typedef {{}} Verify_Gate_TitleInputs */

/**
* | output |
* | --- |
* | "Verify your email first" |
**/
const verify_gate_title = /** @type {__ParaglideOptionalMessage<Verify_Gate_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_title", () => /** @type {LocalizedString} */ (`請先驗證信箱`), () => /** @type {LocalizedString} */ (`Verify your email first`), () => /** @type {LocalizedString} */ (`Verifica tu correo primero`), () => /** @type {LocalizedString} */ (`先にメールアドレスを検証してください`)));
export { verify_gate_title as "verify_gate_title" };

/** @typedef {{}} Verify_Gate_Wrong_EmailInputs */

/**
* | output |
* | --- |
* | "Wrong address? Log out and register again with the correct email." |
**/
const verify_gate_wrong_email = /** @type {__ParaglideOptionalMessage<Verify_Gate_Wrong_EmailInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_gate_wrong_email", () => /** @type {LocalizedString} */ (`信箱打錯了？登出後用正確的信箱重新註冊即可。`), () => /** @type {LocalizedString} */ (`Wrong address? Log out and register again with the correct email.`), () => /** @type {LocalizedString} */ (`¿El correo no es correcto? Cierra la sesión y regístrate de nuevo con el correo correcto.`), () => /** @type {LocalizedString} */ (`メールアドレスを間違えましたか？ログアウトして正しいメールアドレスで再登録してください。`)));
export { verify_gate_wrong_email as "verify_gate_wrong_email" };

/** @typedef {{}} Verify_HintInputs */

/**
* | output |
* | --- |
* | "Use the button below to finish verifying this address." |
**/
const verify_hint = /** @type {__ParaglideOptionalMessage<Verify_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_hint", () => /** @type {LocalizedString} */ (`按下面的按鈕，完成這個信箱的驗證。`), () => /** @type {LocalizedString} */ (`Use the button below to finish verifying this address.`), () => /** @type {LocalizedString} */ (`Usa el botón de abajo para terminar de verificar esta dirección.`), () => /** @type {LocalizedString} */ (`下のボタンで、このアドレスの検証を完了してください。`)));
export { verify_hint as "verify_hint" };

/** @typedef {{}} Verify_InvalidInputs */

/**
* | output |
* | --- |
* | "This verification link is invalid or has expired." |
**/
const verify_invalid = /** @type {__ParaglideOptionalMessage<Verify_InvalidInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("verify_invalid", () => /** @type {LocalizedString} */ (`這個驗證連結無效或已過期。`), () => /** @type {LocalizedString} */ (`This verification link is invalid or has expired.`), () => /** @type {LocalizedString} */ (`Este enlace de verificación no es válido o ha caducado.`), () => /** @type {LocalizedString} */ (`この検証リンクは無効か、有効期限が切れています。`)));
export { verify_invalid as "verify_invalid" };