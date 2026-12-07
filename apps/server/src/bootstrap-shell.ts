import { sanitizePreferences, type Preferences } from "@socrates/contract";
import { cookieValue, lookupSession, SESSION_COOKIE } from "@socrates/lib/session";
import type { Env } from "./env";

const PREFS_GLOBAL = "window.__PREFS__";

function escapeJsonForScript(json: string): string {
  return json
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function bootstrapScript(preferences: Preferences): string {
  return `<script>${PREFS_GLOBAL}=${escapeJsonForScript(JSON.stringify(preferences))}</script>`;
}

async function injectablePreferences(request: Request, env: Env): Promise<Preferences | null> {
  try {
    const token = cookieValue(request.headers.get("Cookie") ?? "", SESSION_COOKIE);
    const session = await lookupSession(env, token);
    if (session.kind !== "ok") return null;
    const row = await env.DB.prepare("SELECT preferences FROM users WHERE id = $id")
      .bind(session.session.user.id)
      .first<{ preferences: string | null }>();
    if (!row) return null;
    try {
      return sanitizePreferences(row.preferences ? JSON.parse(row.preferences) : undefined).preferences;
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
  const shellPromise = env.ASSETS.fetch(new Request(new URL("/index.html", url)));
  const prefsPromise = injectablePreferences(request, env);
  const [shell, prefs] = await Promise.all([shellPromise, prefsPromise]);
  if (!shell.ok) return shell;
  if (!prefs) {
    return new Response(shell.body, shell);
  }
  const script = bootstrapScript(prefs);
  const injected = new HTMLRewriter()
    .on("head", {
      element(el) {
        el.prepend(script, { html: true });
      },
    })
    .transform(shell);
  return new Response(injected.body, {
    status: shell.status,
    headers: new Headers({
      "Content-Type": shell.headers.get("Content-Type") ?? "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
    }),
  });
}
