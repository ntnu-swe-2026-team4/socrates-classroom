import { translate, type Locale, type MessageKey } from "../../src/i18n/index.ts";

export { LANG_SHORT, locales } from "../../src/i18n/index.ts";

export function uiText(key: MessageKey, vars?: Record<string, string | number>): string {
  return translate("zh-TW", key, vars);
}

export function uiTextIn(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  return translate(locale, key, vars);
}
