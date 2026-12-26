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

/** @typedef {{}} Thinking_HintInputs */

/**
* | output |
* | --- |
* | "Six axes for six thinking goals, showing what was observed in this dialogue. This is not a grade." |
**/
const thinking_hint = /** @type {__ParaglideOptionalMessage<Thinking_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_hint", () => /** @type {LocalizedString} */ (`六條軸對應六項思辨力目標，呈現這場對話裡觀察到的表現。這不是成績。`), () => /** @type {LocalizedString} */ (`Six axes for six thinking goals, showing what was observed in this dialogue. This is not a grade.`), () => /** @type {LocalizedString} */ (`Seis ejes para seis metas de pensamiento, según lo observado en este diálogo. No es una nota.`), () => /** @type {LocalizedString} */ (`6つの軸が6つの思考目標に対応し、この対話で観察された様子を示します。成績ではありません。`)));
export { thinking_hint as "thinking_hint" };

/** @typedef {{}} Thinking_Level_0Inputs */

/**
* | output |
* | --- |
* | "Not observed" |
**/
const thinking_level_0 = /** @type {__ParaglideOptionalMessage<Thinking_Level_0Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_level_0", () => /** @type {LocalizedString} */ (`未觀察到`), () => /** @type {LocalizedString} */ (`Not observed`), () => /** @type {LocalizedString} */ (`No observado`), () => /** @type {LocalizedString} */ (`未観察`)));
export { thinking_level_0 as "thinking_level_0" };

/** @typedef {{}} Thinking_Level_1Inputs */

/**
* | output |
* | --- |
* | "Emerging" |
**/
const thinking_level_1 = /** @type {__ParaglideOptionalMessage<Thinking_Level_1Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_level_1", () => /** @type {LocalizedString} */ (`初步`), () => /** @type {LocalizedString} */ (`Emerging`), () => /** @type {LocalizedString} */ (`Inicial`), () => /** @type {LocalizedString} */ (`萌芽`)));
export { thinking_level_1 as "thinking_level_1" };

/** @typedef {{}} Thinking_Level_2Inputs */

/**
* | output |
* | --- |
* | "Partly" |
**/
const thinking_level_2 = /** @type {__ParaglideOptionalMessage<Thinking_Level_2Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_level_2", () => /** @type {LocalizedString} */ (`部分`), () => /** @type {LocalizedString} */ (`Partly`), () => /** @type {LocalizedString} */ (`En parte`), () => /** @type {LocalizedString} */ (`部分的`)));
export { thinking_level_2 as "thinking_level_2" };

/** @typedef {{}} Thinking_Level_3Inputs */

/**
* | output |
* | --- |
* | "Met" |
**/
const thinking_level_3 = /** @type {__ParaglideOptionalMessage<Thinking_Level_3Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_level_3", () => /** @type {LocalizedString} */ (`達成`), () => /** @type {LocalizedString} */ (`Met`), () => /** @type {LocalizedString} */ (`Logrado`), () => /** @type {LocalizedString} */ (`達成`)));
export { thinking_level_3 as "thinking_level_3" };

/** @typedef {{}} Thinking_S1_CriterionInputs */

/**
* | output |
* | --- |
* | "States a rule that applies beyond this case and names the value it rests on." |
**/
const thinking_s1_criterion = /** @type {__ParaglideOptionalMessage<Thinking_S1_CriterionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_s1_criterion", () => /** @type {LocalizedString} */ (`能提出一條不只適用本案、可用在同類情境的規則，並說出它依據的價值。`), () => /** @type {LocalizedString} */ (`States a rule that applies beyond this case and names the value it rests on.`), () => /** @type {LocalizedString} */ (`Formula una regla que vale más allá de este caso y nombra el valor en que se apoya.`), () => /** @type {LocalizedString} */ (`この事例だけでなく同種の状況にも当てはまる規則を提起し、その根拠となる価値を明示している。`)));
export { thinking_s1_criterion as "thinking_s1_criterion" };

/** @typedef {{}} Thinking_S1_NameInputs */

/**
* | output |
* | --- |
* | "General principle" |
**/
const thinking_s1_name = /** @type {__ParaglideOptionalMessage<Thinking_S1_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_s1_name", () => /** @type {LocalizedString} */ (`提出原則`), () => /** @type {LocalizedString} */ (`General principle`), () => /** @type {LocalizedString} */ (`Principio general`), () => /** @type {LocalizedString} */ (`原則の提起`)));
export { thinking_s1_name as "thinking_s1_name" };

/** @typedef {{}} Thinking_S2_CriterionInputs */

/**
* | output |
* | --- |
* | "Gives reasons for the judgement that point to the consequences, duties or rights involved." |
**/
const thinking_s2_criterion = /** @type {__ParaglideOptionalMessage<Thinking_S2_CriterionInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_s2_criterion", () => /** @type {LocalizedString} */ (`能為自己的判斷提出理由，而且理由指向判斷涉及的後果、義務或權利。`), () => /** @type {LocalizedString} */ (`Gives reasons for the judgement that point to the consequences, duties or rights involved.`), () => /** @type {LocalizedString} */ (`Da razones de su juicio que apuntan a las consecuencias, deberes o derechos en juego.`), () => /** @type {LocalizedString} */ (`判断の根拠となる理由を示し、それが関わる帰結・義務・権利へと向かっている。`)));
export { thinking_s2_criterion as "thinking_s2_criterion" };

/** @typedef {{}} Thinking_S2_NameInputs */

/**
* | output |
* | --- |
* | "Reasons" |
**/
const thinking_s2_name = /** @type {__ParaglideOptionalMessage<Thinking_S2_NameInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_s2_name", () => /** @type {LocalizedString} */ (`說明理由`), () => /** @type {LocalizedString} */ (`Reasons`), () => /** @type {LocalizedString} */ (`Razones`), () => /** @type {LocalizedString} */ (`理由の説明`)));
export { thinking_s2_name as "thinking_s2_name" };

/** @typedef {{}} Thinking_TitleInputs */

/**
* | output |
* | --- |
* | "Thinking in this dialogue" |
**/
const thinking_title = /** @type {__ParaglideOptionalMessage<Thinking_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("thinking_title", () => /** @type {LocalizedString} */ (`思辨表現`), () => /** @type {LocalizedString} */ (`Thinking in this dialogue`), () => /** @type {LocalizedString} */ (`Pensamiento en este diálogo`), () => /** @type {LocalizedString} */ (`この対話での思考`)));
export { thinking_title as "thinking_title" };

/** @typedef {{}} Topic_Translation_FailedInputs */

/**
* | output |
* | --- |
* | "Translation failed. Untranslated text appears in the original language." |
**/
const topic_translation_failed = /** @type {__ParaglideOptionalMessage<Topic_Translation_FailedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_translation_failed", () => /** @type {LocalizedString} */ (`翻譯失敗，缺少譯文的部分顯示原文。`), () => /** @type {LocalizedString} */ (`Translation failed. Untranslated text appears in the original language.`), () => /** @type {LocalizedString} */ (`Error de traducción. Las partes sin traducir se muestran en el idioma original.`), () => /** @type {LocalizedString} */ (`翻訳に失敗しました。未翻訳の部分は原文の言語で表示されます。`)));
export { topic_translation_failed as "topic_translation_failed" };

/** @typedef {{}} Topic_Translation_OriginalInputs */

/**
* | output |
* | --- |
* | "Original" |
**/
const topic_translation_original = /** @type {__ParaglideOptionalMessage<Topic_Translation_OriginalInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_translation_original", () => /** @type {LocalizedString} */ (`原文`), () => /** @type {LocalizedString} */ (`Original`), () => /** @type {LocalizedString} */ (`Original`), () => /** @type {LocalizedString} */ (`原文`)));
export { topic_translation_original as "topic_translation_original" };

/** @typedef {{}} Topic_Translation_PendingInputs */

/**
* | output |
* | --- |
* | "Translation in progress. Untranslated text appears in the original language." |
**/
const topic_translation_pending = /** @type {__ParaglideOptionalMessage<Topic_Translation_PendingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_translation_pending", () => /** @type {LocalizedString} */ (`翻譯中，未完成的部分暫時顯示原文。`), () => /** @type {LocalizedString} */ (`Translation in progress. Untranslated text appears in the original language.`), () => /** @type {LocalizedString} */ (`Traducción en curso. Las partes sin traducir se muestran en el idioma original.`), () => /** @type {LocalizedString} */ (`翻訳中です。未翻訳の部分は原文の言語で表示されます。`)));
export { topic_translation_pending as "topic_translation_pending" };

/** @typedef {{}} Topic_Translation_ReadyInputs */

/**
* | output |
* | --- |
* | "Translation ready" |
**/
const topic_translation_ready = /** @type {__ParaglideOptionalMessage<Topic_Translation_ReadyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_translation_ready", () => /** @type {LocalizedString} */ (`譯文已就緒`), () => /** @type {LocalizedString} */ (`Translation ready`), () => /** @type {LocalizedString} */ (`Traducción lista`), () => /** @type {LocalizedString} */ (`翻訳の準備ができました`)));
export { topic_translation_ready as "topic_translation_ready" };

/** @typedef {{}} Topic_Translation_UnqueuedInputs */

/**
* | output |
* | --- |
* | "Translation not queued. Showing the original text." |
**/
const topic_translation_unqueued = /** @type {__ParaglideOptionalMessage<Topic_Translation_UnqueuedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("topic_translation_unqueued", () => /** @type {LocalizedString} */ (`尚未排程翻譯，目前顯示原文。`), () => /** @type {LocalizedString} */ (`Translation not queued. Showing the original text.`), () => /** @type {LocalizedString} */ (`Traducción sin programar. Se muestra el texto original.`), () => /** @type {LocalizedString} */ (`翻訳がキューに入っていません。原文を表示しています。`)));
export { topic_translation_unqueued as "topic_translation_unqueued" };

/** @typedef {{}} Tour_Account_BodyInputs */

/**
* | output |
* | --- |
* | "Open settings or sign out here. You can replay this tour any time from Settings." |
**/
const tour_account_body = /** @type {__ParaglideOptionalMessage<Tour_Account_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_account_body", () => /** @type {LocalizedString} */ (`點這裡可以進入設定或登出。想再看一次這份教學，到「設定」就找得到。`), () => /** @type {LocalizedString} */ (`Open settings or sign out here. You can replay this tour any time from Settings.`), () => /** @type {LocalizedString} */ (`Abre los ajustes o cierra sesión aquí. Puedes repetir este recorrido desde Ajustes.`), () => /** @type {LocalizedString} */ (`ここから設定を開いたりサインアウトできます。このツアーは設定からいつでも再生できます。`)));
export { tour_account_body as "tour_account_body" };

/** @typedef {{}} Tour_Account_TitleInputs */

/**
* | output |
* | --- |
* | "Account" |
**/
const tour_account_title = /** @type {__ParaglideOptionalMessage<Tour_Account_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_account_title", () => /** @type {LocalizedString} */ (`帳號`), () => /** @type {LocalizedString} */ (`Account`), () => /** @type {LocalizedString} */ (`Cuenta`), () => /** @type {LocalizedString} */ (`アカウント`)));
export { tour_account_title as "tour_account_title" };

/** @typedef {{}} Tour_BackInputs */

/**
* | output |
* | --- |
* | "Back" |
**/
const tour_back = /** @type {__ParaglideOptionalMessage<Tour_BackInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_back", () => /** @type {LocalizedString} */ (`上一步`), () => /** @type {LocalizedString} */ (`Back`), () => /** @type {LocalizedString} */ (`Atrás`), () => /** @type {LocalizedString} */ (`戻る`)));
export { tour_back as "tour_back" };

/** @typedef {{}} Tour_Chat_BodyInputs */

/**
* | output |
* | --- |
* | "Talk any question through one-on-one with Socrates. He asks questions that help you think it over." |
**/
const tour_chat_body = /** @type {__ParaglideOptionalMessage<Tour_Chat_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_chat_body", () => /** @type {LocalizedString} */ (`和蘇格拉底一對一討論任何題目，他會用提問帶你把想法想清楚。`), () => /** @type {LocalizedString} */ (`Talk any question through one-on-one with Socrates. He asks questions that help you think it over.`), () => /** @type {LocalizedString} */ (`Conversa a solas con Sócrates sobre cualquier tema. Sus preguntas te ayudan a aclarar tus ideas.`), () => /** @type {LocalizedString} */ (`どんな問いでもソクラテスと一対一で話し合えます。考える手助けになる問いを彼が投げかけます。`)));
export { tour_chat_body as "tour_chat_body" };

/** @typedef {{}} Tour_Classrooms_BodyInputs */

/**
* | output |
* | --- |
* | "Click to open two entries: My courses are the classes you joined, Manage is for the classes you run." |
**/
const tour_classrooms_body = /** @type {__ParaglideOptionalMessage<Tour_Classrooms_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_classrooms_body", () => /** @type {LocalizedString} */ (`點一下會展開兩個入口：「我選的課」是你加入的課程，「教室管理」是你自己開的課。`), () => /** @type {LocalizedString} */ (`Click to open two entries: My courses are the classes you joined, Manage is for the classes you run.`), () => /** @type {LocalizedString} */ (`Haz clic para abrir dos entradas: Mis cursos son las clases a las que te uniste y Gestionar es para las que impartes.`), () => /** @type {LocalizedString} */ (`クリックすると2つの入口が開きます。「受講中の授業」は参加した授業、「管理」はあなたが開いた授業です。`)));
export { tour_classrooms_body as "tour_classrooms_body" };

/** @typedef {{}} Tour_DoneInputs */

/**
* | output |
* | --- |
* | "Done" |
**/
const tour_done = /** @type {__ParaglideOptionalMessage<Tour_DoneInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_done", () => /** @type {LocalizedString} */ (`完成`), () => /** @type {LocalizedString} */ (`Done`), () => /** @type {LocalizedString} */ (`Listo`), () => /** @type {LocalizedString} */ (`完了`)));
export { tour_done as "tour_done" };

/** @typedef {{}} Tour_Home_BodyInputs */

/**
* | output |
* | --- |
* | "Where you land after signing in. Jump back to your recent dialogues and classrooms from here." |
**/
const tour_home_body = /** @type {__ParaglideOptionalMessage<Tour_Home_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_home_body", () => /** @type {LocalizedString} */ (`登入後的起點，可以從這裡回到最近的對話和教室。`), () => /** @type {LocalizedString} */ (`Where you land after signing in. Jump back to your recent dialogues and classrooms from here.`), () => /** @type {LocalizedString} */ (`Aquí llegas al iniciar sesión. Desde aquí vuelves a tus diálogos y aulas recientes.`), () => /** @type {LocalizedString} */ (`サインイン後に着地する場所です。ここから最近の対話や教室に戻れます。`)));
export { tour_home_body as "tour_home_body" };

/** @typedef {{}} Tour_NextInputs */

/**
* | output |
* | --- |
* | "Next" |
**/
const tour_next = /** @type {__ParaglideOptionalMessage<Tour_NextInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_next", () => /** @type {LocalizedString} */ (`下一步`), () => /** @type {LocalizedString} */ (`Next`), () => /** @type {LocalizedString} */ (`Siguiente`), () => /** @type {LocalizedString} */ (`次へ`)));
export { tour_next as "tour_next" };

/** @typedef {{}} Tour_Notifications_BodyInputs */

/**
* | output |
* | --- |
* | "Announcements from teachers and news such as a discussion starting show up here." |
**/
const tour_notifications_body = /** @type {__ParaglideOptionalMessage<Tour_Notifications_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_notifications_body", () => /** @type {LocalizedString} */ (`老師的公告、討論開始等消息會出現在這裡。`), () => /** @type {LocalizedString} */ (`Announcements from teachers and news such as a discussion starting show up here.`), () => /** @type {LocalizedString} */ (`Aquí aparecen los anuncios del profesorado y avisos como el inicio de un debate.`), () => /** @type {LocalizedString} */ (`教師からのお知らせや、議論の開始などの情報がここに表示されます。`)));
export { tour_notifications_body as "tour_notifications_body" };

/** @typedef {{}} Tour_Notifications_TitleInputs */

/**
* | output |
* | --- |
* | "Notifications" |
**/
const tour_notifications_title = /** @type {__ParaglideOptionalMessage<Tour_Notifications_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_notifications_title", () => /** @type {LocalizedString} */ (`通知`), () => /** @type {LocalizedString} */ (`Notifications`), () => /** @type {LocalizedString} */ (`Notificaciones`), () => /** @type {LocalizedString} */ (`通知`)));
export { tour_notifications_title as "tour_notifications_title" };

/** @typedef {{}} Tour_SkipInputs */

/**
* | output |
* | --- |
* | "Skip" |
**/
const tour_skip = /** @type {__ParaglideOptionalMessage<Tour_SkipInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_skip", () => /** @type {LocalizedString} */ (`略過`), () => /** @type {LocalizedString} */ (`Skip`), () => /** @type {LocalizedString} */ (`Omitir`), () => /** @type {LocalizedString} */ (`スキップ`)));
export { tour_skip as "tour_skip" };

/** @typedef {{}} Tour_Theme_BodyInputs */

/**
* | output |
* | --- |
* | "Switch between the light and dark look." |
**/
const tour_theme_body = /** @type {__ParaglideOptionalMessage<Tour_Theme_BodyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_theme_body", () => /** @type {LocalizedString} */ (`切換淺色或深色畫面。`), () => /** @type {LocalizedString} */ (`Switch between the light and dark look.`), () => /** @type {LocalizedString} */ (`Cambia entre el aspecto claro y el oscuro.`), () => /** @type {LocalizedString} */ (`ライトとダークの見た目を切り替えます。`)));
export { tour_theme_body as "tour_theme_body" };

/** @typedef {{}} Tour_Theme_TitleInputs */

/**
* | output |
* | --- |
* | "Light and dark" |
**/
const tour_theme_title = /** @type {__ParaglideOptionalMessage<Tour_Theme_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("tour_theme_title", () => /** @type {LocalizedString} */ (`深淺色切換`), () => /** @type {LocalizedString} */ (`Light and dark`), () => /** @type {LocalizedString} */ (`Claro y oscuro`), () => /** @type {LocalizedString} */ (`ライトとダーク`)));
export { tour_theme_title as "tour_theme_title" };

/** @typedef {{}} Usage_Alert_HintInputs */

/**
* | output |
* | --- |
* | "When usage reaches 60%, 80% and 100% of the quota, you and the administrators get an email. Each level is sent once a month." |
**/
const usage_alert_hint = /** @type {__ParaglideOptionalMessage<Usage_Alert_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_alert_hint", () => /** @type {LocalizedString} */ (`用量達到額度的 60%、80%、100% 時，會寄 Email 給你和管理員；每個門檻每月只通知一次。`), () => /** @type {LocalizedString} */ (`When usage reaches 60%, 80% and 100% of the quota, you and the administrators get an email. Each level is sent once a month.`), () => /** @type {LocalizedString} */ (`Cuando el uso llega al 60 %, 80 % y 100 % de la cuota, tú y los administradores recibís un correo. Cada nivel se envía una vez al mes.`), () => /** @type {LocalizedString} */ (`使用量がクォータの 60%・80%・100% に達すると、あなたと管理者にメールが届きます。各レベルは月に1回だけ送られます。`)));
export { usage_alert_hint as "usage_alert_hint" };

/** @typedef {{ time: NonNullable<unknown>, tokens: NonNullable<unknown>, requests: NonNullable<unknown>, cost: NonNullable<unknown> }} Usage_Bar_AriaInputs */

/**
* | output |
* | --- |
* | "{time} UTC: {tokens} tokens, {requests} requests, {cost}" |
**/
const usage_bar_aria = /** @type {__ParaglideMessage<Usage_Bar_AriaInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_bar_aria", i => /** @type {LocalizedString} */ (`${i?.time} UTC：${i?.tokens} tokens、${i?.requests} 筆請求、${i?.cost}`), i => /** @type {LocalizedString} */ (`${i?.time} UTC: ${i?.tokens} tokens, ${i?.requests} requests, ${i?.cost}`), i => /** @type {LocalizedString} */ (`${i?.time} UTC: ${i?.tokens} tokens, ${i?.requests} solicitudes, ${i?.cost}`), i => /** @type {LocalizedString} */ (`${i?.time} UTC：${i?.tokens} トークン、${i?.requests} リクエスト、${i?.cost}`)));
export { usage_bar_aria as "usage_bar_aria" };

/** @typedef {{}} Usage_Bucket_DayInputs */

/**
* | output |
* | --- |
* | "Daily" |
**/
const usage_bucket_day = /** @type {__ParaglideOptionalMessage<Usage_Bucket_DayInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_bucket_day", () => /** @type {LocalizedString} */ (`每日`), () => /** @type {LocalizedString} */ (`Daily`), () => /** @type {LocalizedString} */ (`Diario`), () => /** @type {LocalizedString} */ (`日次`)));
export { usage_bucket_day as "usage_bucket_day" };

/** @typedef {{ time: NonNullable<unknown> }} Usage_Bucket_EmptyInputs */

/**
* | output |
* | --- |
* | "No usage at {time} UTC" |
**/
const usage_bucket_empty = /** @type {__ParaglideMessage<Usage_Bucket_EmptyInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_bucket_empty", i => /** @type {LocalizedString} */ (`${i?.time} UTC 無用量`), i => /** @type {LocalizedString} */ (`No usage at ${i?.time} UTC`), i => /** @type {LocalizedString} */ (`Sin uso a las ${i?.time} UTC`), i => /** @type {LocalizedString} */ (`${i?.time} UTC の使用量なし`)));
export { usage_bucket_empty as "usage_bucket_empty" };

/** @typedef {{}} Usage_Bucket_HourInputs */

/**
* | output |
* | --- |
* | "Hourly" |
**/
const usage_bucket_hour = /** @type {__ParaglideOptionalMessage<Usage_Bucket_HourInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_bucket_hour", () => /** @type {LocalizedString} */ (`小時`), () => /** @type {LocalizedString} */ (`Hourly`), () => /** @type {LocalizedString} */ (`Por hora`), () => /** @type {LocalizedString} */ (`1時間ごと`)));
export { usage_bucket_hour as "usage_bucket_hour" };

/** @typedef {{}} Usage_Bucket_LabelInputs */

/**
* | output |
* | --- |
* | "Bucket size" |
**/
const usage_bucket_label = /** @type {__ParaglideOptionalMessage<Usage_Bucket_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_bucket_label", () => /** @type {LocalizedString} */ (`時間粒度`), () => /** @type {LocalizedString} */ (`Bucket size`), () => /** @type {LocalizedString} */ (`Granularidad`), () => /** @type {LocalizedString} */ (`時間粒度`)));
export { usage_bucket_label as "usage_bucket_label" };

/** @typedef {{}} Usage_Bucket_WeekInputs */

/**
* | output |
* | --- |
* | "Weekly" |
**/
const usage_bucket_week = /** @type {__ParaglideOptionalMessage<Usage_Bucket_WeekInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_bucket_week", () => /** @type {LocalizedString} */ (`每週`), () => /** @type {LocalizedString} */ (`Weekly`), () => /** @type {LocalizedString} */ (`Semanal`), () => /** @type {LocalizedString} */ (`週次`)));
export { usage_bucket_week as "usage_bucket_week" };

/** @typedef {{}} Usage_Chart_HintInputs */

/**
* | output |
* | --- |
* | "Click a bar to inspect the requests inside that bucket; buckets are UTC-aligned." |
**/
const usage_chart_hint = /** @type {__ParaglideOptionalMessage<Usage_Chart_HintInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_chart_hint", () => /** @type {LocalizedString} */ (`點長條可檢視該時間格的單筆請求；時間一律以 UTC 分格。`), () => /** @type {LocalizedString} */ (`Click a bar to inspect the requests inside that bucket; buckets are UTC-aligned.`), () => /** @type {LocalizedString} */ (`Haz clic en una barra para ver las solicitudes de esa franja; las franjas están alineadas a UTC.`), () => /** @type {LocalizedString} */ (`バーをクリックすると、その時間枠内のリクエストを確認できます。時間枠は常に UTC 揃えです。`)));
export { usage_chart_hint as "usage_chart_hint" };

/** @typedef {{}} Usage_Chart_LabelInputs */

/**
* | output |
* | --- |
* | "Usage time series" |
**/
const usage_chart_label = /** @type {__ParaglideOptionalMessage<Usage_Chart_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_chart_label", () => /** @type {LocalizedString} */ (`用量時間序列`), () => /** @type {LocalizedString} */ (`Usage time series`), () => /** @type {LocalizedString} */ (`Serie temporal de uso`), () => /** @type {LocalizedString} */ (`使用量の時系列`)));
export { usage_chart_label as "usage_chart_label" };

/** @typedef {{}} Usage_DescInputs */

/**
* | output |
* | --- |
* | "Tokens your own keys spend in dialogues. The count restarts on the 1st of each month (UTC)." |
**/
const usage_desc = /** @type {__ParaglideOptionalMessage<Usage_DescInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_desc", () => /** @type {LocalizedString} */ (`計算你的自備金鑰在對話中用掉的 tokens，每月 1 日（UTC）重新計算。`), () => /** @type {LocalizedString} */ (`Tokens your own keys spend in dialogues. The count restarts on the 1st of each month (UTC).`), () => /** @type {LocalizedString} */ (`Tokens que gastan tus claves propias en los diálogos. La cuenta se reinicia el día 1 de cada mes (UTC).`), () => /** @type {LocalizedString} */ (`自前キーが対話で消費したトークン数。毎月1日（UTC）にリセットされます。`)));
export { usage_desc as "usage_desc" };

/** @typedef {{}} Usage_Detail_ClearInputs */

/**
* | output |
* | --- |
* | "Clear selection" |
**/
const usage_detail_clear = /** @type {__ParaglideOptionalMessage<Usage_Detail_ClearInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_detail_clear", () => /** @type {LocalizedString} */ (`清除選取`), () => /** @type {LocalizedString} */ (`Clear selection`), () => /** @type {LocalizedString} */ (`Quitar selección`), () => /** @type {LocalizedString} */ (`選択を解除`)));
export { usage_detail_clear as "usage_detail_clear" };

/** @typedef {{}} Usage_Detail_EmptyInputs */

/**
* | output |
* | --- |
* | "No requests in this bucket." |
**/
const usage_detail_empty = /** @type {__ParaglideOptionalMessage<Usage_Detail_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_detail_empty", () => /** @type {LocalizedString} */ (`此時間格沒有請求。`), () => /** @type {LocalizedString} */ (`No requests in this bucket.`), () => /** @type {LocalizedString} */ (`No hay solicitudes en esta franja.`), () => /** @type {LocalizedString} */ (`この時間枠にリクエストはありません。`)));
export { usage_detail_empty as "usage_detail_empty" };

/** @typedef {{}} Usage_Detail_TitleInputs */

/**
* | output |
* | --- |
* | "Request detail" |
**/
const usage_detail_title = /** @type {__ParaglideOptionalMessage<Usage_Detail_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_detail_title", () => /** @type {LocalizedString} */ (`單筆請求`), () => /** @type {LocalizedString} */ (`Request detail`), () => /** @type {LocalizedString} */ (`Detalle de solicitudes`), () => /** @type {LocalizedString} */ (`リクエスト詳細`)));
export { usage_detail_title as "usage_detail_title" };

/** @typedef {{ input: NonNullable<unknown>, output: NonNullable<unknown>, total: NonNullable<unknown> }} Usage_Detail_TokensInputs */

/**
* | output |
* | --- |
* | "{input} in · {output} out · {total} tokens" |
**/
const usage_detail_tokens = /** @type {__ParaglideMessage<Usage_Detail_TokensInputs>} */ (/* @__PURE__ */ __paraglideMessage("usage_detail_tokens", i => /** @type {LocalizedString} */ (`輸入 ${i?.input} · 輸出 ${i?.output} · 共 ${i?.total} tokens`), i => /** @type {LocalizedString} */ (`${i?.input} in · ${i?.output} out · ${i?.total} tokens`), i => /** @type {LocalizedString} */ (`${i?.input} de entrada · ${i?.output} de salida · ${i?.total} tokens`), i => /** @type {LocalizedString} */ (`入力 ${i?.input} · 出力 ${i?.output} · 合計 ${i?.total} トークン`)));
export { usage_detail_tokens as "usage_detail_tokens" };

/** @typedef {{}} Usage_Dimension_CredentialInputs */

/**
* | output |
* | --- |
* | "Owner" |
**/
const usage_dimension_credential = /** @type {__ParaglideOptionalMessage<Usage_Dimension_CredentialInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_dimension_credential", () => /** @type {LocalizedString} */ (`歸屬對象`), () => /** @type {LocalizedString} */ (`Owner`), () => /** @type {LocalizedString} */ (`Propietario`), () => /** @type {LocalizedString} */ (`所有者`)));
export { usage_dimension_credential as "usage_dimension_credential" };

/** @typedef {{}} Usage_Dimension_LabelInputs */

/**
* | output |
* | --- |
* | "Breakdown" |
**/
const usage_dimension_label = /** @type {__ParaglideOptionalMessage<Usage_Dimension_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_dimension_label", () => /** @type {LocalizedString} */ (`分組維度`), () => /** @type {LocalizedString} */ (`Breakdown`), () => /** @type {LocalizedString} */ (`Desglose`), () => /** @type {LocalizedString} */ (`グループ化軸`)));
export { usage_dimension_label as "usage_dimension_label" };

/** @typedef {{}} Usage_Dimension_ModelInputs */

/**
* | output |
* | --- |
* | "Model" |
**/
const usage_dimension_model = /** @type {__ParaglideOptionalMessage<Usage_Dimension_ModelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_dimension_model", () => /** @type {LocalizedString} */ (`模型`), () => /** @type {LocalizedString} */ (`Model`), () => /** @type {LocalizedString} */ (`Modelo`), () => /** @type {LocalizedString} */ (`モデル`)));
export { usage_dimension_model as "usage_dimension_model" };

/** @typedef {{}} Usage_Dimension_ProviderInputs */

/**
* | output |
* | --- |
* | "Provider" |
**/
const usage_dimension_provider = /** @type {__ParaglideOptionalMessage<Usage_Dimension_ProviderInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_dimension_provider", () => /** @type {LocalizedString} */ (`供應商`), () => /** @type {LocalizedString} */ (`Provider`), () => /** @type {LocalizedString} */ (`Proveedor`), () => /** @type {LocalizedString} */ (`プロバイダー`)));
export { usage_dimension_provider as "usage_dimension_provider" };

/** @typedef {{}} Usage_Email_OffInputs */

/**
* | output |
* | --- |
* | "Email delivery is not switched on yet, so alerts only show here and in the admin console for now." |
**/
const usage_email_off = /** @type {__ParaglideOptionalMessage<Usage_Email_OffInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_email_off", () => /** @type {LocalizedString} */ (`Email 寄送尚未啟用，警示目前只顯示在這裡和管理後台。`), () => /** @type {LocalizedString} */ (`Email delivery is not switched on yet, so alerts only show here and in the admin console for now.`), () => /** @type {LocalizedString} */ (`El envío de correo aún no está activado; por ahora los avisos solo se muestran aquí y en el panel de administración.`), () => /** @type {LocalizedString} */ (`メール送信はまだ有効になっていないため、アラートは当面ここと管理コンソールにのみ表示されます。`)));
export { usage_email_off as "usage_email_off" };

/** @typedef {{}} Usage_EmptyInputs */

/**
* | output |
* | --- |
* | "No usage in this range yet." |
**/
const usage_empty = /** @type {__ParaglideOptionalMessage<Usage_EmptyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("usage_empty", () => /** @type {LocalizedString} */ (`此區間尚無用量。`), () => /** @type {LocalizedString} */ (`No usage in this range yet.`), () => /** @type {LocalizedString} */ (`Aún no hay uso en este rango.`), () => /** @type {LocalizedString} */ (`この期間の使用量はまだありません。`)));
export { usage_empty as "usage_empty" };