import { ORPCError, createORPCClient } from "@orpc/client";
import { OpenAPILink } from "@orpc/openapi-client/fetch";
import { coerceLang, ERROR_CODES, type ErrorCode, LANGUAGES, type Lang } from "@socrates/contract";
import { HTTP_ERROR_STATUS, appContract, type AppContract, type RestClient } from "@socrates/contract/orpc";

export class ApiError extends ORPCError<ErrorCode, unknown> {
  constructor(code: ErrorCode, message: string) {
    super(code, { status: HTTP_ERROR_STATUS[code] ?? 500, message, defined: true });
  }
}

export function toErrorCode(raw: string | undefined): ErrorCode {
  return ERROR_CODES.find((code) => code === raw) ?? "internal_error";
}

export interface OrpcCallContext {
  lang?: Lang;
}

function langOfTag(tag: string): Lang | undefined {
  const normalized = tag.trim().toLowerCase();
  if (normalized.length === 0) return undefined;
  const byLocale = [...LANGUAGES].sort((a, b) => b.locale.length - a.locale.length);
  for (const { lang, locale } of byLocale) {
    const prefix = locale.toLowerCase();
    if (normalized === prefix || normalized.startsWith(`${prefix}-`)) return lang;
  }
  for (const { lang } of LANGUAGES) {
    if (normalized === lang || normalized.startsWith(`${lang}-`)) return lang;
  }
  return undefined;
}

export function documentLang(): Lang {
  return langOfTag(document.documentElement.lang) ?? coerceLang(undefined);
}

export function langHeaders(): Record<string, string> {
  return { "Accept-Language": documentLang() };
}

const orpcLink = new OpenAPILink<OrpcCallContext>(appContract, {
  url: `${window.location.origin}/api`,
  headers: (options) => ({
    ...langHeaders(),
    ...(options.context.lang ? { "Accept-Language": options.context.lang } : {}),
  }),
  fetch: (request, init) => fetch(request, { ...init, credentials: "include" }),
  customErrorResponseBodyDecoder: (body, response) => {
    if (typeof body !== "object" || body === null) return undefined;
    const code = Reflect.get(body, "code");
    const message = Reflect.get(body, "message");
    if (typeof code !== "string") return undefined;
    return new ApiError(toErrorCode(code), typeof message === "string" ? message : `HTTP ${response.status}`);
  },
});

export const client: RestClient<AppContract> = createORPCClient(orpcLink);
