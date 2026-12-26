import type { ErrorCode, Lang } from "@socrates/contract";
import { ERROR_MESSAGES, GEN_LANGUAGES, SHELL_MESSAGES } from "./messages.gen";

const BASE_LANG: Lang = GEN_LANGUAGES[0].lang;

export function localize(code: ErrorCode, lang: Lang, vars: Record<string, string | number> = {}): string {
  const entry = ERROR_MESSAGES[code];
  const template = entry[lang] ?? entry[BASE_LANG];
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => String(vars[key] ?? `{${key}}`));
}

export function shellFailureHtml(lang: Lang): string {
  const title = SHELL_MESSAGES.shell_failure_title[lang] ?? SHELL_MESSAGES.shell_failure_title[BASE_LANG];
  const body = SHELL_MESSAGES.shell_failure_body[lang] ?? SHELL_MESSAGES.shell_failure_body[BASE_LANG];
  return `<!doctype html><html lang=${JSON.stringify(GEN_LANGUAGES.find((l) => l.lang === lang)?.locale ?? GEN_LANGUAGES[0].locale)}><head><meta charset="UTF-8"><title>${title}</title></head><body><p>${body}</p></body></html>`;
}
