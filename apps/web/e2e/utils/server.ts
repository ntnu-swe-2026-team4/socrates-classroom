import {
  DevAccountsSchema,
  LANGUAGES,
  PreferencesSchema,
  ProfileSchema,
  type DevAccount,
  type DevAccountClassroom,
} from "@socrates/contract";
import { expect, type APIRequestContext, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { joinByCode } from "./api";
import { DEFAULT_LOCALE } from "./i18n";
import { goto, sleep } from "./navigate";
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

export interface StatusedResponse {
  status(): number;
  headers(): Record<string, string>;
}

const MAX_PREFERENCE_PATCH_ATTEMPTS = 3;
const FIRST_PREFERENCE_RETRY_SPACING_MS = 250;
const MAX_PREFERENCE_RETRY_SPACING_MS = 1000;

export function preferenceRetryDelayMs(attempt: number, retryAfterSeconds: number | null): number {
  const spacing = Math.min(FIRST_PREFERENCE_RETRY_SPACING_MS * 2 ** (attempt - 1), MAX_PREFERENCE_RETRY_SPACING_MS);
  if (retryAfterSeconds === null || !Number.isFinite(retryAfterSeconds) || retryAfterSeconds <= 0) return spacing;
  return Math.max(spacing, retryAfterSeconds * 1000);
}

function retryAfterSecondsOf(response: StatusedResponse): number | null {
  const header = Number.parseFloat(response.headers()["retry-after"] ?? "");
  return Number.isNaN(header) ? null : header;
}

export async function patchWith429Retry(
  patch: () => Promise<StatusedResponse>,
  failLabel: string,
): Promise<StatusedResponse> {
  for (let attempt = 1; ; attempt += 1) {
    const response = await patch();
    if (response.status() !== 429) return response;
    if (attempt >= MAX_PREFERENCE_PATCH_ATTEMPTS) {
      throw new Error(`${failLabel} still 429 after ${MAX_PREFERENCE_PATCH_ATTEMPTS} attempts`);
    }
    await sleep(preferenceRetryDelayMs(attempt, retryAfterSecondsOf(response)));
  }
}

async function storedPreferences(request: APIRequestContext): Promise<Record<string, unknown> | null> {
  const stored = await request.get("/api/me/preferences");
  if (stored.status() === 404) return {};
  if (stored.status() !== 200) return null;
  const parsed = PreferencesSchema.safeParse(await stored.json());
  return parsed.success ? parsed.data : null;
}

function preferenceMatchesStored(stored: Record<string, unknown>, patch: Record<string, unknown>): boolean {
  return Object.keys(patch).every((key) => JSON.stringify(stored[key]) === JSON.stringify(patch[key]));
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
  joinClassroom?: { code: string };
  locale?: string;
  tour?: boolean;
  localStorage?: Record<string, string>;
  preferences?: Record<string, unknown>;
  initScript?: () => void;
}

async function normalizeLanguage(request: APIRequestContext, lang: string): Promise<void> {
  const current = await request.get("/api/me/profile");
  if (current.status() === 200) {
    const parsed = ProfileSchema.safeParse(await current.json());
    if (parsed.success && parsed.data.lang === lang) return;
  }
  const normalized = await patchWith429Retry(
    () => request.patch("/api/me", { data: { lang } }),
    `PATCH /api/me lang=${lang}`,
  );
  expect(normalized.status() === 200 || normalized.status() === 404, `PATCH /api/me lang=${lang}`).toBe(true);
}

export async function openSessionFor(
  browser: Browser,
  account: DevAccount,
  path: string,
  options: SessionOptions = {},
): Promise<Session> {
  const locale = options.locale ?? DEFAULT_LOCALE;
  const language = LANGUAGES.find((entry) => entry.locale === locale);
  if (!language) throw new Error(`Unsupported fixture locale ${locale}`);
  const context = await browser.newContext({
    baseURL: BASE_URL,
    locale,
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
  const { lang } = language;
  await normalizeLanguage(context.request, lang);
  const preferencePatches: Record<string, unknown>[] = [{ tourSeen: true }];
  if (!options.preferences?.dialogueGuidance) preferencePatches.push({ dialogueGuidance: "multiplist" });
  if (options.preferences) preferencePatches.unshift(options.preferences);
  const stored = await storedPreferences(context.request);
  for (const patch of preferencePatches) {
    if (options.tour === true && "tourSeen" in patch) continue;
    if (stored !== null && preferenceMatchesStored(stored, patch)) continue;
    const aligned = await patchWith429Retry(
      () => context.request.patch("/api/me/preferences", { data: patch }),
      `PATCH /api/me/preferences ${JSON.stringify(patch)}`,
    );
    expect([200, 201, 404], `PATCH /api/me/preferences ${JSON.stringify(patch)}`).toContain(aligned.status());
  }
  if (options.joinClassroom) {
    const joined = await joinByCode(context.request, options.joinClassroom.code);
    expect(joined.kind).toBe("member");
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
  options: SessionOptions = {},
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
  const student = await fixtureAccount(request, "student");
  return openSessionFor(browser, student, path, { joinClassroom: classroom });
}
