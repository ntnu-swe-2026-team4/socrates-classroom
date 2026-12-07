import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SHELL_SCRIPT = (() => {
  const html = readFileSync(resolve(import.meta.dirname, "../../index.html"), "utf8");
  const match = html.match(/<script id="theme-bootstrap">([\s\S]*?)<\/script>/);
  if (!match?.[1]) throw new Error("no #theme-bootstrap inline script found in index.html");
  return match[1];
})();

const runShellScript = () =>
  new Function("window", "document", "localStorage", "matchMedia", SHELL_SCRIPT)(
    window,
    document,
    localStorage,
    window.matchMedia,
  );

async function load() {
  vi.resetModules();
  const preferences = await import("@/lib/bootstrapPreferences");
  const theme = await import("@/theme");
  return { ...preferences, ...theme };
}

beforeEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("#720: the bootstrap payload is served only to its owner, once", async () => {
  const m = await load();
  vi.stubGlobal("__PREFS__", { userId: "u1", preferences: { theme: "dark" } });
  expect(m.bootstrapTheme()).toBe("dark");
  expect(m.bootstrapPreferences("u1")).toEqual({ theme: "dark" });
  expect(m.bootstrapPreferences("u2")).toBeUndefined();
  expect(m.bootstrapPreferences("u1")).toBeUndefined();
});

test("#720: a re-login in the same tab does not reuse the consumed snapshot", async () => {
  const m = await load();
  vi.stubGlobal("__PREFS__", { userId: "u1", preferences: { theme: "light" } });
  expect(m.bootstrapPreferences("u1")).toEqual({ theme: "light" });
  expect(window.__PREFS__).toBeUndefined();
  expect(m.bootstrapPreferences("u1")).toBeUndefined();
});

test("#720: a rejected non-owner snapshot is removed from the window", async () => {
  const m = await load();
  vi.stubGlobal("__PREFS__", { userId: "u1", preferences: { theme: "light" } });
  expect(m.bootstrapPreferences("u2")).toBeUndefined();
  expect(window.__PREFS__).toBeUndefined();
});

test("#720: bootstrapTheme ignores payloads without a valid theme", async () => {
  const m = await load();
  vi.stubGlobal("__PREFS__", { userId: "u1", preferences: {} });
  expect(m.bootstrapTheme()).toBeUndefined();
  vi.stubGlobal("__PREFS__", { userId: "u1", preferences: { theme: "electric-blue" } });
  expect(m.bootstrapTheme()).toBeUndefined();
});

test("#720: the account theme wins the first paint over a stale browser theme", async () => {
  localStorage.setItem("theme", "light");
  vi.stubGlobal("__PREFS__", { userId: "u1", preferences: { theme: "dark" } });
  const m = await load();
  expect(m.themeSnapshot()).toBe("dark");
});

test("#720: without a bootstrap payload the theme falls back to the browser value", async () => {
  localStorage.setItem("theme", "dark");
  const m = await load();
  expect(m.themeSnapshot()).toBe("dark");
});

test("#720: the real index.html inline script applies the injected account theme at first paint", () => {
  delete document.documentElement.dataset.theme;
  vi.stubGlobal("__PREFS__", { userId: "u1", preferences: { theme: "dark" } });
  runShellScript();
  expect(document.documentElement.dataset.theme).toBe("dark");
  vi.unstubAllGlobals();
});

test("#720: the real index.html inline script falls back to the browser theme without a payload", () => {
  delete document.documentElement.dataset.theme;
  localStorage.setItem("theme", "light");
  runShellScript();
  expect(document.documentElement.dataset.theme).toBe("light");
});
