import { sanitizePreferences, type BootstrapPayload } from "@socrates/contract";
import { cookieValue, lookupSession, SESSION_COOKIE } from "@socrates/lib/session";
import type { Env } from "./env";

const PREFS_GLOBAL = "window.__PREFS__";
const THEME_SCRIPT_SELECTOR = "script#theme-bootstrap";

const SHELL_FAILURE_HTML =
  '<!doctype html><html lang="zh-Hant"><head><meta charset="UTF-8"><title>載入失敗</title></head><body><p>頁面載入失敗，請重新整理。</p></body></html>';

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

async function bootstrapPayload(request: Request, env: Env): Promise<BootstrapPayload | null> {
  try {
    const token = cookieValue(request.headers.get("Cookie") ?? "", SESSION_COOKIE);
    const session = await lookupSession(env, token);
    if (session.kind !== "ok" || !session.session.user.emailVerified) return null;
    const row = await env.DB.prepare("SELECT preferences FROM users WHERE id = $id")
      .bind(session.session.user.id)
      .first<{ preferences: string | null }>();
    if (!row) return null;
    try {
      return {
        userId: session.session.user.id,
        preferences: sanitizePreferences(row.preferences ? JSON.parse(row.preferences) : undefined).preferences,
      };
    } catch {
      return null;
    }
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
    const injected = new HTMLRewriter()
      .on(THEME_SCRIPT_SELECTOR, {
        element(el) {
          el.before(bootstrapScript(payload), { html: true });
        },
      })
      .transform(shell);
    const headers = new Headers(shell.headers);
    headers.set("Cache-Control", "private, no-store");
    return new Response(injected.body, { status: shell.status, headers });
  } catch (error) {
    console.error("shell bootstrap failed", error);
    return new Response(SHELL_FAILURE_HTML, {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "5" },
    });
  }
}
