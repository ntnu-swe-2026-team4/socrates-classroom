import { sanitizePreferences, type Preferences } from "@socrates/contract";
import { cookieValue, lookupSession, SESSION_COOKIE } from "@socrates/lib/session";
import type { Env } from "./env";

const PREFS_GLOBAL = "window.__PREFS__";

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

export function bootstrapScript(userId: string, preferences: Preferences): string {
  const payload = escapeJsonForScript(JSON.stringify({ userId, preferences }));
  return `<script>${PREFS_GLOBAL}=${payload}</script>`;
}

async function injectablePreferences(
  request: Request,
  env: Env,
): Promise<{ userId: string; preferences: Preferences } | null> {
  try {
    const token = cookieValue(request.headers.get("Cookie") ?? "", SESSION_COOKIE);
    const session = await lookupSession(env, token);
    if (session.kind !== "ok") return null;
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
  const shellPromise = env.ASSETS.fetch(new Request(new URL("/index.html", url)));
  const prefsPromise = injectablePreferences(request, env);
  const [shell, prefs] = await Promise.all([shellPromise, prefsPromise]);
  if (!shell.ok || shell.body === null || shell.status === 304 || request.method === "HEAD") return shell;
  if (!prefs) {
    return new Response(shell.body, shell);
  }
  const script = bootstrapScript(prefs.userId, prefs.preferences);
  let injectedAlready = false;
  const injected = new HTMLRewriter()
    .on("script", {
      element(el) {
        if (injectedAlready || el.getAttribute("type") !== null || el.hasAttribute("src")) return;
        injectedAlready = true;
        el.before(script, { html: true });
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
