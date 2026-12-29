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

/** @typedef {{}} Comic_3Inputs */

/**
* | output |
* | --- |
* | "They call him the gadfly — sent to sting a drowsy city awake." |
**/
const comic_3 = /** @type {__ParaglideOptionalMessage<Comic_3Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_3", () => /** @type {LocalizedString} */ (`人們叫他牛虻——專門叮醒一座昏睡的城。`), () => /** @type {LocalizedString} */ (`They call him the gadfly — sent to sting a drowsy city awake.`), () => /** @type {LocalizedString} */ (`Lo llaman el tábano: enviado para despertar a una ciudad adormecida.`), () => /** @type {LocalizedString} */ (`人々は彼を「アブ」と呼びました——眠れる都市を刺して目覚ませるために遣わされた存在です。`)));
export { comic_3 as "comic_3" };

/** @typedef {{}} Comic_4Inputs */

/**
* | output |
* | --- |
* | "After a long build, a group of engineers woke that voice again." |
**/
const comic_4 = /** @type {__ParaglideOptionalMessage<Comic_4Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_4", () => /** @type {LocalizedString} */ (`一群工程師在漫長的開發裡，重新喚醒了這個聲音。`), () => /** @type {LocalizedString} */ (`After a long build, a group of engineers woke that voice again.`), () => /** @type {LocalizedString} */ (`Tras un largo desarrollo, un grupo de ingenieros despertó de nuevo esa voz.`), () => /** @type {LocalizedString} */ (`長い開発の末、エンジニアたちがその声を再び呼び覚ました。`)));
export { comic_4 as "comic_4" };

/** @typedef {{}} Comic_5Inputs */

/**
* | output |
* | --- |
* | "Word spread. Everyone came to the colonnade carrying a question of their own." |
**/
const comic_5 = /** @type {__ParaglideOptionalMessage<Comic_5Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_5", () => /** @type {LocalizedString} */ (`消息傳開。每個人都帶著自己的問題，來到柱廊下。`), () => /** @type {LocalizedString} */ (`Word spread. Everyone came to the colonnade carrying a question of their own.`), () => /** @type {LocalizedString} */ (`Corrió la voz. Todos llegaron a la columnata con su propia pregunta.`), () => /** @type {LocalizedString} */ (`うわさは広まりました。誰もが自分の問いを抱えて柱廊にやって来たのです。`)));
export { comic_5 as "comic_5" };

/** @typedef {{}} Comic_6Inputs */

/**
* | output |
* | --- |
* | "He listened to every question." |
**/
const comic_6 = /** @type {__ParaglideOptionalMessage<Comic_6Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_6", () => /** @type {LocalizedString} */ (`他聽完了每一個問題。`), () => /** @type {LocalizedString} */ (`He listened to every question.`), () => /** @type {LocalizedString} */ (`Escuchó cada pregunta.`), () => /** @type {LocalizedString} */ (`彼はすべての問いに耳を傾けました。`)));
export { comic_6 as "comic_6" };

/** @typedef {{}} Comic_7Inputs */

/**
* | output |
* | --- |
* | "And pointed to no answer at all." |
**/
const comic_7 = /** @type {__ParaglideOptionalMessage<Comic_7Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_7", () => /** @type {LocalizedString} */ (`卻沒有伸手指向任何答案。`), () => /** @type {LocalizedString} */ (`And pointed to no answer at all.`), () => /** @type {LocalizedString} */ (`Y no señaló ninguna respuesta.`), () => /** @type {LocalizedString} */ (`しかし、どの答えも指し示しませんでした。`)));
export { comic_7 as "comic_7" };

/** @typedef {{}} Comic_8Inputs */

/**
* | output |
* | --- |
* | "With one question after another, he walks you up to your own answer." |
**/
const comic_8 = /** @type {__ParaglideOptionalMessage<Comic_8Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_8", () => /** @type {LocalizedString} */ (`他只用一個又一個提問，陪你走到自己的答案面前。`), () => /** @type {LocalizedString} */ (`With one question after another, he walks you up to your own answer.`), () => /** @type {LocalizedString} */ (`Con una pregunta tras otra, te acompaña hasta tu propia respuesta.`), () => /** @type {LocalizedString} */ (`問いを重ねるごとに、彼はあなたを自分自身の答えへと導いていきます。`)));
export { comic_8 as "comic_8" };

/** @typedef {{}} Comic_8_QuoteInputs */

/**
* | output |
* | --- |
* | "“When you say ‘justice’, what do you mean?”" |
**/
const comic_8_quote = /** @type {__ParaglideOptionalMessage<Comic_8_QuoteInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_8_quote", () => /** @type {LocalizedString} */ (`「你說的『正義』，是什麼意思？」`), () => /** @type {LocalizedString} */ (`“When you say ‘justice’, what do you mean?”`), () => /** @type {LocalizedString} */ (`«Cuando dices “justicia”, ¿a qué te refieres?»`), () => /** @type {LocalizedString} */ (`「あなたの言う『正義』とは、どういう意味ですか？」`)));
export { comic_8_quote as "comic_8_quote" };

/** @typedef {{}} Comic_BandInputs */

/**
* | output |
* | --- |
* | "Twenty-four centuries later" |
**/
const comic_band = /** @type {__ParaglideOptionalMessage<Comic_BandInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_band", () => /** @type {LocalizedString} */ (`兩千四百年後`), () => /** @type {LocalizedString} */ (`Twenty-four centuries later`), () => /** @type {LocalizedString} */ (`Veinticuatro siglos después`), () => /** @type {LocalizedString} */ (`24世紀後`)));
export { comic_band as "comic_band" };

/** @typedef {{}} Comic_DesertInputs */

/**
* | output |
* | --- |
* | "A group of engineers set out across the desert, toward the statue half-buried in the sand." |
**/
const comic_desert = /** @type {__ParaglideOptionalMessage<Comic_DesertInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_desert", () => /** @type {LocalizedString} */ (`一群工程師走進沙漠，朝著那尊半埋在沙裡的雕像前進。`), () => /** @type {LocalizedString} */ (`A group of engineers set out across the desert, toward the statue half-buried in the sand.`), () => /** @type {LocalizedString} */ (`Un grupo de ingenieros cruzó el desierto hacia la estatua medio enterrada en la arena.`), () => /** @type {LocalizedString} */ (`エンジニアたちが砂漠を越え、砂に半分埋もれた像を目指して進んでいきます。`)));
export { comic_desert as "comic_desert" };

/** @typedef {{}} Comic_Eyes_LabelInputs */

/**
* | output |
* | --- |
* | "Click to change the eye colour" |
**/
const comic_eyes_label = /** @type {__ParaglideOptionalMessage<Comic_Eyes_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_eyes_label", () => /** @type {LocalizedString} */ (`點一下換瞳孔顏色`), () => /** @type {LocalizedString} */ (`Click to change the eye colour`), () => /** @type {LocalizedString} */ (`Haz clic para cambiar el color de los ojos`), () => /** @type {LocalizedString} */ (`クリックで目の色を変える`)));
export { comic_eyes_label as "comic_eyes_label" };

/** @typedef {{}} Comic_HoldInputs */

/**
* | output |
* | --- |
* | "Hold to ask" |
**/
const comic_hold = /** @type {__ParaglideOptionalMessage<Comic_HoldInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_hold", () => /** @type {LocalizedString} */ (`按住
提問`), () => /** @type {LocalizedString} */ (`Hold
to ask`), () => /** @type {LocalizedString} */ (`Mantén
para preguntar`), () => /** @type {LocalizedString} */ (`押して
問う`)));
export { comic_hold as "comic_hold" };

/** @typedef {{}} Comic_Hold_LabelInputs */

/**
* | output |
* | --- |
* | "Hold to ask him" |
**/
const comic_hold_label = /** @type {__ParaglideOptionalMessage<Comic_Hold_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_hold_label", () => /** @type {LocalizedString} */ (`按住提問，聽聽他怎麼說`), () => /** @type {LocalizedString} */ (`Hold to ask him`), () => /** @type {LocalizedString} */ (`Mantén para preguntar y escucha su respuesta`), () => /** @type {LocalizedString} */ (`押して問う——彼の答えが聞けます`)));
export { comic_hold_label as "comic_hold_label" };

/** @typedef {{}} Comic_Next_LineInputs */

/**
* | output |
* | --- |
* | "Click for the next line" |
**/
const comic_next_line = /** @type {__ParaglideOptionalMessage<Comic_Next_LineInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_next_line", () => /** @type {LocalizedString} */ (`點一下看下一句`), () => /** @type {LocalizedString} */ (`Click for the next line`), () => /** @type {LocalizedString} */ (`Haz clic para ver la siguiente`), () => /** @type {LocalizedString} */ (`クリックで次のセリフ`)));
export { comic_next_line as "comic_next_line" };

/** @typedef {{}} Comic_Q1Inputs */

/**
* | output |
* | --- |
* | "What is justice?" |
**/
const comic_q1 = /** @type {__ParaglideOptionalMessage<Comic_Q1Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q1", () => /** @type {LocalizedString} */ (`什麼是正義？`), () => /** @type {LocalizedString} */ (`What is justice?`), () => /** @type {LocalizedString} */ (`¿Qué es la justicia?`), () => /** @type {LocalizedString} */ (`正義とは何か？`)));
export { comic_q1 as "comic_q1" };

/** @typedef {{}} Comic_Q1bInputs */

/**
* | output |
* | --- |
* | "Who decides what is fair?" |
**/
const comic_q1b = /** @type {__ParaglideOptionalMessage<Comic_Q1bInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q1b", () => /** @type {LocalizedString} */ (`誰來決定什麼才公平？`), () => /** @type {LocalizedString} */ (`Who decides what is fair?`), () => /** @type {LocalizedString} */ (`¿Quién decide qué es justo?`), () => /** @type {LocalizedString} */ (`何が公平かは誰が決めるのか？`)));
export { comic_q1b as "comic_q1b" };

/** @typedef {{}} Comic_Q1cInputs */

/**
* | output |
* | --- |
* | "Is the law always right?" |
**/
const comic_q1c = /** @type {__ParaglideOptionalMessage<Comic_Q1cInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q1c", () => /** @type {LocalizedString} */ (`法律一定是對的嗎？`), () => /** @type {LocalizedString} */ (`Is the law always right?`), () => /** @type {LocalizedString} */ (`¿La ley siempre tiene razón?`), () => /** @type {LocalizedString} */ (`法は常に正しいのか？`)));
export { comic_q1c as "comic_q1c" };

/** @typedef {{}} Comic_Q2Inputs */

/**
* | output |
* | --- |
* | "Whom should I trust?" |
**/
const comic_q2 = /** @type {__ParaglideOptionalMessage<Comic_Q2Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q2", () => /** @type {LocalizedString} */ (`我該相信誰？`), () => /** @type {LocalizedString} */ (`Whom should I trust?`), () => /** @type {LocalizedString} */ (`¿En quién debo confiar?`), () => /** @type {LocalizedString} */ (`誰を信じるべきか？`)));
export { comic_q2 as "comic_q2" };

/** @typedef {{}} Comic_Q2bInputs */

/**
* | output |
* | --- |
* | "Is the majority always right?" |
**/
const comic_q2b = /** @type {__ParaglideOptionalMessage<Comic_Q2bInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q2b", () => /** @type {LocalizedString} */ (`多數人說的就是真的嗎？`), () => /** @type {LocalizedString} */ (`Is the majority always right?`), () => /** @type {LocalizedString} */ (`¿La mayoría siempre acierta?`), () => /** @type {LocalizedString} */ (`多数派が言うことが真なのか？`)));
export { comic_q2b as "comic_q2b" };

/** @typedef {{}} Comic_Q2cInputs */

/**
* | output |
* | --- |
* | "How do I know that I know?" |
**/
const comic_q2c = /** @type {__ParaglideOptionalMessage<Comic_Q2cInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q2c", () => /** @type {LocalizedString} */ (`我怎麼知道我真的知道？`), () => /** @type {LocalizedString} */ (`How do I know that I know?`), () => /** @type {LocalizedString} */ (`¿Cómo sé que de verdad sé?`), () => /** @type {LocalizedString} */ (`自分が知っていると、どうやって知るのか？`)));
export { comic_q2c as "comic_q2c" };

/** @typedef {{}} Comic_Q3Inputs */

/**
* | output |
* | --- |
* | "Can an AI think?" |
**/
const comic_q3 = /** @type {__ParaglideOptionalMessage<Comic_Q3Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q3", () => /** @type {LocalizedString} */ (`AI 會思考嗎？`), () => /** @type {LocalizedString} */ (`Can an AI think?`), () => /** @type {LocalizedString} */ (`¿Puede pensar una IA?`), () => /** @type {LocalizedString} */ (`AI は思考できるのか？`)));
export { comic_q3 as "comic_q3" };

/** @typedef {{}} Comic_Q3bInputs */

/**
* | output |
* | --- |
* | "Can a machine know pain?" |
**/
const comic_q3b = /** @type {__ParaglideOptionalMessage<Comic_Q3bInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q3b", () => /** @type {LocalizedString} */ (`機器懂什麼是痛嗎？`), () => /** @type {LocalizedString} */ (`Can a machine know pain?`), () => /** @type {LocalizedString} */ (`¿Una máquina conoce el dolor?`), () => /** @type {LocalizedString} */ (`機械は痛みを理解できるのか？`)));
export { comic_q3b as "comic_q3b" };

/** @typedef {{}} Comic_Q3cInputs */

/**
* | output |
* | --- |
* | "Whose answer is it, then?" |
**/
const comic_q3c = /** @type {__ParaglideOptionalMessage<Comic_Q3cInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_q3c", () => /** @type {LocalizedString} */ (`答案算是誰想出來的？`), () => /** @type {LocalizedString} */ (`Whose answer is it, then?`), () => /** @type {LocalizedString} */ (`¿De quién es la respuesta?`), () => /** @type {LocalizedString} */ (`その答えは誰のものなのか？`)));
export { comic_q3c as "comic_q3c" };

/** @typedef {{}} Comic_RevivedInputs */

/**
* | output |
* | --- |
* | "He is awake." |
**/
const comic_revived = /** @type {__ParaglideOptionalMessage<Comic_RevivedInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_revived", () => /** @type {LocalizedString} */ (`他醒了。`), () => /** @type {LocalizedString} */ (`He is awake.`), () => /** @type {LocalizedString} */ (`Ha despertado.`), () => /** @type {LocalizedString} */ (`彼は目を覚ましました。`)));
export { comic_revived as "comic_revived" };

/** @typedef {{}} Comic_ScrollInputs */

/**
* | output |
* | --- |
* | "Scroll" |
**/
const comic_scroll = /** @type {__ParaglideOptionalMessage<Comic_ScrollInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_scroll", () => /** @type {LocalizedString} */ (`向下捲動`), () => /** @type {LocalizedString} */ (`Scroll`), () => /** @type {LocalizedString} */ (`Desplázate`), () => /** @type {LocalizedString} */ (`スクロール`)));
export { comic_scroll as "comic_scroll" };

/** @typedef {{}} Comic_SkipInputs */

/**
* | output |
* | --- |
* | "Skip to the end" |
**/
const comic_skip = /** @type {__ParaglideOptionalMessage<Comic_SkipInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_skip", () => /** @type {LocalizedString} */ (`跳到結尾`), () => /** @type {LocalizedString} */ (`Skip to the end`), () => /** @type {LocalizedString} */ (`Saltar al final`), () => /** @type {LocalizedString} */ (`最後までスキップ`)));
export { comic_skip as "comic_skip" };

/** @typedef {{}} Comic_SpinInputs */

/**
* | output |
* | --- |
* | "Hold to spin" |
**/
const comic_spin = /** @type {__ParaglideOptionalMessage<Comic_SpinInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_spin", () => /** @type {LocalizedString} */ (`按住
轉動`), () => /** @type {LocalizedString} */ (`Hold
to spin`), () => /** @type {LocalizedString} */ (`Mantén
para girar`), () => /** @type {LocalizedString} */ (`押して
回す`)));
export { comic_spin as "comic_spin" };

/** @typedef {{}} Comic_Spin_LabelInputs */

/**
* | output |
* | --- |
* | "Hold to spin the whirlwind and the head" |
**/
const comic_spin_label = /** @type {__ParaglideOptionalMessage<Comic_Spin_LabelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("comic_spin_label", () => /** @type {LocalizedString} */ (`按住轉動，讓龍捲風和他一起轉動`), () => /** @type {LocalizedString} */ (`Hold to spin the whirlwind and the head`), () => /** @type {LocalizedString} */ (`Mantén para girar el torbellino y la cabeza`), () => /** @type {LocalizedString} */ (`押して回す——竜巻も一緒に回ります`)));
export { comic_spin_label as "comic_spin_label" };

/** @typedef {{}} Common_BackInputs */

/**
* | output |
* | --- |
* | "Back" |
**/
const common_back = /** @type {__ParaglideOptionalMessage<Common_BackInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_back", () => /** @type {LocalizedString} */ (`返回`), () => /** @type {LocalizedString} */ (`Back`), () => /** @type {LocalizedString} */ (`Volver`), () => /** @type {LocalizedString} */ (`戻る`)));
export { common_back as "common_back" };

/** @typedef {{}} Common_BusyInputs */

/**
* | output |
* | --- |
* | "Working…" |
**/
const common_busy = /** @type {__ParaglideOptionalMessage<Common_BusyInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_busy", () => /** @type {LocalizedString} */ (`處理中…`), () => /** @type {LocalizedString} */ (`Working…`), () => /** @type {LocalizedString} */ (`Procesando…`), () => /** @type {LocalizedString} */ (`処理中…`)));
export { common_busy as "common_busy" };

/** @typedef {{}} Common_CancelInputs */

/**
* | output |
* | --- |
* | "Cancel" |
**/
const common_cancel = /** @type {__ParaglideOptionalMessage<Common_CancelInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_cancel", () => /** @type {LocalizedString} */ (`取消`), () => /** @type {LocalizedString} */ (`Cancel`), () => /** @type {LocalizedString} */ (`Cancelar`), () => /** @type {LocalizedString} */ (`キャンセル`)));
export { common_cancel as "common_cancel" };

/** @typedef {{}} Common_ErrorInputs */

/**
* | output |
* | --- |
* | "Something went wrong" |
**/
const common_error = /** @type {__ParaglideOptionalMessage<Common_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_error", () => /** @type {LocalizedString} */ (`出了點問題`), () => /** @type {LocalizedString} */ (`Something went wrong`), () => /** @type {LocalizedString} */ (`Algo salió mal`), () => /** @type {LocalizedString} */ (`問題が発生しました`)));
export { common_error as "common_error" };

/** @typedef {{}} Common_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading…" |
**/
const common_loading = /** @type {__ParaglideOptionalMessage<Common_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_loading", () => /** @type {LocalizedString} */ (`載入中…`), () => /** @type {LocalizedString} */ (`Loading…`), () => /** @type {LocalizedString} */ (`Cargando…`), () => /** @type {LocalizedString} */ (`読み込み中…`)));
export { common_loading as "common_loading" };

/** @typedef {{}} Common_Not_FoundInputs */

/**
* | output |
* | --- |
* | "Page not found" |
**/
const common_not_found = /** @type {__ParaglideOptionalMessage<Common_Not_FoundInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_not_found", () => /** @type {LocalizedString} */ (`找不到這個頁面`), () => /** @type {LocalizedString} */ (`Page not found`), () => /** @type {LocalizedString} */ (`No se encontró la página`), () => /** @type {LocalizedString} */ (`ページが見つかりません`)));
export { common_not_found as "common_not_found" };

/** @typedef {{}} Common_SaveInputs */

/**
* | output |
* | --- |
* | "Save" |
**/
const common_save = /** @type {__ParaglideOptionalMessage<Common_SaveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_save", () => /** @type {LocalizedString} */ (`儲存`), () => /** @type {LocalizedString} */ (`Save`), () => /** @type {LocalizedString} */ (`Guardar`), () => /** @type {LocalizedString} */ (`保存`)));
export { common_save as "common_save" };

/** @typedef {{}} Common_SendInputs */

/**
* | output |
* | --- |
* | "Send" |
**/
const common_send = /** @type {__ParaglideOptionalMessage<Common_SendInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("common_send", () => /** @type {LocalizedString} */ (`送出`), () => /** @type {LocalizedString} */ (`Send`), () => /** @type {LocalizedString} */ (`Enviar`), () => /** @type {LocalizedString} */ (`送信`)));
export { common_send as "common_send" };

/** @typedef {{}} Companion_ErrorInputs */

/**
* | output |
* | --- |
* | "Model failed to load" |
**/
const companion_error = /** @type {__ParaglideOptionalMessage<Companion_ErrorInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_error", () => /** @type {LocalizedString} */ (`模型載入失敗`), () => /** @type {LocalizedString} */ (`Model failed to load`), () => /** @type {LocalizedString} */ (`Error al cargar el modelo`), () => /** @type {LocalizedString} */ (`モデルの読み込みに失敗しました`)));
export { companion_error as "companion_error" };

/** @typedef {{}} Companion_HideInputs */

/**
* | output |
* | --- |
* | "Minimise Socrates" |
**/
const companion_hide = /** @type {__ParaglideOptionalMessage<Companion_HideInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_hide", () => /** @type {LocalizedString} */ (`收合蘇格拉底`), () => /** @type {LocalizedString} */ (`Minimise Socrates`), () => /** @type {LocalizedString} */ (`Minimizar a Sócrates`), () => /** @type {LocalizedString} */ (`ソクラテスを最小化`)));
export { companion_hide as "companion_hide" };

/** @typedef {{}} Companion_LoadingInputs */

/**
* | output |
* | --- |
* | "Loading…" |
**/
const companion_loading = /** @type {__ParaglideOptionalMessage<Companion_LoadingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_loading", () => /** @type {LocalizedString} */ (`載入中…`), () => /** @type {LocalizedString} */ (`Loading…`), () => /** @type {LocalizedString} */ (`Cargando…`), () => /** @type {LocalizedString} */ (`読み込み中…`)));
export { companion_loading as "companion_loading" };

/** @typedef {{}} Companion_MoveInputs */

/**
* | output |
* | --- |
* | "Socrates: drag up or down to move (the up and down arrow keys also work)" |
**/
const companion_move = /** @type {__ParaglideOptionalMessage<Companion_MoveInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_move", () => /** @type {LocalizedString} */ (`蘇格拉底：上下拖曳調整位置（也可以用上下方向鍵）`), () => /** @type {LocalizedString} */ (`Socrates: drag up or down to move (the up and down arrow keys also work)`), () => /** @type {LocalizedString} */ (`Sócrates: arrastra hacia arriba o abajo para mover (también con las flechas)`), () => /** @type {LocalizedString} */ (`ソクラテス：上下にドラッグして移動（上下矢印キーでも操作できます）`)));
export { companion_move as "companion_move" };

/** @typedef {{}} Companion_PreparingInputs */

/**
* | output |
* | --- |
* | "Preparing voice…" |
**/
const companion_preparing = /** @type {__ParaglideOptionalMessage<Companion_PreparingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_preparing", () => /** @type {LocalizedString} */ (`準備語音…`), () => /** @type {LocalizedString} */ (`Preparing voice…`), () => /** @type {LocalizedString} */ (`Preparando la voz…`), () => /** @type {LocalizedString} */ (`音声を準備中…`)));
export { companion_preparing as "companion_preparing" };

/** @typedef {{}} Companion_RotateInputs */

/**
* | output |
* | --- |
* | "Drag sideways to turn" |
**/
const companion_rotate = /** @type {__ParaglideOptionalMessage<Companion_RotateInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_rotate", () => /** @type {LocalizedString} */ (`左右拖曳可以轉動`), () => /** @type {LocalizedString} */ (`Drag sideways to turn`), () => /** @type {LocalizedString} */ (`Arrastra hacia los lados para girar`), () => /** @type {LocalizedString} */ (`左右にドラッグして回転`)));
export { companion_rotate as "companion_rotate" };

/** @typedef {{}} Companion_ShowInputs */

/**
* | output |
* | --- |
* | "Show Socrates" |
**/
const companion_show = /** @type {__ParaglideOptionalMessage<Companion_ShowInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_show", () => /** @type {LocalizedString} */ (`顯示蘇格拉底`), () => /** @type {LocalizedString} */ (`Show Socrates`), () => /** @type {LocalizedString} */ (`Mostrar a Sócrates`), () => /** @type {LocalizedString} */ (`ソクラテスを表示`)));
export { companion_show as "companion_show" };

/** @typedef {{}} Companion_SpeakingInputs */

/**
* | output |
* | --- |
* | "Reading aloud" |
**/
const companion_speaking = /** @type {__ParaglideOptionalMessage<Companion_SpeakingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_speaking", () => /** @type {LocalizedString} */ (`正在朗讀`), () => /** @type {LocalizedString} */ (`Reading aloud`), () => /** @type {LocalizedString} */ (`Leyendo en voz alta`), () => /** @type {LocalizedString} */ (`読み上げ中`)));
export { companion_speaking as "companion_speaking" };

/** @typedef {{}} Companion_Stop_SpeakingInputs */

/**
* | output |
* | --- |
* | "Stop reading" |
**/
const companion_stop_speaking = /** @type {__ParaglideOptionalMessage<Companion_Stop_SpeakingInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("companion_stop_speaking", () => /** @type {LocalizedString} */ (`停止朗讀`), () => /** @type {LocalizedString} */ (`Stop reading`), () => /** @type {LocalizedString} */ (`Detener lectura`), () => /** @type {LocalizedString} */ (`読み上げを停止`)));
export { companion_stop_speaking as "companion_stop_speaking" };

/** @typedef {{ email: NonNullable<unknown> }} Datadeletion_Contact_BodyInputs */

/**
* | output |
* | --- |
* | "If you cannot sign in or have questions about deletion, ask the teacher who invited you to relay your request, or email {email} directly; we will verify your..." |
**/
const datadeletion_contact_body = /** @type {__ParaglideMessage<Datadeletion_Contact_BodyInputs>} */ (/* @__PURE__ */ __paraglideMessage("datadeletion_contact_body", i => /** @type {LocalizedString} */ (`若無法登入或對刪除流程有疑問，請聯絡邀請你加入的教師協助轉達，或直接來信 ${i?.email}；我們會於核對身分後在合理期間內處理。`), i => /** @type {LocalizedString} */ (`If you cannot sign in or have questions about deletion, ask the teacher who invited you to relay your request, or email ${i?.email} directly; we will verify your identity and handle it within a reasonable period.`), i => /** @type {LocalizedString} */ (`Si no puedes iniciar sesión o tienes dudas sobre la eliminación, pide al docente que te invitó que transmita tu solicitud o escribe directamente a ${i?.email}; verificaremos tu identidad y lo gestionaremos en un plazo razonable.`), i => /** @type {LocalizedString} */ (`ログインできない場合や削除手順について質問がある場合は、招待した教師に取り次ぎを依頼するか、直接 ${i?.email} までご連絡ください。本人確認のうえ、合理的な期間内に処理します。`)));
export { datadeletion_contact_body as "datadeletion_contact_body" };

/** @typedef {{}} Datadeletion_Contact_TitleInputs */

/**
* | output |
* | --- |
* | "If you cannot sign in" |
**/
const datadeletion_contact_title = /** @type {__ParaglideOptionalMessage<Datadeletion_Contact_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_contact_title", () => /** @type {LocalizedString} */ (`無法登入時`), () => /** @type {LocalizedString} */ (`If you cannot sign in`), () => /** @type {LocalizedString} */ (`Si no puedes iniciar sesión`), () => /** @type {LocalizedString} */ (`ログインできない場合`)));
export { datadeletion_contact_title as "datadeletion_contact_title" };

/** @typedef {{}} Datadeletion_How_StepsInputs */

/**
* | output |
* | --- |
* | "Sign in and open the Account section in Settings. Use the Delete account card at the bottom: confirm your identity again (password or any linked SSO), then c..." |
**/
const datadeletion_how_steps = /** @type {__ParaglideOptionalMessage<Datadeletion_How_StepsInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_how_steps", () => /** @type {LocalizedString} */ (`登入後開啟「設定」頁的「帳號」區塊，使用最下方的「刪除帳號」卡片：先完成身分再驗證（密碼或任一已綁 SSO），於確認對話框按下「永久刪除」即立即生效，並登出所有裝置。`), () => /** @type {LocalizedString} */ (`Sign in and open the Account section in Settings. Use the Delete account card at the bottom: confirm your identity again (password or any linked SSO), then confirm the dialog — the deletion takes effect immediately and signs out every device.`), () => /** @type {LocalizedString} */ (`Inicia sesión y abre la sección Cuenta en Ajustes. Usa la tarjeta Eliminar cuenta al final: verifica tu identidad de nuevo (contraseña o cualquier SSO vinculado) y confirma el diálogo; la eliminación surte efecto de inmediato y cierra la sesión en todos los dispositivos.`), () => /** @type {LocalizedString} */ (`ログイン後、「設定」ページの「アカウント」セクションを開き、一番下の「アカウント削除」カードを使用します。本人再認証（パスワードまたは連携済みの SSO のいずれか）を完了し、確認ダイアログで「完全に削除」を押すと即座に有効になり、すべての端末からログアウトされます。`)));
export { datadeletion_how_steps as "datadeletion_how_steps" };

/** @typedef {{}} Datadeletion_How_TitleInputs */

/**
* | output |
* | --- |
* | "How to delete" |
**/
const datadeletion_how_title = /** @type {__ParaglideOptionalMessage<Datadeletion_How_TitleInputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("datadeletion_how_title", () => /** @type {LocalizedString} */ (`如何刪除`), () => /** @type {LocalizedString} */ (`How to delete`), () => /** @type {LocalizedString} */ (`Cómo eliminar`), () => /** @type {LocalizedString} */ (`削除方法`)));
export { datadeletion_how_title as "datadeletion_how_title" };