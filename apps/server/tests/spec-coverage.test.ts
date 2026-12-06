import { createApp } from "../src/app";
import { HTTP_ROUTES } from "@socrates/contract/http";
import { describe, expect, it } from "vitest";

describe("HTTP route manifest coverage", () => {
  const appRoutes = createApp()
    .routes.filter((route) => route.method !== "ALL")
    .map((route) => ({ method: route.method.toUpperCase(), path: route.path }));
  const manifest = HTTP_ROUTES.map((route) => ({ method: route.method.toUpperCase(), path: route.path }));

  it("every registered Hono route is documented in the manifest", () => {
    const documented = new Set(manifest.map((route) => `${route.method} ${route.path}`));
    const missing = appRoutes.filter((route) => !documented.has(`${route.method} ${route.path}`));
    expect(missing).toEqual([]);
  });

  it("every manifest route is actually registered on the app", () => {
    const registered = new Set(appRoutes.map((route) => `${route.method} ${route.path}`));
    const phantom = manifest.filter((route) => !registered.has(`${route.method} ${route.path}`));
    expect(phantom).toEqual([]);
  });

  it("manifest has no duplicate method+path entries", () => {
    const keys = manifest.map((route) => `${route.method} ${route.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
