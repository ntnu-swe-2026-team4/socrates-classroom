import type { LocalizedString, MessageMetadata } from "../runtime.js";
export type __ParaglideOptions = { locale?: "zh-TW" | "en" | "es" | "ja" };
export type __ParaglideMessage<I> = ((inputs: I, options?: __ParaglideOptions) => LocalizedString) & MessageMetadata<I, __ParaglideOptions, {}>;
export type __ParaglideOptionalMessage<I> = ((inputs?: I, options?: __ParaglideOptions) => LocalizedString) & MessageMetadata<I, __ParaglideOptions, {}>;
