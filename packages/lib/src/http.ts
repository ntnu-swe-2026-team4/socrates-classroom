import { ApiError, LANGUAGES, type ErrorCode, type Lang, type RateLimitPolicy } from "@socrates/contract";
import { sha256Hex } from "./crypto";
export type { Session, SessionLookup, SessionStart } from "./session-types";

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

export function newId(prefix = ""): string {
  return prefix + crypto.randomUUID().replaceAll("-", "");
}

const LOCALE_PREFIXES = [...LANGUAGES]
  .sort((a, b) => b.locale.length - a.locale.length)
  .map(({ lang, locale }) => [locale.toLowerCase(), lang] as const);

const LANG_PREFIXES = LANGUAGES.map(({ lang }) => [lang.toLowerCase(), lang] as const);

export function nowIso(): string {
  return new Date().toISOString();
}

const QVALUE = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;

function parseLanguageRanges(header: string): Array<{ tag: string; q: number }> {
  return header.split(",").flatMap((range) => {
    const [rawTag, ...params] = range.split(";");
    const tag = (rawTag ?? "").trim().toLowerCase();
    if (tag.length === 0) return [];
    const weight = params
      .map((param) => param.trim().toLowerCase())
      .find((param) => param.startsWith("q="))
      ?.slice(2);
    if (weight !== undefined && !QVALUE.test(weight)) return [];
    const q = weight === undefined ? 1 : Number.parseFloat(weight);
    return [{ tag, q }];
  });
}

function langOfTag(tag: string): Lang | null {
  for (const [prefix, lang] of LOCALE_PREFIXES) {
    if (tag === prefix || tag.startsWith(`${prefix}-`)) return lang;
  }
  for (const [prefix, lang] of LANG_PREFIXES) {
    if (tag === prefix || tag.startsWith(`${prefix}-`)) return lang;
  }
  return null;
}

export function normalizeLang(header: string | undefined): Lang {
  if (!header) return "zh";
  let best: { lang: Lang; q: number } | null = null;
  for (const { tag, q } of parseLanguageRanges(header)) {
    if (q <= 0) continue;
    const lang = langOfTag(tag);
    if (lang === null) continue;
    if (best === null || q > best.q) best = { lang, q };
  }
  return best?.lang ?? "zh";
}

export const FAIL_STATUSES = [400, 401, 403, 404, 409, 410, 422, 429, 500, 502] as const;
export type FailStatus = (typeof FAIL_STATUSES)[number];

export function httpStatusOf(status: number): FailStatus | undefined {
  return FAIL_STATUSES.find((candidate) => candidate === status);
}

export function fail(status: FailStatus, code: ErrorCode, vars: Record<string, string | number> = {}): never {
  throw new ApiError(status, code, vars);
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

const RATE_LIMIT_WINDOW_MS = 60_000;

function unavailable(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function failOpen<T>(what: string, action: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.warn(`[rate-limit] unavailable, ${what}`, unavailable(error));
    return fallback;
  }
}

export async function enforceUserLimitById(
  limiter: RateLimiterBindings,
  userId: string,
  scope: string,
  limit: number,
): Promise<void> {
  if (!(await allowUserByEnv(limiter, userId, scope, limit))) fail(429, "rate_limited");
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

export async function enforceIpLimitByHeader(
  limiter: RateLimiterBindings,
  ip: string | undefined,
  scope: string,
  limit = 30,
): Promise<void> {
  if (!ip) return;
  if (!(await allowIpByEnv(limiter, ip, scope, limit))) fail(429, "rate_limited");
}

export type CallerIdentifierResolver = () => Promise<string | undefined>;

type NonCallerPolicy = Exclude<RateLimitPolicy, { readonly kind: "perCaller" }>;

export function enforceRestRateLimit(
  limiter: RateLimiterBindings,
  principal: { kind: string; user?: { id: string } },
  connectingIp: string | undefined,
  policy: RateLimitPolicy,
  resolveCallerIdentifier: CallerIdentifierResolver,
): Promise<void>;
export function enforceRestRateLimit(
  limiter: RateLimiterBindings,
  principal: { kind: string; user?: { id: string } },
  connectingIp: string | undefined,
  policy: NonCallerPolicy,
  resolveCallerIdentifier?: CallerIdentifierResolver,
): Promise<void>;
export async function enforceRestRateLimit(
  limiter: RateLimiterBindings,
  principal: { kind: string; user?: { id: string } },
  connectingIp: string | undefined,
  policy: RateLimitPolicy,
  resolveCallerIdentifier?: CallerIdentifierResolver,
): Promise<void> {
  if (policy.kind === "none") return;
  if (policy.kind === "perIp") {
    await enforceIpLimitByHeader(limiter, connectingIp, policy.name, policy.limit);
    return;
  }
  if (policy.kind === "perCaller") {
    if (!resolveCallerIdentifier) {
      throw new Error(`perCaller rate limit "${policy.name}" was enforced without a caller identifier resolver`);
    }
    const identifier = await resolveCallerIdentifier();
    if (!identifier) return;
    if (!(await allowIdentifierByEnv(limiter, policy.name, identifier, policy.limit, RATE_LIMIT_WINDOW_MS)))
      fail(429, "rate_limited");
    return;
  }
  if (principal.kind !== "ok" || !principal.user) return;
  await enforceUserLimitById(limiter, principal.user.id, policy.name, policy.limit);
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

export async function gateIdentifierByEnv(
  bindings: RateLimiterBindings,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<IdentifierAttempt | null> {
  try {
    const { key, limiter } = await identifierTargetByEnv(bindings, scope, identifier);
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

export type GateOutcome = "count_failure" | "release" | "clear";

export type GateVerdict<T> =
  | { outcome: "count_failure" | "release"; failWith: { status: FailStatus; code: ErrorCode } }
  | { outcome: "clear"; value: T };

async function settleIdentifierGate(
  bindings: RateLimiterBindings,
  scope: string,
  identifier: string,
  reserved: IdentifierAttempt | null,
  outcome: GateOutcome,
): Promise<void> {
  if (outcome === "release" && reserved) await discardIdentifierAttempt(reserved);
  if (outcome === "clear") await clearIdentifierLimitByEnv(bindings, scope, identifier);
}

export async function withIdentifierGateByEnv<T>(
  bindings: RateLimiterBindings,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
  attempt: () => Promise<GateVerdict<T>>,
): Promise<T> {
  const reserved = await gateIdentifierByEnv(bindings, scope, identifier, limit, windowMs);
  let settled = false;
  const settle = async (outcome: GateOutcome): Promise<void> => {
    if (settled) return;
    settled = true;
    await settleIdentifierGate(bindings, scope, identifier, reserved, outcome);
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

export async function allowIdentifierByEnv(
  bindings: RateLimiterBindings,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  return failOpen(
    "allowing request",
    async () => {
      const { key, limiter } = await identifierTargetByEnv(bindings, scope, identifier);
      return await limiter.allowKey(key, limit, windowMs);
    },
    true,
  );
}

export async function clearIdentifierLimitByEnv(
  bindings: RateLimiterBindings,
  scope: string,
  identifier: string,
): Promise<void> {
  try {
    const { key, limiter } = await identifierTargetByEnv(bindings, scope, identifier);
    await limiter.clear(key);
  } catch (error) {
    console.warn("[rate-limit] unavailable, skipping clear", unavailable(error));
  }
}

export async function failLimitedByEnv<T>(
  bindings: RateLimiterBindings,
  attempt: () => Promise<T>,
  isFailure: (error: unknown) => boolean,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
): Promise<T> {
  return withIdentifierGateByEnv(bindings, scope, identifier, limit, windowMs, async (): Promise<GateVerdict<T>> => {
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
