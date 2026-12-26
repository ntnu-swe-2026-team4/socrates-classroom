import { translate, type Locale, type MessageKey } from "../../src/i18n/index.ts";
import catalog from "../../messages/zh-TW.json" with { type: "json" };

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
  let template: string = catalog[key];
  for (const [name, value] of Object.entries(vars ?? {})) template = template.replaceAll(`{${name}}`, String(value));
  return new RegExp(escapeRegExp(template).replaceAll(/\\\{[^}]+\\\}/g, ".*"));
}
