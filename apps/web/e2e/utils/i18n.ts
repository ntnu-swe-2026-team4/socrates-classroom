import { translate, type Locale, type MessageKey } from "../../src/i18n/index.ts";

export { LANG_SHORT, locales } from "../../src/i18n/index.ts";

export function uiText(key: MessageKey, vars?: Record<string, string | number>): string {
  return translate("zh-TW", key, vars);
}

export function uiTextIn(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  return translate(locale, key, vars);
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function uiTextPattern(key: MessageKey, vars?: Record<string, string | number>): RegExp {
  const rendered = escapeRegExp(uiText(key, vars));
  return new RegExp(rendered.replaceAll("\\{time\\}", ".*"));
}
