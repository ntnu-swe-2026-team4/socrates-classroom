import type { Context, MiddlewareHandler } from "hono";
import type { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { ApiError, type ErrorCode, type Lang, type User } from "@socrates/shared";
import type { Env } from "../env";

export interface AppEnv {
  Bindings: Env;
  Variables: {
    user: User | null;
    lang: Lang;
    sessionIssue: "stale" | "disabled" | null;
    sessionVersion: number | null;
  };
}

export type Ctx = Context<AppEnv>;

export function newId(prefix = ""): string {
  return prefix + crypto.randomUUID().replaceAll("-", "");
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function normalizeLang(header: string | undefined): Lang {
  const first = (header ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  if (first.startsWith("zh")) return "zh";
  if (first.startsWith("en")) return "en";
  if (first.startsWith("es")) return "es";
  return "zh";
}

export function langOf(c: Ctx): Lang {
  return c.get("lang");
}

export const FAIL_STATUSES = [400, 401, 403, 404, 409, 410, 422, 429, 500, 502] as const;
export type FailStatus = (typeof FAIL_STATUSES)[number];

export function httpStatusOf(status: number): FailStatus | undefined {
  return FAIL_STATUSES.find((candidate) => candidate === status);
}

export function fail(status: FailStatus, code: ErrorCode, vars: Record<string, string | number> = {}): never {
  throw new ApiError(status, code, vars);
}

export function validateJson<S extends z.ZodType>(schema: S) {
  return zValidator("json", schema, (result) => {
    if (!result.success) fail(422, "validation");
  });
}

export function validateQuery<S extends z.ZodType>(schema: S) {
  return zValidator("query", schema, (result) => {
    if (!result.success) fail(422, "validation");
  });
}

export function rateLimit(key: string, max: number): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    await enforceIpLimit(c, key, max);
    await next();
  };
}

export function guardUser(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    requireUser(c);
    await next();
  };
}

export function guardAdmin(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    requireAdmin(c);
    await next();
  };
}

export function requireUser(c: Ctx): User {
  const user = c.get("user");
  if (user) return user;
  if (c.get("sessionIssue") === "disabled") fail(403, "account_disabled");
  fail(401, "unauthorized");
}

export function uniqueViolationColumns(error: unknown): Array<[string, string]> {
  const messages: string[] = [];
  if (error instanceof Error) {
    messages.push(error.message);
    if (error.cause instanceof Error) messages.push(error.cause.message);
  }
  for (const message of messages) {
    // Miniflare/D1 envelopes the raw SQLite message: `D1_ERROR: UNIQUE constraint failed: t.c, t.c2: SQLITE_CONSTRAINT (extended: …)`
    const normalized = message.replace(/^D1_ERROR:\s*/, "");
    const match = normalized.match(/^UNIQUE constraint failed: (.+?)(?:: SQLITE_CONSTRAINT\b.*)?$/);
    const captured = match?.[1];
    if (captured === undefined) continue;
    return captured
      .split(",")
      .map((pair) => pair.trim().split("."))
      .filter((parts): parts is [string, string] => parts.length === 2);
  }
  return [];
}

export function requireAdmin(c: Ctx): User {
  const user = requireUser(c);
  if (!user.isAdmin) fail(403, "forbidden");
  return user;
}

export async function enforceIpLimit(c: Ctx, scope: string, limit = 30): Promise<void> {
  const ip = c.req.header("CF-Connecting-IP");
  if (!ip) return;
  if (!(await allowIp(c, ip, scope, limit))) fail(429, "rate_limited");
}

const RATE_LIMIT_WINDOW_MS = 60_000;

async function allowIp(c: Ctx, ip: string, scope: string, limit: number): Promise<boolean> {
  try {
    const limiter = c.env.RateLimiter.get(c.env.RateLimiter.idFromName(`${scope}:${ip}`));
    return await limiter.allow(limit, RATE_LIMIT_WINDOW_MS);
  } catch (error) {
    console.warn("[rate-limit] unavailable, allowing request", error instanceof Error ? error.message : error);
    return true;
  }
}

const textEncoder = new TextEncoder();

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", textEncoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function identifierTarget(c: Ctx, scope: string, identifier: string) {
  const key = await sha256Hex(identifier.toLowerCase());
  const shard = key.slice(0, 2);
  return {
    key,
    limiter: c.env.RateLimiter.get(c.env.RateLimiter.idFromName(`${scope}:${shard}`)),
  };
}

export async function enforceIdentifierLimit(
  c: Ctx,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<void> {
  let allowed = true;
  try {
    const { key, limiter } = await identifierTarget(c, scope, identifier);
    allowed = await limiter.check(key, limit, windowMs);
  } catch (error) {
    console.warn("[rate-limit] unavailable, allowing request", error instanceof Error ? error.message : error);
  }
  if (!allowed) fail(429, "rate_limited");
}

export async function recordIdentifierHit(c: Ctx, scope: string, identifier: string, windowMs: number): Promise<void> {
  try {
    const { key, limiter } = await identifierTarget(c, scope, identifier);
    await limiter.record(key, windowMs);
  } catch (error) {
    console.warn("[rate-limit] unavailable, skipping record", error instanceof Error ? error.message : error);
  }
}

export async function allowIdentifier(
  c: Ctx,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  try {
    const { key, limiter } = await identifierTarget(c, scope, identifier);
    return await limiter.allowKey(key, limit, windowMs);
  } catch (error) {
    console.warn("[rate-limit] unavailable, allowing request", error instanceof Error ? error.message : error);
    return true;
  }
}

export async function clearIdentifierLimit(c: Ctx, scope: string, identifier: string): Promise<void> {
  try {
    const { key, limiter } = await identifierTarget(c, scope, identifier);
    await limiter.clear(key);
  } catch (error) {
    console.warn("[rate-limit] unavailable, skipping clear", error instanceof Error ? error.message : error);
  }
}
