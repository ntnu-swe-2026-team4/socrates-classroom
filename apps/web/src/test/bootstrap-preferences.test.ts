import { afterEach, beforeEach, expect, test, vi } from "vitest";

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
