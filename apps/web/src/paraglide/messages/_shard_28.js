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

/** @typedef {{}} __Inputs */

/**
* | output |
* | --- |
* | "Skip" |
**/
const __ = /** @type {__ParaglideOptionalMessage<__Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("__", () => /** @type {LocalizedString} */ (`跳過`), () => /** @type {LocalizedString} */ (`Skip`), () => /** @type {LocalizedString} */ (`Saltar`), () => /** @type {LocalizedString} */ (`スキップ`)));
export { __ as "跳過" };

/** @typedef {{}} _________Inputs */

/**
* | output |
* | --- |
* | "Skip the story and go to sign-in" |
**/
const _________ = /** @type {__ParaglideOptionalMessage<_________Inputs>} */ (/* @__PURE__ */ __paraglideOptionalMessage("_________", () => /** @type {LocalizedString} */ (`跳過故事，前往登入`), () => /** @type {LocalizedString} */ (`Skip the story and go to sign-in`), () => /** @type {LocalizedString} */ (`Saltar la historia e ir al acceso`), () => /** @type {LocalizedString} */ (`ストーリーを飛ばしてサインインへ`)));
export { _________ as "跳過故事，前往登入" };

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