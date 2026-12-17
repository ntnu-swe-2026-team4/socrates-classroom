import { DevAccountsSchema, type DevAccount, type DevAccountClassroom } from "@socrates/contract";
import { expect, type APIRequestContext, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { joinByCode } from "./api";
import { goto } from "./navigate";
import { BASE_URL, E2E_SEED_TOKEN } from "./env";

type FixtureRole = DevAccount["fixtureRole"];

let seeding: Promise<void> | null = null;
const accountCache: { promise: Promise<DevAccount[]> | null } = { promise: null };

export function ensureSeeded(request: APIRequestContext): Promise<void> {
  seeding ??= (async () => {
    const response = await request.post("/api/dev/seed", { headers: { "x-seed-token": E2E_SEED_TOKEN } });
    expect(response.status(), "POST /api/dev/seed must succeed; SEED_TOKEN must match E2E_SECRETS").toBe(200);
    expect(await response.json()).toMatchObject({ seeded: true });
  })();
  return seeding;
}

export function fixtureAccounts(request: APIRequestContext): Promise<DevAccount[]> {
  return ensureSeeded(request).then(async () => {
    if (accountCache.promise === null) {
      const response = await request.get("/api/dev/accounts");
      expect(response.status()).toBe(200);
      const parsed = DevAccountsSchema.parse(await response.json()).accounts;
      accountCache.promise = Promise.resolve(parsed);
    }
    return accountCache.promise;
  });
}

export async function fixtureAccount(request: APIRequestContext, role: FixtureRole): Promise<DevAccount> {
  const list = await fixtureAccounts(request);
  const account = list.find((entry) => entry.fixtureRole === role);
  if (!account) throw new Error(`No seeded fixture account with fixtureRole ${role}`);
  return account;
}

export async function fixturePassword(request: APIRequestContext): Promise<string> {
  await ensureSeeded(request);
  const response = await request.get("/api/dev/accounts");
  expect(response.status()).toBe(200);
  return DevAccountsSchema.parse(await response.json()).password;
}

export function fixtureClassroomOf(account: DevAccount): DevAccountClassroom {
  const classroom = account.classrooms[0];
  if (!classroom) throw new Error(`Fixture account ${account.email} has no classroom`);
  return classroom;
}

export async function loginAsFixture(request: APIRequestContext, email: string): Promise<void> {
  const response = await request.post("/api/dev/login", { data: { email } });
  expect(response.status(), `POST /api/dev/login ${email}`).toBe(200);
  expect(await response.json()).toMatchObject({ emailVerified: true });
}

export interface Session {
  context: BrowserContext;
  page: Page;
  account: DevAccount;
}

export interface SessionOptions {
  locale?: string;
  tour?: boolean;
  localStorage?: Record<string, string>;
  preferences?: Record<string, unknown>;
  initScript?: () => void;
}

export async function openSessionFor(
  browser: Browser,
  account: DevAccount,
  path: string,
  options: SessionOptions = {},
): Promise<Session> {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    locale: options.locale ?? "zh-TW",
    timezoneId: "Asia/Taipei",
  });
  if (options.initScript) await context.addInitScript(options.initScript);
  if (options.localStorage) {
    const seeded = options.localStorage;
    await context.addInitScript((entries) => {
      for (const [key, value] of Object.entries(entries)) window.localStorage.setItem(key, value);
    }, seeded);
  }
  await loginAsFixture(context.request, account.email);
  const lang = options.locale === "en" ? "en" : options.locale === "es" ? "es" : "zh";
  const normalized = await context.request.patch("/api/me", { data: { lang } });
  expect(normalized.status() === 200 || normalized.status() === 404, `PATCH /api/me lang=${lang}`).toBe(true);
  const preferencePatches: Record<string, unknown>[] = [{ tourSeen: true }];
  if (options.preferences) preferencePatches.unshift(options.preferences);
  for (const patch of preferencePatches) {
    if (options.tour === true && "tourSeen" in patch) continue;
    const aligned = await context.request.patch("/api/me/preferences", { data: patch });
    expect([200, 201, 404], `PATCH /api/me/preferences ${JSON.stringify(patch)}`).toContain(aligned.status());
  }
  const page = await context.newPage();
  await goto(page, path);
  return { context, page, account };
}

export async function openSessionAs(
  browser: Browser,
  request: APIRequestContext,
  role: FixtureRole,
  path: string,
  options: SessionOptions = {},
): Promise<Session> {
  return openSessionFor(browser, await fixtureAccount(request, role), path, options);
}

export async function openSessionAsEmail(
  browser: Browser,
  request: APIRequestContext,
  email: string,
  path: string,
  options: {
    locale?: string;
    tour?: boolean;
    localStorage?: Record<string, string>;
    preferences?: Record<string, unknown>;
  } = {},
): Promise<Session> {
  const list = await fixtureAccounts(request);
  const account = list.find((entry) => entry.email === email);
  if (!account) throw new Error(`No fixture account ${email}`);
  return openSessionFor(browser, account, path, options);
}

export async function closeSession(session: Session): Promise<void> {
  await session.context.close();
}

export async function closeSessions(sessions: readonly Session[]): Promise<void> {
  await Promise.all(sessions.map((session) => session.context.close()));
}

export interface ApiSession {
  context: BrowserContext;
  api: APIRequestContext;
  account: DevAccount;
}

export async function apiSessionAs(
  browser: Browser,
  request: APIRequestContext,
  role: FixtureRole,
): Promise<ApiSession> {
  const account = await fixtureAccount(request, role);
  const context = await browser.newContext({ baseURL: BASE_URL });
  await loginAsFixture(context.request, account.email);
  return { context, api: context.request, account };
}

export async function closeApiSession(session: ApiSession): Promise<void> {
  await session.context.close();
}

export async function openStudentJoinedSession(
  browser: Browser,
  request: APIRequestContext,
  classroom: { code: string },
  path: string,
): Promise<Session> {
  const session = await openSessionAs(browser, request, "student", "/home");
  const joined = await joinByCode(session.context.request, classroom.code);
  expect(joined.kind).toBe("member");
  await goto(session.page, path);
  return session;
}
