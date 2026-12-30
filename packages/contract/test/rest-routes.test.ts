import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { ApiErrorEnvelopeSchema } from "../src/http-schemas";
import { REST_ROUTES, apiRouteResponseSchema, matchApiRoute, type RestRoute } from "../src/orpc/rest-routes";

const routeOf = (path: string, method = "get"): RestRoute => {
  const route = REST_ROUTES.find((entry) => entry.method === method && entry.path === path);
  if (route === undefined) throw new Error(`fixture route missing: ${method} ${path}`);
  return route;
};

describe("matchApiRoute", () => {
  test("matches a static route and normalizes the method casing", () => {
    expect(matchApiRoute("POST", "/api/join")?.path).toBe("/join");
    expect(matchApiRoute("get", "/api/me")?.path).toBe("/me");
  });

  test("matches path params as single non-empty segments", () => {
    expect(matchApiRoute("get", "/api/invites/tok_1")?.path).toBe("/invites/{token}");
    expect(matchApiRoute("delete", "/api/settings/keys/openai/models/gpt-4o")?.path).toBe(
      "/settings/keys/{provider}/models/{model}",
    );
    expect(matchApiRoute("delete", "/api/settings/keys/openai/models/anthropic%2Fclaude-haiku-4.5")?.path).toBe(
      "/settings/keys/{provider}/models/{model}",
    );
  });

  test("ignores the query string", () => {
    expect(matchApiRoute("get", "/api/activities/a_1?participantId=p_9")?.path).toBe("/activities/{id}");
    expect(matchApiRoute("get", "/api/admin/actions?cursor=42&since=x")?.path).toBe("/admin/actions");
  });

  test("prefers the most static route when param routes overlap", () => {
    expect(matchApiRoute("post", "/api/me/identities/email")?.path).toBe("/me/identities/email");
    expect(matchApiRoute("delete", "/api/me/identities/google")?.path).toBe("/me/identities/{method}");
    expect(matchApiRoute("get", "/api/classrooms")?.path).toBe("/classrooms");
    expect(matchApiRoute("get", "/api/classrooms/c_1/topics")?.path).toBe("/classrooms/{id}/topics");
  });

  test("breaks equal-param overlaps by positional static priority and route path", () => {
    const routes: readonly RestRoute[] = [
      { method: "get", path: "/{y}/b", responses: [{ status: 200, schema: undefined }] },
      { method: "get", path: "/a/{x}", responses: [{ status: 200, schema: undefined }] },
      { method: "get", path: "/a/{x}", responses: [{ status: 201, schema: undefined }] },
    ];
    expect(matchApiRoute("get", "/api/a/b", routes)?.path).toBe("/a/{x}");
    expect(matchApiRoute("get", "/api/a/b", [...routes].reverse())?.path).toBe("/a/{x}");
  });

  test("breaks equal positional-static overlaps by route path regardless of insertion order", () => {
    const routes: readonly RestRoute[] = [
      { method: "get", path: "/a/{y}", responses: [{ status: 200, schema: undefined }] },
      { method: "get", path: "/a/{x}", responses: [{ status: 200, schema: undefined }] },
    ];
    expect(matchApiRoute("get", "/api/a/a", routes)?.path).toBe("/a/{x}");
    expect(matchApiRoute("get", "/api/a/a", [...routes].reverse())?.path).toBe("/a/{x}");
  });

  test("prefers the more static route even when its path sorts after the param route", () => {
    const routes: readonly RestRoute[] = [
      { method: "get", path: "/~/{x}", responses: [{ status: 200, schema: undefined }] },
      { method: "get", path: "/{y}/a", responses: [{ status: 200, schema: undefined }] },
    ];
    expect(matchApiRoute("get", "/api/~/a", routes)?.path).toBe("/~/{x}");
    expect(matchApiRoute("get", "/api/~/a", [...routes].reverse())?.path).toBe("/~/{x}");
  });

  test("rejects wrong methods, unknown prefixes, extra segments and empty params", () => {
    expect(matchApiRoute("delete", "/api/join")).toBeUndefined();
    expect(matchApiRoute("get", "/api/nope")).toBeUndefined();
    expect(matchApiRoute("get", "/api/invites/tok/extra")).toBeUndefined();
    expect(matchApiRoute("get", "/api/invites/")).toBeUndefined();
    expect(matchApiRoute("get", "/")).toBeUndefined();
  });

  test("every route resolves to itself through the /api prefix", () => {
    for (const route of REST_ROUTES) {
      expect(matchApiRoute(route.method.toUpperCase(), `/api${route.path}`)?.path).toBe(route.path);
    }
  });

  test("shell routes resolve without an extra /api hop", () => {
    expect(matchApiRoute("get", "/api/health")?.path).toBe("/health");
    expect(matchApiRoute("post", "/api/dev/seed")?.path).toBe("/dev/seed");
    expect(matchApiRoute("get", "/api/classrooms/c_1/events")?.path).toBe("/classrooms/{id}/events");
  });
});

describe("apiRouteResponseSchema", () => {
  test("returns the declared schema for a declared status", () => {
    const join = routeOf("/join", "post");
    const declared = join.responses[0];
    if (declared === undefined) throw new Error("join response missing");
    expect(apiRouteResponseSchema(join, declared.status)).toBe(declared.schema);
    expect(apiRouteResponseSchema(routeOf("/me"), 200)).toBeDefined();
  });

  test("declares every success status of detailed-output routes", () => {
    const createTopic = routeOf("/classrooms/{id}/topics", "post");
    expect(apiRouteResponseSchema(createTopic, 201)).toBeDefined();
    expect(apiRouteResponseSchema(createTopic, 200)).toBeDefined();
    expect(apiRouteResponseSchema(createTopic, 202)).toBeUndefined();
    const finish = routeOf("/activities/{id}/finish", "post");
    expect(apiRouteResponseSchema(finish, 202)).toBeDefined();
    expect(apiRouteResponseSchema(finish, 200)).toBeUndefined();
  });

  test("returns undefined for a declared status without a JSON body", () => {
    expect(apiRouteResponseSchema(routeOf("/auth/logout", "post"), 204)).toBeUndefined();
    expect(apiRouteResponseSchema(routeOf("/avatars/{userId}/{version}"), 200)).toBeUndefined();
    expect(apiRouteResponseSchema(routeOf("/tts", "post"), 200)).toBeUndefined();
  });

  test("falls back to the shared error envelope only for undeclared error statuses", () => {
    expect(apiRouteResponseSchema(routeOf("/join", "post"), 422)).toBe(ApiErrorEnvelopeSchema);
    expect(apiRouteResponseSchema(routeOf("/me"), 500)).toBe(ApiErrorEnvelopeSchema);
    expect(apiRouteResponseSchema(routeOf("/me"), 599)).toBe(ApiErrorEnvelopeSchema);
    expect(apiRouteResponseSchema(routeOf("/join", "post"), 201)).toBeUndefined();
    expect(apiRouteResponseSchema(routeOf("/me"), 302)).toBeUndefined();
  });

  test("the error envelope accepts the shape the server actually answers with", () => {
    expect(ApiErrorEnvelopeSchema.parse({ message: "需要同意使用條款才能進入。", code: "tos_required" })).toEqual({
      message: "需要同意使用條款才能進入。",
      code: "tos_required",
    });
    expect(ApiErrorEnvelopeSchema.safeParse({ code: "tos_required" }).success).toBe(false);
  });

  test("undeclared error statuses keep envelope validation even for unmatched bodies", () => {
    const schema = apiRouteResponseSchema(routeOf("/me"), 500);
    expect(schema?.safeParse({ message: "壞了", code: "internal_error" }).success).toBe(true);
    expect(schema?.safeParse({ message: "壞了", code: "not_a_real_code" }).success).toBe(false);
    expect(schema?.safeParse({ id: "u1" }).success).toBe(false);
  });

  test("declared schemas are zod schemas usable for output parsing", () => {
    const schema = apiRouteResponseSchema(routeOf("/me"), 200);
    expect(schema).toBeDefined();
    expect(schema?.parse({ id: "u1", name: "小明", isAdmin: false, emailVerified: false })).toEqual({
      id: "u1",
      name: "小明",
      isAdmin: false,
      emailVerified: false,
      isAnonymous: false,
    });
    expect(schema?.safeParse({ id: "u1", name: "小明", isAdmin: false }).success).toBe(false);
  });
});

describe("REST_ROUTES coverage", () => {
  interface RouteKey {
    readonly method: string;
    readonly path: string;
  }

  const documentedRoutes = (): RouteKey[] => {
    const raw = readFileSync(resolve(import.meta.dirname, "../specs/openapi.json"), "utf8");
    const doc: { paths: Record<string, Record<string, unknown>> } = JSON.parse(raw);
    const routes: RouteKey[] = [];
    for (const [path, item] of Object.entries(doc.paths)) {
      for (const method of Object.keys(item)) {
        routes.push({ method: method.toLowerCase(), path: path.startsWith("/api/") ? path.slice(4) : path });
      }
    }
    return routes;
  };

  test("REST_ROUTES matches the generated OpenAPI document exactly", () => {
    const served = new Set(REST_ROUTES.map((route) => `${route.method} ${route.path}`));
    const documented = documentedRoutes();
    const missing = documented.filter((route) => !served.has(`${route.method} ${route.path}`));
    const extra = REST_ROUTES.filter(
      (route) => !documented.some((candidate) => candidate.method === route.method && candidate.path === route.path),
    );
    expect(missing).toEqual([]);
    expect(extra).toEqual([]);
  });

  test("route methods are lowercase, paths are rooted and every route declares valid HTTP statuses", () => {
    for (const route of REST_ROUTES) {
      expect(route.method).toBe(route.method.toLowerCase());
      expect(route.path.startsWith("/")).toBe(true);
      expect(route.responses.length).toBeGreaterThan(0);
      for (const response of route.responses) {
        expect(Number.isInteger(response.status)).toBe(true);
        expect(response.status).toBeGreaterThanOrEqual(100);
        expect(response.status).toBeLessThanOrEqual(599);
      }
    }
  });
});
