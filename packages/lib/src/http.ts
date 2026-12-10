import type { Context, MiddlewareHandler } from "hono";
import type { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { ApiError, type ErrorCode, type Lang, type User } from "@socrates/contract";
import { sha256Hex } from "./crypto";
import type { SessionLookup } from "./session-types";

export type { Session, SessionLookup, SessionStart } from "./session-types";

export interface RequestVars {
  Variables: {
    session: SessionLookup;
    lang: Lang;
  };
}

export function sessionUserOf<E extends RequestVars>(c: Context<E>): User | null {
  const lookup = c.get("session");
  return lookup.kind === "ok" ? lookup.session.user : null;
}

export function sessionVersionOf<E extends RequestVars>(c: Context<E>): number | null {
  const lookup = c.get("session");
  return lookup.kind === "ok" ? lookup.session.version : null;
}

export interface RateLimiterStub {
  allow(limit: number, windowMs: number): Promise<boolean>;
  allowKey(key: string, limit: number, windowMs: number): Promise<boolean>;
  gate(key: string, limit: number, windowMs: number): Promise<KeyedGate>;
  release(key: string, token: number): Promise<void>;
  clear(key: string): Promise<void>;
}

export type KeyedGate = { kind: "allowed"; token: number } | { kind: "blocked" };

export interface RateLimiterBindings {
  RateLimiter: {
    idFromName(name: string): DurableObjectId;
    get(id: DurableObjectId): RateLimiterStub;
  };
}

export interface RateLimitEnv {
  Bindings: RateLimiterBindings;
}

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

export function langOf<E extends RequestVars>(c: Context<E>): Lang {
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

export function rateLimit<E extends RequestVars & RateLimitEnv>(key: string, max: number): MiddlewareHandler<E> {
  return async (c, next) => {
    await enforceIpLimit(c, key, max);
    await next();
  };
}

export function guardUser<E extends RequestVars>(): MiddlewareHandler<E> {
  return async (c, next) => {
    requireUser(c);
    await next();
  };
}

export function guardAdmin<E extends RequestVars>(): MiddlewareHandler<E> {
  return async (c, next) => {
    requireAdmin(c);
    await next();
  };
}

export function requireUser<E extends RequestVars>(c: Context<E>): User {
  const lookup = c.get("session");
  if (lookup.kind === "ok") return lookup.session.user;
  if (lookup.kind === "disabled") fail(403, "account_disabled");
  fail(401, "unauthorized");
}

export function uniqueViolationColumns(error: unknown): Array<[string, string]> {
  const messages: string[] = [];
  if (error instanceof Error) {
    messages.push(error.message);
    if (error.cause instanceof Error) messages.push(error.cause.message);
  }
  for (const message of messages) {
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

export function requireAdmin<E extends RequestVars>(c: Context<E>): User {
  const user = requireUser(c);
  if (!user.isAdmin) fail(403, "forbidden");
  return user;
}

export async function enforceIpLimit<E extends RateLimitEnv>(c: Context<E>, scope: string, limit = 30): Promise<void> {
  const ip = c.req.header("CF-Connecting-IP");
  if (!ip) return;
  if (!(await allowIp(c, ip, scope, limit))) fail(429, "rate_limited");
}

export async function enforceIpLimitByHeader(
  limiter: RateLimiterBindings,
  ip: string | undefined,
  scope: string,
  limit = 30,
): Promise<void> {
  if (!ip) return;
  if (!(await allowIpByEnv(limiter, ip, scope, limit))) fail(429, "rate_limited");
}

export function enforceUserLimit<E extends RequestVars & RateLimitEnv>(
  key: string,
  limit: number,
): MiddlewareHandler<E> {
  return async (c, next) => {
    if (!(await allowUser(c, requireUser(c).id, key, limit))) fail(429, "rate_limited");
    await next();
  };
}

export async function enforceUserLimitById(
  limiter: RateLimiterBindings,
  userId: string,
  scope: string,
  limit: number,
): Promise<void> {
  if (!(await allowUserByEnv(limiter, userId, scope, limit))) fail(429, "rate_limited");
}

const RATE_LIMIT_WINDOW_MS = 60_000;

function unavailable(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Limiter unavailability must fail open rather than block legitimate
 * traffic; a deliberate `ApiError` (e.g. the 429 raised by a gate) is never
 * swallowed. */
async function failOpen<T>(what: string, action: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.warn(`[rate-limit] unavailable, ${what}`, unavailable(error));
    return fallback;
  }
}

async function allowIp<E extends RateLimitEnv>(
  c: Context<E>,
  ip: string,
  scope: string,
  limit: number,
): Promise<boolean> {
  return allowIpByEnv(c.env, ip, scope, limit);
}

async function allowIpByEnv(bindings: RateLimiterBindings, ip: string, scope: string, limit: number): Promise<boolean> {
  return failOpen(
    "allowing request",
    async () => {
      const stub = bindings.RateLimiter.get(bindings.RateLimiter.idFromName(`${scope}:${ip}`));
      return await stub.allow(limit, RATE_LIMIT_WINDOW_MS);
    },
    true,
  );
}

async function allowUser<E extends RequestVars & RateLimitEnv>(
  c: Context<E>,
  userId: string,
  scope: string,
  limit: number,
): Promise<boolean> {
  return allowUserByEnv(c.env, userId, scope, limit);
}

async function allowUserByEnv(
  bindings: RateLimiterBindings,
  userId: string,
  scope: string,
  limit: number,
): Promise<boolean> {
  return failOpen(
    "allowing request",
    async () => {
      const { key, limiter } = await identifierTargetByEnv(bindings, scope, userId);
      return await limiter.allowKey(key, limit, RATE_LIMIT_WINDOW_MS);
    },
    true,
  );
}

async function identifierTarget<E extends RateLimitEnv>(c: Context<E>, scope: string, identifier: string) {
  return identifierTargetByEnv(c.env, scope, identifier);
}

async function identifierTargetByEnv(bindings: RateLimiterBindings, scope: string, identifier: string) {
  const key = await sha256Hex(identifier.toLowerCase());
  const shard = key.slice(0, 2);
  return {
    key,
    limiter: bindings.RateLimiter.get(bindings.RateLimiter.idFromName(`${scope}:${shard}`)),
  };
}

export interface IdentifierAttempt {
  limiter: RateLimiterStub;
  key: string;
  token: number;
}

/** Gates one identifier-scoped attempt atomically: the gate decision and the
 * hit reservation are a single RateLimiter operation. Returns the reserved
 * attempt, or null when the limiter is unavailable (fail-open) and there is
 * nothing to settle. Callers keep the reservation for outcomes that must
 * count (failed login) and discard it via `discardIdentifierAttempt` for
 * outcomes that must not. */
export async function gateIdentifier<E extends RateLimitEnv>(
  c: Context<E>,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<IdentifierAttempt | null> {
  try {
    const { key, limiter } = await identifierTarget(c, scope, identifier);
    const gate = await limiter.gate(key, limit, windowMs);
    if (gate.kind === "blocked") fail(429, "rate_limited");
    return { limiter, key, token: gate.token };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.warn("[rate-limit] unavailable, allowing request", unavailable(error));
    return null;
  }
}

export async function discardIdentifierAttempt(attempt: IdentifierAttempt | null): Promise<void> {
  if (!attempt) return;
  try {
    await attempt.limiter.release(attempt.key, attempt.token);
  } catch (error) {
    console.warn("[rate-limit] unavailable, skipping discard", unavailable(error));
  }
}

/** How a gated attempt settles its reservation: `count_failure` keeps it (the
 * attempt counts toward the lockout), `release` withdraws it, `clear` wipes
 * the whole key (the attempt succeeded and resets prior failures). */
export type GateOutcome = "count_failure" | "release" | "clear";

/** A gated attempt's verdict. Failure outcomes carry the response to fail with
 * after the reservation is settled; the `clear` outcome carries the success
 * value. Every exit path of the attempt MUST be one of these — that is what
 * makes an unsettled reservation unrepresentable. */
export type GateVerdict<T> =
  | { outcome: "count_failure" | "release"; failWith: { status: FailStatus; code: ErrorCode } }
  | { outcome: "clear"; value: T };

async function settleIdentifierGate<E extends RateLimitEnv>(
  c: Context<E>,
  scope: string,
  identifier: string,
  reserved: IdentifierAttempt | null,
  outcome: GateOutcome,
): Promise<void> {
  if (outcome === "release" && reserved) await discardIdentifierAttempt(reserved);
  if (outcome === "clear") await clearIdentifierLimit(c, scope, identifier);
}

/** Runs `attempt` inside a settled gate: reserves one identifier-scoped hit up
 * front (failing 429 when blocked), requires the attempt to return an explicit
 * `GateVerdict`, and settles the reservation before returning or rethrowing —
 * a caller structurally cannot forget to settle. Exit-path defaults:
 * `count_failure`/`release`/`clear` verdicts settle as declared, then failure
 * verdicts fail with their carried response; an `ApiError` escaping the
 * attempt counts as the attempt's failure (the reservation stays); any
 * unexpected exception releases the reservation (fail-open — an internal
 * error must not push a user toward lockout) and rethrows. */
export async function withIdentifierGate<E extends RateLimitEnv, T>(
  c: Context<E>,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
  attempt: () => Promise<GateVerdict<T>>,
): Promise<T> {
  const reserved = await gateIdentifier(c, scope, identifier, limit, windowMs);
  let settled = false;
  const settle = async (outcome: GateOutcome): Promise<void> => {
    if (settled) return;
    settled = true;
    await settleIdentifierGate(c, scope, identifier, reserved, outcome);
  };
  try {
    const verdict = await attempt();
    await settle(verdict.outcome);
    if (verdict.outcome === "clear") return verdict.value;
    fail(verdict.failWith.status, verdict.failWith.code);
  } catch (error) {
    await settle(error instanceof ApiError ? "count_failure" : "release");
    throw error;
  }
}

export async function allowIdentifier<E extends RateLimitEnv>(
  c: Context<E>,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  return failOpen(
    "allowing request",
    async () => {
      const { key, limiter } = await identifierTarget(c, scope, identifier);
      return await limiter.allowKey(key, limit, windowMs);
    },
    true,
  );
}

export async function clearIdentifierLimit<E extends RateLimitEnv>(
  c: Context<E>,
  scope: string,
  identifier: string,
): Promise<void> {
  try {
    const { key, limiter } = await identifierTarget(c, scope, identifier);
    await limiter.clear(key);
  } catch (error) {
    console.warn("[rate-limit] unavailable, skipping clear", unavailable(error));
  }
}

/**
 * One guarded attempt under a per-identifier failure limit, with the classic
 * callback contract (`isFailure` decides which throws count) expressed over
 * `withIdentifierGate`, so check and record are a single atomic RateLimiter
 * operation and every exit path settles through the gate. The guarded
 * callback comes first and the limiter config last, so the attempt reads as
 * the subject of the call. A failing `ApiError` is rethrown as-is (counted by
 * the gate); any other exit withdraws the reservation without touching prior
 * failures, and success clears the count.
 */
export async function failLimited<E extends RateLimitEnv, T>(
  c: Context<E>,
  attempt: () => Promise<T>,
  isFailure: (error: unknown) => boolean,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<T> {
  return withIdentifierGate(c, scope, identifier, limit, windowMs, async (): Promise<GateVerdict<T>> => {
    try {
      return { outcome: "clear", value: await attempt() };
    } catch (error) {
      if (error instanceof ApiError) {
        const status = httpStatusOf(error.status);
        if (status !== undefined && !isFailure(error)) {
          return { outcome: "release", failWith: { status, code: error.code } };
        }
      }
      throw error;
    }
  });
}
