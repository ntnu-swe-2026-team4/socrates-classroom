import { createApp } from "../src/app";
import { HTTP_ROUTES } from "@socrates/contract/http";
import { describe, expect, it } from "vitest";

/**
 * Completeness gate for the #641 OpenAPI manifest: every route registered on
 * the live Hono app must appear in the typed manifest with the same method and
 * path. This is the test-enforced anti-drift layer for missing or misspelled
 * routes (the manifest itself is turned into `docs/reference/openapi.json` by
 * `pnpm specs:gen`, checked by `pnpm specs:check`).
 */
describe("HTTP route manifest coverage", () => {
  // `ALL /*` / `ALL /api/*` entries are the middleware `use` registrations, not
  // request endpoints — only concrete methods are documented.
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
