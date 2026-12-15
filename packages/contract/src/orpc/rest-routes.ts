import { isContractProcedure } from "@orpc/contract";
import { z } from "zod";
import { ApiErrorEnvelopeSchema, DevSeedResultSchema, HealthSchema } from "../http-schemas";
import { appContract } from "./app";

export interface RestRouteResponse {
  readonly status: number;
  readonly schema: z.ZodType | undefined;
}

export interface RestRoute {
  readonly method: string;
  readonly path: string;
  readonly responses: readonly RestRouteResponse[];
}

function zodDefValue(schema: unknown, key: string): unknown {
  if (!(schema instanceof z.ZodType)) return undefined;
  const internals = Reflect.get(schema, "_zod");
  const def = internals instanceof Object ? Reflect.get(internals, "def") : undefined;
  return def instanceof Object ? Reflect.get(def, key) : undefined;
}

function defTypeOf(schema: unknown): string | undefined {
  const type = zodDefValue(schema, "type");
  return typeof type === "string" ? type : undefined;
}

function isNoJsonSchema(schema: z.ZodType): boolean {
  const type = defTypeOf(schema);
  if (type === "void" || type === "undefined") return true;
  return type === "custom" && schema.safeParse(new ReadableStream()).success;
}

function literalStatusOf(schema: unknown): number | undefined {
  if (defTypeOf(schema) !== "literal") return undefined;
  const values = zodDefValue(schema, "values");
  const value = Array.isArray(values) ? values[0] : undefined;
  return typeof value === "number" ? value : undefined;
}

function detailedResponses(output: z.ZodType, successStatus: number): RestRouteResponse[] {
  const options = Reflect.get(output, "options");
  const variants = Array.isArray(options) ? options : [output];
  const responses: RestRouteResponse[] = [];
  for (const variant of variants) {
    if (!(variant instanceof z.ZodType)) continue;
    const shape = Reflect.get(variant, "shape");
    if (!(shape instanceof Object)) continue;
    const body = Reflect.get(shape, "body");
    const status = literalStatusOf(Reflect.get(shape, "status")) ?? successStatus;
    responses.push({
      status,
      schema: body instanceof z.ZodType && !isNoJsonSchema(body) ? body : undefined,
    });
  }
  return responses.length > 0 ? responses : [{ status: successStatus, schema: undefined }];
}

function responsesOf(
  outputSchema: unknown,
  route: { outputStructure?: unknown; successStatus?: unknown },
): RestRouteResponse[] {
  const successStatus = typeof route.successStatus === "number" ? route.successStatus : 200;
  if (!(outputSchema instanceof z.ZodType)) return [{ status: successStatus, schema: undefined }];
  if (route.outputStructure === "detailed") return detailedResponses(outputSchema, successStatus);
  return [{ status: successStatus, schema: isNoJsonSchema(outputSchema) ? undefined : outputSchema }];
}

function collectRoutes(node: unknown, into: RestRoute[]): void {
  if (isContractProcedure(node)) {
    const def = Reflect.get(node, "~orpc");
    if (!(def instanceof Object)) return;
    const route = Reflect.get(def, "route");
    if (!(route instanceof Object)) return;
    const method = Reflect.get(route, "method");
    const path = Reflect.get(route, "path");
    if (typeof method !== "string" || typeof path !== "string") return;
    into.push({
      method: method.toLowerCase(),
      path,
      responses: responsesOf(Reflect.get(def, "outputSchema"), route),
    });
    return;
  }
  if (typeof node !== "object" || node === null) return;
  for (const child of Object.values(node)) collectRoutes(child, into);
}

const SHELL_HEALTH: RestRoute = {
  method: "get",
  path: "/health",
  responses: [{ status: 200, schema: HealthSchema }],
};

const SHELL_SEED: RestRoute = {
  method: "post",
  path: "/dev/seed",
  responses: [{ status: 200, schema: DevSeedResultSchema }],
};

const SHELL_OAUTH_START: RestRoute = {
  method: "get",
  path: "/auth/oauth/{provider}/start",
  responses: [{ status: 302, schema: undefined }],
};

const SHELL_OAUTH_CALLBACK: RestRoute = {
  method: "get",
  path: "/auth/oauth/{provider}/callback",
  responses: [{ status: 302, schema: undefined }],
};

const SHELL_WS_EVENTS: RestRoute = {
  method: "get",
  path: "/classrooms/{id}/events",
  responses: [{ status: 101, schema: undefined }],
};

export const REST_ROUTES: readonly RestRoute[] = (() => {
  const routes: RestRoute[] = [];
  collectRoutes(appContract, routes);
  routes.push(SHELL_HEALTH, SHELL_SEED, SHELL_OAUTH_START, SHELL_OAUTH_CALLBACK, SHELL_WS_EVENTS);
  return routes;
})();

const segmentsOf = (path: string): readonly string[] => {
  const query = path.indexOf("?");
  const pathname = query === -1 ? path : path.slice(0, query);
  const stripped = pathname.startsWith("/api/") || pathname === "/api" ? pathname.slice(4) : pathname;
  return stripped.split("/").filter((segment) => segment.length > 0);
};

export function matchApiRoute(method: string, path: string): RestRoute | undefined {
  const wanted = method.toLowerCase();
  const actual = segmentsOf(path);
  let best: RestRoute | undefined;
  let bestParams = Number.POSITIVE_INFINITY;
  for (const route of REST_ROUTES) {
    if (route.method !== wanted) continue;
    const pattern = segmentsOf(route.path);
    if (pattern.length !== actual.length) continue;
    let params = 0;
    let matched = true;
    for (let index = 0; index < pattern.length; index += 1) {
      const segment = pattern[index];
      if (segment === undefined) {
        matched = false;
        break;
      }
      if (segment.startsWith("{") && segment.endsWith("}")) {
        const actualSegment = actual[index];
        if (actualSegment === undefined || actualSegment.length === 0) {
          matched = false;
          break;
        }
        params += 1;
      } else if (segment !== actual[index]) {
        matched = false;
        break;
      }
    }
    if (matched && params < bestParams) {
      best = route;
      bestParams = params;
      if (params === 0) return best;
    }
  }
  return best;
}

export function apiRouteResponseSchema(route: RestRoute, status: number): z.ZodType | undefined {
  const declared = route.responses.find((response) => response.status === status);
  if (declared) return declared.schema;
  return ApiErrorEnvelopeSchema;
}
