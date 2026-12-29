import { translate, type Locale, type MessageKey } from "../../src/i18n/index.ts";
import catalog from "../../messages/zh-TW.json" with { type: "json" };

export { LANG_SHORT, locales } from "../../src/i18n/index.ts";

export const DEFAULT_LOCALE: Locale = "zh-TW";

export function uiText(key: MessageKey, vars?: Record<string, string | number>): string {
  return translate(DEFAULT_LOCALE, key, vars);
}

export function uiTextIn(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  return translate(locale, key, vars);
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function uiTextPattern(
  key: MessageKey,
  vars: Record<string, string | number | RegExp> = {},
  locale: Locale = DEFAULT_LOCALE,
): RegExp {
  const tokens = [...catalog[key].matchAll(/\{(\w+)\}/g)].map(([token]) => [token.slice(1, -1), token]);
  const template = uiTextIn(locale, key, Object.fromEntries(tokens));
  for (const name of Object.keys(vars)) {
    if (!template.includes(`{${name}}`)) throw new Error(`Missing ${name} in ${key}`);
  }
  const parts = template.split(/\{(\w+)\}/).map((part, index) => {
    if (index % 2 === 0) return escapeRegExp(part);
    const value = vars[part];
    if (value === undefined) return ".*";
    if (!(value instanceof RegExp)) return escapeRegExp(String(value));
    if (value.flags) throw new Error(`Unsupported RegExp flags for ${part} in ${key}`);
    return `(?:${value.source})`;
  });
  return new RegExp(parts.join(""));
}

export function clockPattern(locale: Locale): RegExp {
  const format = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const minutesAndSeconds = String.raw`[0-5]\d:[0-5]\d`;
  const clock12 = `(?:0?[1-9]|1[0-2]):${minutesAndSeconds}`;
  const patterns = new Set([String.raw`(?:[01]?\d|2[0-3]):${minutesAndSeconds}`]);
  for (const h of [0, 12]) {
    const parts = format.formatToParts(new Date(2026, 0, 1, h));
    const period = parts.find((part) => part.type === "dayPeriod");
    if (!period) continue;
    const marker = escapeRegExp(period.value);
    patterns.add((parts[0] === period ? [marker, clock12] : [clock12, marker]).join(String.raw`\s*`));
  }
  return new RegExp([...patterns].join("|"));
}
