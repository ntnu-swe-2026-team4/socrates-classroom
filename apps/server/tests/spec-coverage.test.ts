import { traverseContractProcedures } from "@orpc/server";
import { HTTP_ROUTES } from "@socrates/contract/http";
import { authContract, classroomContract, dialogueContract, metaContract } from "@socrates/contract/orpc";
import { describe, expect, it } from "vitest";

const SHELL_ROUTES = [
  { method: "GET", path: "/health" },
  { method: "POST", path: "/api/dev/seed" },
  { method: "GET", path: "/api/auth/oauth/:provider/start" },
  { method: "GET", path: "/api/auth/oauth/:provider/callback" },
  { method: "GET", path: "/api/classrooms/:id/events" },
];

function contractRoutes(): Array<{ method: string; path: string }> {
  const routes: Array<{ method: string; path: string }> = [];
  traverseContractProcedures(
    { router: { ...authContract, ...classroomContract, ...dialogueContract, ...metaContract }, path: [] },
    ({ contract }) => {
      const route = contract["~orpc"].route;
      if (route.method && route.path) {
        routes.push({ method: route.method.toUpperCase(), path: `/api${route.path}`.replace(/\{([^}]+)\}/g, ":$1") });
      }
    },
  );
  return [...routes, ...SHELL_ROUTES];
}

describe("HTTP route manifest coverage", () => {
  const served = contractRoutes();
  const manifest = HTTP_ROUTES.map((route) => ({ method: route.method.toUpperCase(), path: route.path }));

  it("every served route is documented in the manifest", () => {
    const documented = new Set(manifest.map((route) => `${route.method} ${route.path}`));
    const missing = served.filter((route) => !documented.has(`${route.method} ${route.path}`));
    expect(missing).toEqual([]);
  });

  it("every manifest route is actually served by the contract or the shell", () => {
    const registered = new Set(served.map((route) => `${route.method} ${route.path}`));
    const phantom = manifest.filter((route) => !registered.has(`${route.method} ${route.path}`));
    expect(phantom).toEqual([]);
  });

  it("manifest has no duplicate method+path entries", () => {
    const keys = manifest.map((route) => `${route.method} ${route.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
