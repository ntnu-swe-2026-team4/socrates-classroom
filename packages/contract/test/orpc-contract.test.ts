import { isContractProcedure } from "@orpc/contract";
import { describe, expect, it } from "vitest";
import { HTTP_ROUTES } from "../src/http-manifest";
import { appContract, isRestMeta } from "../src/orpc/index";

interface CollectedProcedure {
  readonly path: string;
  readonly method: string;
  readonly routePath: string;
  readonly meta: unknown;
  readonly inputSchema: unknown;
  readonly outputSchema: unknown;
}

function collectProcedures(node: unknown, prefix: readonly string[] = []): CollectedProcedure[] {
  if (isContractProcedure(node)) {
    const def = node["~orpc"];
    return [
      {
        path: prefix.join("."),
        method: (def.route.method ?? "").toUpperCase(),
        routePath: `/api${def.route.path ?? ""}`.replace(/\{([^}]+)\}/g, ":$1"),
        meta: def.meta,
        inputSchema: def.inputSchema,
        outputSchema: def.outputSchema,
      },
    ];
  }
  if (typeof node !== "object" || node === null) return [];
  const out: CollectedProcedure[] = [];
  for (const [key, value] of Object.entries(node)) {
    out.push(...collectProcedures(value, [...prefix, key]));
  }
  return out;
}

function zodDefType(schema: unknown): string | undefined {
  if (typeof schema !== "object" || schema === null) return undefined;
  const def = Reflect.get(schema, "def");
  if (typeof def !== "object" || def === null) return undefined;
  const type = Reflect.get(def, "type");
  return typeof type === "string" ? type : undefined;
}

describe("oRPC appContract invariants", () => {
  const procedures = collectProcedures(appContract);

  it("declares valid RestMeta on every procedure", () => {
    const invalid = procedures.filter((proc) => !isRestMeta(proc.meta)).map((proc) => proc.path);
    expect(invalid).toEqual([]);
  });

  it("forbids z.unknown() and z.any() schemas on every procedure input and output", () => {
    const weak: string[] = [];
    for (const proc of procedures) {
      const inType = zodDefType(proc.inputSchema);
      const outType = zodDefType(proc.outputSchema);
      if (inType === "unknown" || inType === "any") weak.push(`${proc.path}.input (${inType})`);
      if (outType === "unknown" || outType === "any") weak.push(`${proc.path}.output (${outType})`);
    }
    expect(weak).toEqual([]);
  });

  it("matches HTTP_ROUTES auth level for every procedure", () => {
    const manifestByKey = new Map(HTTP_ROUTES.map((route) => [`${route.method.toUpperCase()} ${route.path}`, route]));
    const mismatches: string[] = [];
    for (const proc of procedures) {
      const key = `${proc.method} ${proc.routePath}`;
      const manifest = manifestByKey.get(key);
      if (!manifest) {
        mismatches.push(`${proc.path} (${key}) missing from HTTP_ROUTES`);
        continue;
      }
      if (!isRestMeta(proc.meta) || proc.meta.auth !== manifest.auth) {
        mismatches.push(`${proc.path} (${key}): contract auth != manifest auth (${manifest.auth})`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("has no duplicate HTTP method + path pairs across procedures", () => {
    const keys = procedures.map((proc) => `${proc.method} ${proc.routePath}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("preserves refinements when path params are combined with refined input schemas", () => {
    expect(appContract.calendar.update["~orpc"].inputSchema?.safeParse({ id: "c_1", eventId: "cal_1" }).success).toBe(
      false,
    );
    expect(
      appContract.calendar.create["~orpc"].inputSchema?.safeParse({
        id: "c_1",
        title: "Backwards",
        startsAt: "2026-11-23T10:00:00Z",
        endsAt: "2026-11-23T09:00:00Z",
      }).success,
    ).toBe(false);
    expect(
      appContract.calendar.list["~orpc"].inputSchema?.safeParse({
        id: "c_1",
        from: "2026-11-24T00:00:00Z",
        to: "2026-11-23T00:00:00Z",
      }).success,
    ).toBe(false);
    expect(appContract.teacherKeys.upsert["~orpc"].inputSchema?.safeParse({ provider: "openai" }).success).toBe(false);
    expect(appContract.platform.keys.update["~orpc"].inputSchema?.safeParse({ id: "ak_1" }).success).toBe(false);
  });
});
