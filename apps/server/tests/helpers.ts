import { env } from "cloudflare:workers";
import { expect } from "vitest";
import worker from "../src/index";
import { applyImmutable } from "@earendil-works/chord/delta";
import {
  ROOT_CONVERSATION_ID,
  type EntryRecord,
  type ConversationView,
  type PromptSection,
} from "@earendil-works/pi-durable";
import { conversationIdOf, entryIdOf } from "@socrates/dialogue/ws/protocol";
import {
  ACTIVITY_MODES,
  type ActivityMode,
  type Lang,
  ThinkingIndicatorsSchema,
  type ThinkingIndicators,
} from "@socrates/contract";
import { SUBMIT_STUDENT_INDICATORS } from "@socrates/classroom/extensions/report-submit";
import type { Env } from "../src/env";
import type { Ai } from "@cloudflare/workers-types";
import type { ToolExecutionResult, ToolRegistration } from "@earendil-works/pi-durable";
import { b64url } from "@socrates/lib/crypto";
import { sealAccountToken, type AccountTokenPurpose } from "@socrates/lib/session";
import { run } from "@socrates/lib/d1";
import { resetReport } from "@socrates/classroom/report-store";
import type { ClassroomEnv } from "@socrates/classroom/env";
import { parseServerMessage } from "@socrates/dialogue/ws/protocol";
import type { ServerMessage } from "@socrates/contract";
import type { ToolResultMessage } from "@earendil-works/pi-ai";
import type { Harness } from "@earendil-works/pi-durable";
import type { Registry } from "@earendil-works/pi-durable";
import type { ReportRunner } from "@socrates/classroom/report-runner";

export function frames(socket: WebSocket): {
  list: ServerMessage[];
  until: (check: (frames: ServerMessage[]) => boolean) => Promise<void>;
} {
  const list: ServerMessage[] = [];
  const waiters: Array<() => void> = [];
  socket.addEventListener("message", (event) => {
    if (typeof event.data !== "string") return;
    const frame = parseServerMessage(event.data);
    if (frame === null) return;
    list.push(frame);
    for (const waiter of waiters.splice(0)) waiter();
  });
  socket.addEventListener("close", () => {
    for (const waiter of waiters.splice(0)) waiter();
  });
  return {
    list,
    until: async (check) => {
      for (let i = 0; i < 500 && !check(list); i++) {
        await new Promise<void>((resolve) => waiters.push(resolve));
      }
      expect(check(list)).toBe(true);
    },
  };
}

export function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? Reflect.get(value, key) : undefined;
}

export function str(value: unknown, key: string): string {
  const found = field(value, key);
  if (typeof found !== "string") throw new Error(`expected string field: ${key}`);
  return found;
}

export function optStr(value: unknown, key: string): string | null {
  const found = field(value, key);
  if (found === undefined || found === null) return null;
  if (typeof found !== "string") throw new Error(`expected string or null field: ${key}`);
  return found;
}

export function num(value: unknown, key: string): number {
  const found = field(value, key);
  if (typeof found !== "number") throw new Error(`expected number field: ${key}`);
  return found;
}

export function optNum(value: unknown, key: string): number | null {
  const found = field(value, key);
  if (found === undefined || found === null) return null;
  if (typeof found !== "number") throw new Error(`expected number or null field: ${key}`);
  return found;
}

export function bool(value: unknown, key: string): boolean {
  const found = field(value, key);
  if (typeof found !== "boolean") throw new Error(`expected boolean field: ${key}`);
  return found;
}

export function rows(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error("expected a JSON array");
  return value;
}

export function must<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`fixture missing: ${what}`);
  return value;
}

export function assistantText(view: ConversationView): string {
  return view.entries
    .flatMap((entry) => entry.model ?? [])
    .filter((message) => message.role === "assistant")
    .flatMap((message) => message.content)
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}

export function latestView(list: ServerMessage[]): ConversationView | undefined {
  let view: ConversationView | undefined;
  for (const frame of list) {
    if (frame.type === "view") view = frame.view;
    if (frame.type === "ops" && view) view = applyImmutable(view, frame.ops);
  }
  return view;
}

export function latestAssistantText(list: ServerMessage[]): string {
  const view = latestView(list);
  return view ? assistantText(view) : "";
}

// The worker entry's fetch signature (env injected by the vitest pool) behind
// one cast for every test-side harness.
export function workerFetch(
  env: unknown,
  request: Request,
  onWait?: (promise: Promise<unknown>) => void,
): Promise<Response> {
  return (worker as unknown as { fetch(req: Request, env: unknown, ctx: unknown): Promise<Response> }).fetch(
    request,
    env,
    {
      waitUntil: (promise: Promise<unknown>) => {
        onWait?.(promise);
      },
    },
  );
}

export async function call(path: string, init: RequestInit = {}): Promise<Response> {
  return workerFetch(env, new Request(`http://worker.test${path}`, init));
}

/**
 * Test-side stand-in for the agents SDK router: /agents/* requests go through
 * the real worker entry, so the edge principal hook runs exactly as in
 * production and a direct-DO call can never bypass the auth boundary.
 */
export function routeAgentRequest(request: Request, env: Env): Promise<Response> {
  return workerFetch(env, request);
}

/** WebSocket upgrade through the real worker entry, so the edge auth boundary is exercised. */
export async function agentUpgrade(
  path: string,
  cookie?: string,
  extraHeaders: Record<string, string> = {},
): Promise<Response> {
  return workerFetch(
    env,
    new Request(`http://worker.test${path}`, {
      headers: {
        Upgrade: "websocket",
        Origin: "http://worker.test",
        ...(cookie ? { Cookie: cookie } : {}),
        ...extraHeaders,
      },
    }),
  );
}

export async function upgradedWebSocket(response: Response, label: string): Promise<WebSocket> {
  expect(response.status).toBe(101);
  const socket = must(response.webSocket, label);
  socket.accept();
  return socket;
}

export async function closeCodeOf(socket: WebSocket, withinMs = 8_000): Promise<number | null> {
  return new Promise<number | null>((resolve) => {
    const bail = setTimeout(() => resolve(null), withinMs);
    socket.addEventListener(
      "close",
      (event) => {
        clearTimeout(bail);
        resolve(event.code);
      },
      { once: true },
    );
  });
}

export function scopedEnv(overrides: Record<string, unknown>): Env {
  return Object.create(env as object, Object.getOwnPropertyDescriptors(overrides)) as Env;
}

export async function callWith(overrides: Partial<Env>, path: string, init: RequestInit = {}): Promise<Response> {
  return workerFetch(scopedEnv(overrides), new Request(`http://worker.test${path}`, init));
}

export function cookieOf(res: Response): string {
  return (res.headers.getSetCookie?.()[0] ?? "").split(";")[0] ?? "";
}

export async function joinGuest(
  code: string,
  name: string,
): Promise<{ cookie: string; participantId: string; activityId: string }> {
  const res = await call("/api/join", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, name, tosAccepted: true }),
  });
  expect(res.status).toBe(200);
  const body = await res.json();
  return {
    cookie: cookieOf(res),
    participantId: str(body, "participantId"),
    activityId: str(body, "activityId"),
  };
}

/** Tests exercise data routes, so fixture accounts skip the verification gate (#437). */
export async function verifyUserEmail(userId: string): Promise<void> {
  await run(env.DB, "UPDATE users SET email_verified_at = $at WHERE id = $id AND email_verified_at IS NULL", {
    id: userId,
    at: new Date().toISOString(),
  });
}

export async function registerStudent(
  code: string,
  name: string,
): Promise<{ cookie: string; userId: string; email: string }> {
  const email = `student-${crypto.randomUUID()}@socrates.tw`;
  const res = await call("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, name, email, password: "student-pass-1", tosAccepted: true }),
  });
  expect(res.status).toBe(200);
  const userId = str(await res.json(), "id");
  await verifyUserEmail(userId);
  return { cookie: cookieOf(res), userId, email };
}

export async function participantIdOf(activityId: string, cookie: string): Promise<string> {
  const res = await call(`/api/activities/${activityId}`, { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  return str(await res.json(), "participantId");
}

export interface StartedActivity {
  classroomId: string;
  code: string;
  activityId: string;
  mode: ActivityMode;
}

function parseActivityMode(value: string): ActivityMode {
  const mode = ACTIVITY_MODES.find((candidate) => candidate === value);
  return must(mode, `activity mode: ${value}`);
}

export async function createClassroom(
  cookie: string,
  name: string,
): Promise<{ classroomId: string; code: string; url: string }> {
  const res = await call("/api/classrooms", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ name }),
  });
  expect(res.status).toBe(201);
  const created = await res.json();
  return { classroomId: str(created, "classroomId"), code: str(created, "code"), url: str(created, "url") };
}

export async function systemTopicId(cookie: string): Promise<string> {
  const res = await call("/api/topics", { headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  const topics = rows(await res.json());
  expect(topics.length).toBeGreaterThan(0);
  return str(topics[0], "id");
}

export async function startActivity(
  cookie: string,
  classroomId: string,
  topicId: string,
  mode: "live" | "test" = "live",
): Promise<StartedActivity> {
  const res = await call(`/api/classrooms/${classroomId}/activities`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ topicId, mode }),
  });
  expect(res.status).toBe(201);
  const started = await res.json();
  return {
    classroomId: str(started, "classroomId"),
    code: str(started, "code"),
    activityId: str(started, "activityId"),
    mode: parseActivityMode(str(started, "mode")),
  };
}

export async function classroomWithActivity(
  cookie: string,
  name: string,
  topicId?: string,
  mode: "live" | "test" = "live",
): Promise<StartedActivity> {
  const classroom = await createClassroom(cookie, name);
  const topic = topicId ?? (await systemTopicId(cookie));
  const started = await startActivity(cookie, classroom.classroomId, topic, mode);
  return { ...started, code: classroom.code };
}

export async function speak(thread: string, cookie: string, question: string): Promise<void> {
  const response = await routeAgentRequest(
    new Request(`https://example.com/agents/chat/${thread}`, {
      headers: { Upgrade: "websocket", Cookie: cookie },
    }),
    env,
  );
  expect(response?.status).toBe(101);
  const socket = must(response?.webSocket, "chat websocket");
  socket.accept();
  const rx = frames(socket);
  await rx.until((f) => f.some((m) => m.type === "hello"));
  socket.send(JSON.stringify({ type: "watch" }));
  await rx.until((f) => f.some((m) => m.type === "view"));
  socket.send(JSON.stringify({ type: "submit", id: "s1", input: question }));
  await rx.until((f) => f.some((m) => m.type === "result" && m.id === "s1"));
  await rx.until((f) => latestAssistantText(f).includes("直覺判斷"));
  socket.close();
}

// agents' MODEL_OPTIONS symbol: fallback legs are bound on the model object
export function modelFallbackOf(model: unknown): string[] | undefined {
  if (typeof model !== "object" || model === null) return undefined;
  const OPTIONS = Symbol.for("agents.models.pi-ai.options");
  const options: unknown = Reflect.get(model, OPTIONS);
  if (typeof options !== "object" || options === null) return undefined;
  const fallback: unknown = Reflect.get(options, "fallback");
  if (!Array.isArray(fallback)) return undefined;
  return fallback.filter((entry): entry is string => typeof entry === "string");
}

// Memory-only EntryRecord fixture for pure-function tests: pi's branded ids
// mint through the protocol helpers so the fixture carries no assertions.
export function entryFixture(fields: {
  id: number;
  kind: string;
  data?: Record<string, unknown>;
  text?: string;
}): EntryRecord {
  const base: EntryRecord = {
    id: entryIdOf(fields.id),
    conversationId: conversationIdOf("1"),
    kind: fields.kind,
  };
  if (fields.text !== undefined) {
    return { ...base, model: [{ role: "user", content: fields.text, timestamp: 0 }] };
  }
  if (fields.data !== undefined) {
    return { ...base, data: JSON.parse(JSON.stringify(fields.data)) };
  }
  return base;
}

export function toolTextOf(result: { output?: ToolResultMessage["content"] }): string {
  const parts: string[] = [];
  for (const part of result.output ?? []) {
    if (part.type === "text") parts.push(part.text);
  }
  return parts.join("");
}

// Narrow executor for tools whose execute() reads neither the api nor the
// context (websearch family): ToolRegistration<Record<string, unknown>> types execute.s args as
// unknown, so the call carries the tool's own args contract without assertions.
export function executeToolDirectly(
  tool: ToolRegistration<Record<string, unknown>>,
  args: Record<string, unknown>,
): Promise<ToolExecutionResult> {
  return tool.execute(args, undefined as never, undefined as never);
}

// pi sections render against a full PromptInput (agent, registry reads); unit
// probes exercise the section's own closure, which reads none of it.
export function promptInputOf(): Parameters<PromptSection["render"]>[0] {
  return { conversationId: ROOT_CONVERSATION_ID } as unknown as Parameters<PromptSection["render"]>[0];
}

// Runtime-guard probes deliberately bypass the typestate profile handles via a
// cast — the whole point is that the guard still fails loud (#593).
export function forgedAs<T>(value: unknown): T {
  return value as T;
}

export type ResultFrame = Extract<ServerMessage, { type: "result" }>;

export function resultFrameOf(list: ServerMessage[], id: string): ResultFrame | undefined {
  return list.find((message): message is ResultFrame => message.type === "result" && message.id === id);
}

export function symbolValue<T>(obj: object, key: symbol): T | undefined {
  return (obj as Record<symbol, unknown>)[key] as T | undefined;
}

// Tests only ever touch the fields a case exercises; a Proxy Env keeps the
// partial-object shape without per-case `as never` on the full Env contract.
export function fakeEnv(fields: Record<string, unknown>): Env {
  return new Proxy({} as Env, {
    get(_target, prop: string | symbol) {
      if (typeof prop !== "string") return undefined;
      return fields[prop];
    },
    has(_target, prop: string | symbol) {
      return typeof prop === "string" && prop in fields;
    },
  });
}

// Same proxying for the workers Ai binding: fixtures declare only the
// capability under test (websearch, run, …) and the rest stays undefined.
export function fakeAiOf(fields: Record<string, unknown>): Ai {
  return new Proxy({} as Ai, {
    get(_target, prop: string | symbol) {
      if (typeof prop !== "string") return undefined;
      return fields[prop];
    },
    has(_target, prop: string | symbol) {
      return typeof prop === "string" && prop in fields;
    },
  });
}

export function failingAi(): Ai {
  return fakeAiOf({
    run: async () => {
      throw new Error("upstream down");
    },
  });
}

// ReportRunner's indicator pipeline is private; the empty-transcript probe
// drives it through the same methods the alarm path uses.
export async function probeOpenHarness(runner: object): Promise<Harness> {
  const openHarness = Reflect.get(runner, "openHarness") as ReportRunner["openHarness"] | undefined;
  if (typeof openHarness !== "function") throw new Error("runner has no openHarness");
  const registry: Registry = Reflect.get(runner, "indicatorsRegistry");
  return openHarness.call(runner, registry);
}

export function probeStudentIndicators(
  runner: object,
  harness: Harness,
  activity: { title: string; statement: string },
  transcript: string,
  spokenLines: number,
  teacherId: string | null,
  lang: Lang,
): Promise<ThinkingIndicators | null> {
  const studentJudgment = Reflect.get(runner, "studentJudgment") as ReportRunner["studentJudgment"] | undefined;
  if (typeof studentJudgment !== "function") throw new Error("runner has no studentJudgment");
  return studentJudgment.call(
    runner,
    { profile: "student-indicators", submitTool: SUBMIT_STUDENT_INDICATORS, schema: ThinkingIndicatorsSchema },
    harness,
    activity,
    transcript,
    spokenLines,
    teacherId,
    lang,
  ) as Promise<ThinkingIndicators | null>;
}

// The ReportRunner generation pipeline is private; the probe drives the same
// entry the alarm path uses, with the episode under test supplied explicitly.
export function probeReportGenerate(runner: object, activityId: string, episode: number): Promise<void> {
  const generate = Reflect.get(runner, "generate") as ReportRunner["generate"] | undefined;
  if (typeof generate !== "function") throw new Error("runner has no generate");
  return generate.call(runner, activityId, episode) as Promise<void>;
}

// Deterministic join/finish interleave: the finish commits the instant the
// statement under test tries to insert a participant, so only an atomic
// `finished_at IS NULL` guard can keep the roster clean.
export function dbThatFinishesBeforeParticipantInsert(db: D1Database, activityId: string): D1Database {
  let armed = true;
  const finishNow = async (): Promise<void> => {
    if (!armed) return;
    armed = false;
    await run(db, "UPDATE activities SET finished_at = $at WHERE id = $id AND finished_at IS NULL", {
      id: activityId,
      at: new Date().toISOString(),
    });
  };
  const mutating = ["first", "all", "run", "raw"];
  const wrapStatement = (statement: D1PreparedStatement, sql: string): D1PreparedStatement =>
    new Proxy(statement, {
      get(target, prop, receiver) {
        const value = Reflect.get(target, prop, receiver);
        const name = String(prop);
        if (name === "bind") {
          const bind = value as (...args: unknown[]) => D1PreparedStatement;
          return (...args: unknown[]): D1PreparedStatement => wrapStatement(bind.apply(target, args), sql);
        }
        if (!mutating.includes(name)) return value;
        const original = value as (...args: unknown[]) => Promise<unknown>;
        return async (...args: unknown[]) => {
          if (sql.includes("INSERT INTO activity_participants")) await finishNow();
          return original.apply(target, args);
        };
      },
    });
  return new Proxy(db, {
    get(target, prop, receiver) {
      if (prop !== "prepare") return Reflect.get(target, prop, receiver);
      const prepare = Reflect.get(target, prop, receiver) as (sql: string) => D1PreparedStatement;
      return (sql: string): D1PreparedStatement => wrapStatement(prepare.call(target, sql), sql);
    },
  });
}

// Deterministic episode-CAS interleave: the rerun (DO episode bump + D1 reset
// to pending under the new run_episode) commits at the exact moment a stale
// episode's completion write reaches D1, so only the run_episode guard can
// reject it — the status guard alone still matches 'pending'.
export function dbThatResetsBeforeReportWrite(db: D1Database, activityId: string, rerunEpisode: number): D1Database {
  let armed = true;
  const rerunNow = async (): Promise<void> => {
    if (!armed) return;
    armed = false;
    await resetReport(db, activityId, rerunEpisode, new Date().toISOString());
  };
  const mutating = ["first", "all", "run", "raw"];
  const wrapStatement = (statement: D1PreparedStatement, sql: string): D1PreparedStatement =>
    new Proxy(statement, {
      get(target, prop, receiver) {
        const value = Reflect.get(target, prop, receiver);
        const name = String(prop);
        if (name === "bind") {
          const bind = value as (...args: unknown[]) => D1PreparedStatement;
          return (...args: unknown[]): D1PreparedStatement => wrapStatement(bind.apply(target, args), sql);
        }
        if (!mutating.includes(name)) return value;
        const original = value as (...args: unknown[]) => Promise<unknown>;
        return async (...args: unknown[]) => {
          if (sql.includes("UPDATE reports SET status")) await rerunNow();
          return original.apply(target, args);
        };
      },
    });
  return new Proxy(db, {
    get(target, prop, receiver) {
      if (prop !== "prepare") return Reflect.get(target, prop, receiver);
      const prepare = Reflect.get(target, prop, receiver) as (sql: string) => D1PreparedStatement;
      return (sql: string): D1PreparedStatement => wrapStatement(prepare.call(target, sql), sql);
    },
  });
}

// Deterministic startReport crash: the D1 reset (resetReport) throws at the
// exact point an eviction or D1 outage would abort it — after the DO episode
// bump, before the run's alarm is scheduled.
export function dbThatFailsReportReset(db: D1Database): D1Database {
  let armed = true;
  const mutating = ["first", "all", "run", "raw"];
  const wrapStatement = (statement: D1PreparedStatement, sql: string): D1PreparedStatement =>
    new Proxy(statement, {
      get(target, prop, receiver) {
        const value = Reflect.get(target, prop, receiver);
        const name = String(prop);
        if (name === "bind") {
          const bind = value as (...args: unknown[]) => D1PreparedStatement;
          return (...args: unknown[]): D1PreparedStatement => wrapStatement(bind.apply(target, args), sql);
        }
        if (!mutating.includes(name)) return value;
        const original = value as (...args: unknown[]) => Promise<unknown>;
        return async (...args: unknown[]) => {
          if (armed && sql.includes("ON CONFLICT(activity_id) DO UPDATE")) {
            armed = false;
            throw new Error("d1_unavailable");
          }
          return original.apply(target, args);
        };
      },
    });
  return new Proxy(db, {
    get(target, prop, receiver) {
      if (prop !== "prepare") return Reflect.get(target, prop, receiver);
      const prepare = Reflect.get(target, prop, receiver) as (sql: string) => D1PreparedStatement;
      return (sql: string): D1PreparedStatement => wrapStatement(prepare.call(target, sql), sql);
    },
  });
}

// Point a live ReportRunner instance's (protected) env at another D1 handle —
// used to inject a D1 outage into startReport and to restore the real one.
export function pointRunnerDb(runner: object, db: D1Database): void {
  const classroomEnv = Reflect.get(runner, "env") as ClassroomEnv;
  Reflect.set(runner, "env", { ...classroomEnv, DB: db });
}

// The purpose-mismatch probe signs a claim outside the AccountTokenPurpose
// union — the whole point is that no legitimate caller can mint it.
export function foreignPurposeToken(uid: string): Promise<string> {
  const foreign = "email_verify" as AccountTokenPurpose;
  return sealAccountToken({ env }, foreign, uid, "binding");
}

/** Hand-sealed account token with an explicit `exp` — for states the sealing
 * API refuses to mint, such as an already-expired link. Signs with the
 * purpose key exactly as `sealAccountToken` does. */
export async function expiredAccountToken(purpose: AccountTokenPurpose, uid: string, binding: string): Promise<string> {
  const secret = env.AUTH_SECRET ?? "";
  const hmac = async (payload: string, key: string): Promise<string> => {
    const material = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(key),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", material, new TextEncoder().encode(payload))));
  };
  const purposeKey = await hmac(`socrates:${purpose}`, secret);
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ purpose, uid, exp: Date.now() - 1 })));
  return `${payload}.${await hmac(`${payload}.${binding}`, purposeKey)}`;
}
