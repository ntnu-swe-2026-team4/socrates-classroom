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

/** @typedef {{}} Message$$4e0b$$4e00$$5e55$Inputs */

/**
* | output |
* | --- |
* | "Next scene" |
**/
const $$4e0b$$4e00$$5e55$ = /** @type {__ParaglideOptionalMessage<Message$$4e0b$$4e00$$5e55$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$4e0b$$4e00$$5e55$", () => /** @type {LocalizedString} */ (`下一幕`), () => /** @type {LocalizedString} */ (`Next scene`), () => /** @type {LocalizedString} */ (`Siguiente escena`), () => /** @type {LocalizedString} */ (`次のシーン`)));
export { $$4e0b$$4e00$$5e55$ as "下一幕" };

/** @typedef {{}} Message$$4ed6$$5f9e$$4e0d$$76f4$$63a5$$7d66$$7b54$$6848$$3002$Inputs */

/**
* | output |
* | --- |
* | "He never gives the answer outright." |
**/
const $$4ed6$$5f9e$$4e0d$$76f4$$63a5$$7d66$$7b54$$6848$$3002$ = /** @type {__ParaglideOptionalMessage<Message$$4ed6$$5f9e$$4e0d$$76f4$$63a5$$7d66$$7b54$$6848$$3002$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$4ed6$$5f9e$$4e0d$$76f4$$63a5$$7d66$$7b54$$6848$$3002$", () => /** @type {LocalizedString} */ (`他從不直接給答案。`), () => /** @type {LocalizedString} */ (`He never gives the answer outright.`), () => /** @type {LocalizedString} */ (`Él nunca da la respuesta directa.`), () => /** @type {LocalizedString} */ (`彼は決して答えを直接与えません。`)));
export { $$4ed6$$5f9e$$4e0d$$76f4$$63a5$$7d66$$7b54$$6848$$3002$ as "他從不直接給答案。" };

/** @typedef {{}} ______________________________Inputs */

/**
* | output |
* | --- |
* | "But he never answers directly; question after question, he leads you toward your own answer." |
**/
const ______________________________ = /** @type {__ParaglideOptionalMessage<______________________________Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("______________________________", () => /** @type {LocalizedString} */ (`但他從不直接回答，只用一個又一個提問，領著你走向自己的答案。`), () => /** @type {LocalizedString} */ (`But he never answers directly; question after question, he leads you toward your own answer.`), () => /** @type {LocalizedString} */ (`Pero nunca responde directamente: pregunta tras pregunta te conduce hacia tu propia respuesta.`), () => /** @type {LocalizedString} */ (`しかし彼は直接答えることなく、問いを重ねて、あなたを自分自身の答えへと導いていきます。`)));
export { ______________________________ as "但他從不直接回答，只用一個又一個提問，領著你走向自己的答案。" };

/** @typedef {{}} Message$$559a$$9192$$4e00$$6bb5$$5c0d$$8a71$Inputs */

/**
* | output |
* | --- |
* | "Awakening a dialogue" |
**/
const $$559a$$9192$$4e00$$6bb5$$5c0d$$8a71$ = /** @type {__ParaglideOptionalMessage<Message$$559a$$9192$$4e00$$6bb5$$5c0d$$8a71$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$559a$$9192$$4e00$$6bb5$$5c0d$$8a71$", () => /** @type {LocalizedString} */ (`喚醒一段對話`), () => /** @type {LocalizedString} */ (`Awakening a dialogue`), () => /** @type {LocalizedString} */ (`Despertar un diálogo`), () => /** @type {LocalizedString} */ (`対話を目覚めさせる`)));
export { $$559a$$9192$$4e00$$6bb5$$5c0d$$8a71$ as "喚醒一段對話" };

/** @typedef {{}} Message$$5df2$$66ab$$505c$Inputs */

/**
* | output |
* | --- |
* | "Paused" |
**/
const $$5df2$$66ab$$505c$ = /** @type {__ParaglideOptionalMessage<Message$$5df2$$66ab$$505c$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$5df2$$66ab$$505c$", () => /** @type {LocalizedString} */ (`已暫停`), () => /** @type {LocalizedString} */ (`Paused`), () => /** @type {LocalizedString} */ (`En pausa`), () => /** @type {LocalizedString} */ (`一時停止中`)));
export { $$5df2$$66ab$$505c$ as "已暫停" };

/** @typedef {{}} _______Inputs */

/**
* | output |
* | --- |
* | "Find your own answer" |
**/
const _______ = /** @type {__ParaglideOptionalMessage<_______Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("_______", () => /** @type {LocalizedString} */ (`找到自己的答案`), () => /** @type {LocalizedString} */ (`Find your own answer`), () => /** @type {LocalizedString} */ (`Encuentra tu propia respuesta`), () => /** @type {LocalizedString} */ (`自分の答えを見つける`)));
export { _______ as "找到自己的答案" };

/** @typedef {{}} Message$$63d2$$756b$$66ab$$6642$$7121$$6cd5$$986f$$793a$Inputs */

/**
* | output |
* | --- |
* | "Illustration unavailable right now" |
**/
const $$63d2$$756b$$66ab$$6642$$7121$$6cd5$$986f$$793a$ = /** @type {__ParaglideOptionalMessage<Message$$63d2$$756b$$66ab$$6642$$7121$$6cd5$$986f$$793a$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$63d2$$756b$$66ab$$6642$$7121$$6cd5$$986f$$793a$", () => /** @type {LocalizedString} */ (`插畫暫時無法顯示`), () => /** @type {LocalizedString} */ (`Illustration unavailable right now`), () => /** @type {LocalizedString} */ (`La ilustración no está disponible por ahora`), () => /** @type {LocalizedString} */ (`イラストを現在表示できません`)));
export { $$63d2$$756b$$66ab$$6642$$7121$$6cd5$$986f$$793a$ as "插畫暫時無法顯示" };

/** @typedef {{}} Message$$63d2$$756b$$8f09$$5165$$4e2d$$2026$Inputs */

/**
* | output |
* | --- |
* | "Loading illustration…" |
**/
const $$63d2$$756b$$8f09$$5165$$4e2d$$2026$ = /** @type {__ParaglideOptionalMessage<Message$$63d2$$756b$$8f09$$5165$$4e2d$$2026$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$63d2$$756b$$8f09$$5165$$4e2d$$2026$", () => /** @type {LocalizedString} */ (`插畫載入中…`), () => /** @type {LocalizedString} */ (`Loading illustration…`), () => /** @type {LocalizedString} */ (`Cargando ilustración…`), () => /** @type {LocalizedString} */ (`イラストを読み込み中…`)));
export { $$63d2$$756b$$8f09$$5165$$4e2d$$2026$ as "插畫載入中…" };

/** @typedef {{}} Message$$6545$$4e8b$$64ad$$653e$$63a7$$5236$Inputs */

/**
* | output |
* | --- |
* | "Story playback controls" |
**/
const $$6545$$4e8b$$64ad$$653e$$63a7$$5236$ = /** @type {__ParaglideOptionalMessage<Message$$6545$$4e8b$$64ad$$653e$$63a7$$5236$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$6545$$4e8b$$64ad$$653e$$63a7$$5236$", () => /** @type {LocalizedString} */ (`故事播放控制`), () => /** @type {LocalizedString} */ (`Story playback controls`), () => /** @type {LocalizedString} */ (`Controles de reproducción de la historia`), () => /** @type {LocalizedString} */ (`ストーリー再生コントロール`)));
export { $$6545$$4e8b$$64ad$$653e$$63a7$$5236$ as "故事播放控制" };

/** @typedef {{}} Message$$66ab$$505c$Inputs */

/**
* | output |
* | --- |
* | "Pause" |
**/
const $$66ab$$505c$ = /** @type {__ParaglideOptionalMessage<Message$$66ab$$505c$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$66ab$$505c$", () => /** @type {LocalizedString} */ (`暫停`), () => /** @type {LocalizedString} */ (`Pause`), () => /** @type {LocalizedString} */ (`Pausar`), () => /** @type {LocalizedString} */ (`一時停止`)));
export { $$66ab$$505c$ as "暫停" };

/** @typedef {{}} Message$$66ab$$505c$$6545$$4e8b$Inputs */

/**
* | output |
* | --- |
* | "Pause the story" |
**/
const $$66ab$$505c$$6545$$4e8b$ = /** @type {__ParaglideOptionalMessage<Message$$66ab$$505c$$6545$$4e8b$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$66ab$$505c$$6545$$4e8b$", () => /** @type {LocalizedString} */ (`暫停故事`), () => /** @type {LocalizedString} */ (`Pause the story`), () => /** @type {LocalizedString} */ (`Pausar la historia`), () => /** @type {LocalizedString} */ (`ストーリーを一時停止`)));
export { $$66ab$$505c$$6545$$4e8b$ as "暫停故事" };

/** @typedef {{}} Message$$6bcf$$500b$$4eba$$90fd$$5e36$$8457$$554f$$984c$Inputs */

/**
* | output |
* | --- |
* | "Everyone carries a question" |
**/
const $$6bcf$$500b$$4eba$$90fd$$5e36$$8457$$554f$$984c$ = /** @type {__ParaglideOptionalMessage<Message$$6bcf$$500b$$4eba$$90fd$$5e36$$8457$$554f$$984c$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$6bcf$$500b$$4eba$$90fd$$5e36$$8457$$554f$$984c$", () => /** @type {LocalizedString} */ (`每個人都帶著問題`), () => /** @type {LocalizedString} */ (`Everyone carries a question`), () => /** @type {LocalizedString} */ (`Todos llevan una pregunta`), () => /** @type {LocalizedString} */ (`誰もが問いを抱えて`)));
export { $$6bcf$$500b$$4eba$$90fd$$5e36$$8457$$554f$$984c$ as "每個人都帶著問題" };

/** @typedef {{}} ___________________________________Inputs */

/**
* | output |
* | --- |
* | "Word spread, and people came flocking — everyone longed to converse with this “Greek sage”." |
**/
const ___________________________________ = /** @type {__ParaglideOptionalMessage<___________________________________Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("___________________________________", () => /** @type {LocalizedString} */ (`消息傳開之後，人們趨之若鶩——每個人都渴望，能和這位「希臘三哲」對話。`), () => /** @type {LocalizedString} */ (`Word spread, and people came flocking — everyone longed to converse with this “Greek sage”.`), () => /** @type {LocalizedString} */ (`Se corrió la voz y la gente acudió en masa: todos ansiaban dialogar con este «sabio griego».`), () => /** @type {LocalizedString} */ (`うわさが広まり、人々は殺到しました——誰もがこの「ギリシャの賢者」と対話できることを切望したのです。`)));
export { ___________________________________ as "消息傳開之後，人們趨之若鶩——每個人都渴望，能和這位「希臘三哲」對話。" };

/** @typedef {{ n: NonNullable<unknown> }} ___N______4___Inputs */

/**
* | output |
* | --- |
* | "Scene {n} of 4." |
**/
const ___n______4___ = /** @type {__ParaglideMessage<___N______4___Inputs>} */ (/* @__PURE__ */ __paraglideMessage("___n______4___", i => /** @type {LocalizedString} */ (`第 ${i?.n} 幕，共 4 幕。`), i => /** @type {LocalizedString} */ (`Scene ${i?.n} of 4.`), i => /** @type {LocalizedString} */ (`Escena ${i?.n} de 4.`), i => /** @type {LocalizedString} */ (`第 ${i?.n} 幕、全4幕。`)));
export { ___n______4___ as "第 {n} 幕，共 4 幕。" };

/** @typedef {{}} Message$$7e7c$$7e8c$$64ad$$653e$Inputs */

/**
* | output |
* | --- |
* | "Resume" |
**/
const $$7e7c$$7e8c$$64ad$$653e$ = /** @type {__ParaglideOptionalMessage<Message$$7e7c$$7e8c$$64ad$$653e$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$7e7c$$7e8c$$64ad$$653e$", () => /** @type {LocalizedString} */ (`繼續播放`), () => /** @type {LocalizedString} */ (`Resume`), () => /** @type {LocalizedString} */ (`Reanudar`), () => /** @type {LocalizedString} */ (`再開`)));
export { $$7e7c$$7e8c$$64ad$$653e$ as "繼續播放" };

/** @typedef {{}} Message$$7e7c$$7e8c$$64ad$$653e$$6545$$4e8b$Inputs */

/**
* | output |
* | --- |
* | "Resume the story" |
**/
const $$7e7c$$7e8c$$64ad$$653e$$6545$$4e8b$ = /** @type {__ParaglideOptionalMessage<Message$$7e7c$$7e8c$$64ad$$653e$$6545$$4e8b$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$7e7c$$7e8c$$64ad$$653e$$6545$$4e8b$", () => /** @type {LocalizedString} */ (`繼續播放故事`), () => /** @type {LocalizedString} */ (`Resume the story`), () => /** @type {LocalizedString} */ (`Reanudar la historia`), () => /** @type {LocalizedString} */ (`ストーリーを再開`)));
export { $$7e7c$$7e8c$$64ad$$653e$$6545$$4e8b$ as "繼續播放故事" };

/** @typedef {{}} ______________Inputs */

/**
* | output |
* | --- |
* | "Socrates took every question —" |
**/
const ______________ = /** @type {__ParaglideOptionalMessage<______________Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("______________", () => /** @type {LocalizedString} */ (`蘇格拉底接受了每一個問題——`), () => /** @type {LocalizedString} */ (`Socrates took every question —`), () => /** @type {LocalizedString} */ (`Sócrates aceptaba cada pregunta:`), () => /** @type {LocalizedString} */ (`ソクラテスはすべての問いを受け止めました——`)));
export { ______________ as "蘇格拉底接受了每一個問題——" };

/** @typedef {{}} Message$$8b93$$554f$$984c$$88ab$$807d$$898b$Inputs */

/**
* | output |
* | --- |
* | "Let the question be heard" |
**/
const $$8b93$$554f$$984c$$88ab$$807d$$898b$ = /** @type {__ParaglideOptionalMessage<Message$$8b93$$554f$$984c$$88ab$$807d$$898b$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$8b93$$554f$$984c$$88ab$$807d$$898b$", () => /** @type {LocalizedString} */ (`讓問題被聽見`), () => /** @type {LocalizedString} */ (`Let the question be heard`), () => /** @type {LocalizedString} */ (`Deja que la pregunta se escuche`), () => /** @type {LocalizedString} */ (`問いを聴かせる`)));
export { $$8b93$$554f$$984c$$88ab$$807d$$898b$ as "讓問題被聽見" };

/** @typedef {{}} Message$$8df3$$904e$Inputs */

/**
* | output |
* | --- |
* | "Skip" |
**/
const $$8df3$$904e$ = /** @type {__ParaglideOptionalMessage<Message$$8df3$$904e$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$8df3$$904e$", () => /** @type {LocalizedString} */ (`跳過`), () => /** @type {LocalizedString} */ (`Skip`), () => /** @type {LocalizedString} */ (`Saltar`), () => /** @type {LocalizedString} */ (`スキップ`)));
export { $$8df3$$904e$ as "跳過" };

/** @typedef {{}} Message$$8df3$$904e$$6545$$4e8b$$ff0c$$524d$$5f80$$767b$$5165$Inputs */

/**
* | output |
* | --- |
* | "Skip the story and go to sign-in" |
**/
const $$8df3$$904e$$6545$$4e8b$$ff0c$$524d$$5f80$$767b$$5165$ = /** @type {__ParaglideOptionalMessage<Message$$8df3$$904e$$6545$$4e8b$$ff0c$$524d$$5f80$$767b$$5165$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$8df3$$904e$$6545$$4e8b$$ff0c$$524d$$5f80$$767b$$5165$", () => /** @type {LocalizedString} */ (`跳過故事，前往登入`), () => /** @type {LocalizedString} */ (`Skip the story and go to sign-in`), () => /** @type {LocalizedString} */ (`Saltar la historia e ir al acceso`), () => /** @type {LocalizedString} */ (`ストーリーを飛ばしてサインインへ`)));
export { $$8df3$$904e$$6545$$4e8b$$ff0c$$524d$$5f80$$767b$$5165$ as "跳過故事，前往登入" };

/** @typedef {{}} Message$$8f09$$5165$$6545$$4e8b$Inputs */

/**
* | output |
* | --- |
* | "Loading story" |
**/
const $$8f09$$5165$$6545$$4e8b$ = /** @type {__ParaglideOptionalMessage<Message$$8f09$$5165$$6545$$4e8b$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$8f09$$5165$$6545$$4e8b$", () => /** @type {LocalizedString} */ (`載入故事`), () => /** @type {LocalizedString} */ (`Loading story`), () => /** @type {LocalizedString} */ (`Cargando la historia`), () => /** @type {LocalizedString} */ (`ストーリーを読み込み中`)));
export { $$8f09$$5165$$6545$$4e8b$ as "載入故事" };

/** @typedef {{}} Message$$9032$$5165$$6559$$5ba4$Inputs */

/**
* | output |
* | --- |
* | "Enter the classroom" |
**/
const $$9032$$5165$$6559$$5ba4$ = /** @type {__ParaglideOptionalMessage<Message$$9032$$5165$$6559$$5ba4$Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("$$9032$$5165$$6559$$5ba4$", () => /** @type {LocalizedString} */ (`進入教室`), () => /** @type {LocalizedString} */ (`Enter the classroom`), () => /** @type {LocalizedString} */ (`Entrar al aula`), () => /** @type {LocalizedString} */ (`教室に入る`)));
export { $$9032$$5165$$6559$$5ba4$ as "進入教室" };

/** @typedef {{ label: NonNullable<unknown> }} ____Label_____Inputs */

/**
* | output |
* | --- |
* | "Replay the “{label}” illustration" |
**/
const ____label_____ = /** @type {__ParaglideMessage<____Label_____Inputs>} */ (/* @__PURE__ */ __paraglideMessage("____label_____", i => /** @type {LocalizedString} */ (`重播「${i?.label}」的插畫`), i => /** @type {LocalizedString} */ (`Replay the “${i?.label}” illustration`), i => /** @type {LocalizedString} */ (`Repetir la ilustración «${i?.label}»`), i => /** @type {LocalizedString} */ (`「${i?.label}」のイラストを再生`)));
export { ____label_____ as "重播「{label}」的插畫" };