/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */
/** @typedef {{ locale?: "zh-TW" | "en" | "es" | "ja" }} __ParaglideOptions */
/**
 * @template I
 * @typedef {((inputs: I, options?: __ParaglideOptions) => LocalizedString) & import('../runtime.js').MessageMetadata<I, __ParaglideOptions, {}>} __ParaglideMessage
 */
/**
 * @template I
 * @typedef {((inputs?: I, options?: __ParaglideOptions) => LocalizedString) & import('../runtime.js').MessageMetadata<I, __ParaglideOptions, {}>} __ParaglideOptionalMessage
 */
export {};
