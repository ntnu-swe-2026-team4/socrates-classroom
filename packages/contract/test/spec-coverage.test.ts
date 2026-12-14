import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { appContract } from "../src/orpc/index";
import { SHELL_ROUTES } from "../src/orpc/spec";

interface RouteKey {
  readonly method: string;
  readonly path: string;
}

function collect(node: unknown, visit: (route: RouteKey) => void): void {
  if (typeof node !== "object" || node === null) return;
  const def = Reflect.get(node, "~orpc");
  if (typeof def === "object" && def !== null) {
    const route = Reflect.get(def, "route");
    const method = typeof route === "object" && route !== null ? Reflect.get(route, "method") : undefined;
    const path = typeof route === "object" && route !== null ? Reflect.get(route, "path") : undefined;
    if (typeof method === "string" && typeof path === "string") {
      visit({ method: method.toUpperCase(), path: `/api${path}` });
    }
    return;
  }
  for (const value of Object.values(node)) collect(value, visit);
}

function contractRoutes(): RouteKey[] {
  const routes: RouteKey[] = [];
  collect(appContract, (route) => routes.push(route));
  return routes;
}

function documentedPaths(): Record<string, Record<string, unknown>> {
  const raw = readFileSync(resolve(import.meta.dirname, "../../../docs/reference/openapi.json"), "utf8");
  const doc: { paths: Record<string, Record<string, unknown>> } = JSON.parse(raw);
  return doc.paths;
}

function documentedRoutes(): RouteKey[] {
  const routes: RouteKey[] = [];
  for (const [path, item] of Object.entries(documentedPaths())) {
    for (const method of Object.keys(item)) {
      routes.push({ method: method.toUpperCase(), path });
    }
  }
  return routes;
}

describe("OpenAPI document coverage", () => {
  const served: RouteKey[] = [
    ...contractRoutes(),
    ...SHELL_ROUTES.map((route) => ({ method: route.method.toUpperCase(), path: route.path })),
  ];
  const documented = documentedRoutes();

  it("every served route is documented in the generated OpenAPI document", () => {
    const keys = new Set(documented.map((route) => `${route.method} ${route.path}`));
    const missing = served.filter((route) => !keys.has(`${route.method} ${route.path}`));
    expect(missing).toEqual([]);
  });

  it("every documented route is actually served by the contract or the shell", () => {
    const keys = new Set(served.map((route) => `${route.method} ${route.path}`));
    const phantom = documented.filter((route) => !keys.has(`${route.method} ${route.path}`));
    expect(phantom).toEqual([]);
  });

  it("contract routes and shell routes are disjoint", () => {
    const contractKeys = new Set(contractRoutes().map((route) => `${route.method} ${route.path}`));
    const overlap = SHELL_ROUTES.map((route) => `${route.method.toUpperCase()} ${route.path}`).filter((key) =>
      contractKeys.has(key),
    );
    expect(overlap).toEqual([]);
  });

  it("the document has no duplicate method+path entries", () => {
    const keys = documented.map((route) => `${route.method} ${route.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("every documented operation stamps an x-socrates-auth level and an error envelope", () => {
    const invalid: string[] = [];
    for (const [path, item] of Object.entries(documentedPaths())) {
      for (const [method, rawOperation] of Object.entries(item)) {
        if (typeof rawOperation !== "object" || rawOperation === null) continue;
        const operation = rawOperation;
        if (typeof Reflect.get(operation, "x-socrates-auth") !== "string") {
          invalid.push(`${method} ${path}: no x-socrates-auth`);
        }
        const responses = Reflect.get(operation, "responses");
        if (typeof responses !== "object" || responses === null) {
          invalid.push(`${method} ${path}: no default error envelope`);
        } else if (Reflect.get(responses, "default") === undefined) {
          invalid.push(`${method} ${path}: no default error envelope`);
        }
      }
    }
    expect(invalid).toEqual([]);
  });

  it("no component schema is a direct self-reference", () => {
    const raw = readFileSync(resolve(import.meta.dirname, "../../../docs/reference/openapi.json"), "utf8");
    const doc: { components?: { schemas?: Record<string, Record<string, unknown>> } } = JSON.parse(raw);
    const schemas = doc.components?.schemas ?? {};
    expect(Object.keys(schemas).length).toBeGreaterThan(0);
    const selfRefs = Object.entries(schemas)
      .filter(([name, schema]) => schema.$ref === `#/components/schemas/${name}`)
      .map(([name]) => name);
    expect(selfRefs).toEqual([]);
  });
});
