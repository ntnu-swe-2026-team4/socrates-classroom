import { sanitizePreferences, type BootstrapPayload } from "@socrates/contract";
import { one } from "@socrates/lib/d1";
import { cookieValue, lookupSession, SESSION_COOKIE } from "@socrates/lib/session";
import { TtlCache } from "@socrates/lib/ttl-cache";
import type { Env } from "./env";

const PREFS_GLOBAL = "window.__PREFS__";
const THEME_SCRIPT_SELECTOR = "script#theme-bootstrap";
const THEME_SCRIPT_MARKER =
  /<script\b[^>]*\bid\s*=\s*(?:"theme-bootstrap"|'theme-bootstrap'|theme-bootstrap(?=[\s/>]))[^>]*>/i;
const PREFS_CACHE_TTL_MS = 10_000;
const PREFS_CACHE_MAX_ENTRIES = 10_000;

type ShellLocale = "zh-Hant" | "en" | "es";

const SHELL_FAILURE_COPY: Record<ShellLocale, { title: string; body: string }> = {
  "zh-Hant": { title: "載入失敗", body: "頁面載入失敗，請重新整理。" },
  en: { title: "Failed to load", body: "The page failed to load. Please refresh and try again." },
  es: { title: "Error al cargar", body: "No se pudo cargar la página. Actualiza e inténtalo de nuevo." },
};

const SUPPORTED_LOCALES: ShellLocale[] = ["zh-Hant", "en", "es"];

interface AcceptLanguagePart {
  tag: string;
  q: number;
}

function parseAcceptLanguage(header: string): AcceptLanguagePart[] {
  return header.split(",").flatMap((part): AcceptLanguagePart[] => {
    const [rawTag, ...params] = part.split(";");
    const tag = (rawTag ?? "").trim().toLowerCase();
    if (!tag || !/^[a-z*]+(-[a-z0-9]+)*$/.test(tag)) return [];
    const qParam = params.map((param) => param.trim()).find((param) => param.startsWith("q="));
    const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
    return [{ tag, q: Number.isFinite(q) ? Math.min(Math.max(q, 0), 1) : 1 }];
  });
}

function shellFailureLocale(header: string | null): ShellLocale {
  if (!header) return "zh-Hant";
  const parts = parseAcceptLanguage(header);
  let best: { locale: ShellLocale; q: number; index: number } | null = null;
  for (const locale of SUPPORTED_LOCALES) {
    const base = locale.split("-")[0];
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part || part.q <= 0) continue;
      if (part.tag === "*" || part.tag === base || part.tag.startsWith(`${base}-`)) {
        if (!best || part.q > best.q || (part.q === best.q && i < best.index)) {
          best = { locale, q: part.q, index: i };
        }
        break;
      }
    }
  }
  return best?.locale ?? "zh-Hant";
}

function shellFailureHtml(acceptLanguage: string | null): string {
  const locale = shellFailureLocale(acceptLanguage);
  const copy = SHELL_FAILURE_COPY[locale];
  return `<!doctype html><html lang="${locale}"><head><meta charset="UTF-8"><title>${copy.title}</title></head><body><p>${copy.body}</p></body></html>`;
}

function escapeJsonForScript(json: string): string {
  return json
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/[^\x20-\x7e]/g, (char) => {
      const hex = char.charCodeAt(0).toString(16).padStart(4, "0");
      return `\\u${hex}`;
    });
}

export function bootstrapScript(payload: BootstrapPayload): string {
  return `<script>${PREFS_GLOBAL}=${escapeJsonForScript(JSON.stringify(payload))}</script>`;
}

interface PreferenceSnapshot {
  preferences: string | null;
  preferences_updated_at: string | null;
}

const prefsCache = new TtlCache<PreferenceSnapshot>(PREFS_CACHE_TTL_MS, PREFS_CACHE_MAX_ENTRIES);

export function invalidatePreferencesCache(userId: string): void {
  prefsCache.delete(userId);
}

function canonicalPayload(userId: string, stored: string | null): BootstrapPayload {
  return {
    userId,
    preferences: sanitizePreferences(stored ? JSON.parse(stored) : undefined).preferences,
  };
}

async function bootstrapPayload(request: Request, env: Env): Promise<BootstrapPayload | null> {
  try {
    const token = cookieValue(request.headers.get("Cookie") ?? "", SESSION_COOKIE);
    const session = await lookupSession(env, token);
    if (session.kind !== "ok" || !session.session.user.emailVerified) return null;
    const userId = session.session.user.id;
    const cached = prefsCache.get(userId);
    if (cached && cached.preferences_updated_at === session.preferencesUpdatedAt) {
      return canonicalPayload(userId, cached.preferences);
    }
    const row = await one<PreferenceSnapshot>(
      env.DB,
      "SELECT preferences, preferences_updated_at FROM users WHERE id = $id",
      { id: userId },
    );
    if (!row) return null;
    prefsCache.set(userId, row);
    return canonicalPayload(userId, row.preferences);
  } catch {
    return null;
  }
}

export async function serveSpaShell(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (/\.\w+$/.test(url.pathname) && !url.pathname.endsWith(".html")) {
    return env.ASSETS.fetch(request);
  }
  const payloadPromise = bootstrapPayload(request, env);
  try {
    const shell = await env.ASSETS.fetch(new Request(new URL("/index.html", url)));
    const payload = await payloadPromise;
    if (!shell.ok || shell.body === null || shell.status === 304 || request.method === "HEAD") return shell;
    if (!payload) return shell;
    const html = await shell.text();
    if (!THEME_SCRIPT_MARKER.test(html)) {
      console.warn("spa shell is missing the theme-bootstrap marker; first-paint preferences were not injected");
      return new Response(html, { status: shell.status, statusText: shell.statusText, headers: shell.headers });
    }
    const injected = new HTMLRewriter()
      .on(THEME_SCRIPT_SELECTOR, {
        element(el) {
          el.before(bootstrapScript(payload), { html: true });
        },
      })
      .transform(new Response(html, { status: shell.status, statusText: shell.statusText, headers: shell.headers }));
    injected.headers.set("Cache-Control", "private, no-store");
    return injected;
  } catch (error) {
    console.error("shell bootstrap failed", error);
    return new Response(shellFailureHtml(request.headers.get("Accept-Language")), {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "5", Vary: "Accept-Language" },
    });
  }
}
