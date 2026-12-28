import {
  coerceLang,
  LOCAL_DEV_SECURITY_HEADERS,
  SECURITY_HEADERS,
  sanitizePreferences,
  type BootstrapPayload,
} from "@socrates/contract";
import { one } from "@socrates/lib/d1";
import { normalizeLang } from "@socrates/lib/http";
import { shellFailureHtml } from "@socrates/lib/messages";
import { cookieValue, lookupSession, SESSION_COOKIE } from "@socrates/lib/session";
import { TtlCache } from "@socrates/lib/ttl-cache";
import type { Env } from "./env";

const PREFS_ISLAND_ID = "bootstrap-prefs";
const THEME_SCRIPT_MARKER =
  /<script\b[^>]*\bid\s*=\s*(?:"theme-bootstrap"|'theme-bootstrap'|theme-bootstrap(?=[\s/>]))[^>]*>/i;
const PREFS_CACHE_TTL_MS = 10_000;
const PREFS_CACHE_MAX_ENTRIES = 10_000;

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

function withSecurityHeaders(response: Response, headers: Record<string, string>): Response {
  const secured = new Response(response.body, response);
  for (const [name, value] of Object.entries(headers)) secured.headers.set(name, value);
  return secured;
}

function isLocalHost(url: URL): boolean {
  return url.hostname === "localhost" || url.hostname === "127.0.0.1";
}

async function isLocalViteDev(url: URL, shell: Response): Promise<boolean> {
  if (!isLocalHost(url) || shell.status === 304 || shell.body === null) return false;
  const html = await shell.clone().text();
  return html.includes("/@vite/client");
}

export function bootstrapScript(payload: BootstrapPayload): string {
  return `<script type="application/json" id="${PREFS_ISLAND_ID}">${escapeJsonForScript(JSON.stringify(payload))}</script>`;
}

function injectBootstrapScript(html: string, payload: BootstrapPayload): string | null {
  const marker = THEME_SCRIPT_MARKER.exec(html);
  if (marker === null) return null;
  return `${html.slice(0, marker.index)}${bootstrapScript(payload)}${html.slice(marker.index)}`;
}

interface PreferenceSnapshot {
  preferences: string | null;
  preferences_updated_at: string | null;
}

const prefsCache = new TtlCache<PreferenceSnapshot>(PREFS_CACHE_TTL_MS, PREFS_CACHE_MAX_ENTRIES);
const prefsRevisions = new TtlCache<number>(PREFS_CACHE_TTL_MS, PREFS_CACHE_MAX_ENTRIES);

export function invalidatePreferencesCache(userId: string): void {
  prefsCache.delete(userId);
  prefsRevisions.set(userId, (prefsRevisions.get(userId) ?? 0) + 1);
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
    const revision = prefsRevisions.get(userId) ?? 0;
    const row = await one<PreferenceSnapshot>(
      env.DB,
      "SELECT preferences, preferences_updated_at FROM users WHERE id = $id",
      { id: userId },
    );
    if (!row) return null;
    if ((prefsRevisions.get(userId) ?? 0) === revision) prefsCache.set(userId, row);
    return canonicalPayload(userId, row.preferences);
  } catch {
    return null;
  }
}

function rewrittenShell(html: string, shell: Response, security: Record<string, string>): Response {
  const headers = new Headers(shell.headers);
  headers.delete("Content-Length");
  headers.delete("Content-Encoding");
  for (const [name, value] of Object.entries(security)) headers.set(name, value);
  return new Response(html, { status: shell.status, statusText: shell.statusText, headers });
}

export async function serveSpaShell(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (/\.\w+$/.test(url.pathname) && !url.pathname.endsWith(".html")) {
    return withSecurityHeaders(await env.ASSETS.fetch(request), SECURITY_HEADERS);
  }
  const payloadPromise = bootstrapPayload(request, env);
  try {
    const shell = await env.ASSETS.fetch(new Request(new URL("/index.html", url)));
    const headers = (await isLocalViteDev(url, shell)) ? LOCAL_DEV_SECURITY_HEADERS : SECURITY_HEADERS;
    const payload = await payloadPromise;
    if (!shell.ok || shell.body === null || shell.status === 304 || request.method === "HEAD" || !payload) {
      return withSecurityHeaders(shell, headers);
    }
    const html = await shell.text();
    const injected = injectBootstrapScript(html, payload);
    if (injected === null) {
      console.warn("spa shell is missing the theme-bootstrap marker; first-paint preferences were not injected");
      return rewrittenShell(html, shell, headers);
    }
    const response = rewrittenShell(injected, shell, headers);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    console.error("shell bootstrap failed", error);
    return withSecurityHeaders(
      new Response(shellFailureHtml(coerceLang(normalizeLang(request.headers.get("Accept-Language") ?? undefined))), {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "5", Vary: "Accept-Language" },
      }),
      SECURITY_HEADERS,
    );
  }
}
