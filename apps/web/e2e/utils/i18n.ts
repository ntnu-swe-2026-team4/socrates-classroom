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
  if ((key === "live_offline" || key === "live_stale") && vars?.time === undefined) {
    const parts = template.split("{time}");
    if (parts.length !== 2) throw new Error(`Missing time in ${key}`);
    const clock = String.raw`(?:上午|下午)?\s*(?:[01]?\d|2[0-3]):[0-5]\d:[0-5]\d`;
    return new RegExp(parts.map(escapeRegExp).join(clock));
  }
  return new RegExp(escapeRegExp(template).replaceAll(/\\\{[^}]+\\\}/g, ".*"));
}
