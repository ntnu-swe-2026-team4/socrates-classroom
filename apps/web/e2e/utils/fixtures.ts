import { DevAccountsSchema } from "@socrates/contract";
import { expect, test as base, type APIRequestContext, type Page } from "@playwright/test";
import { BASE_URL } from "./env";
import { ensureSeeded, loginAsFixture } from "./server";

type FixtureRole = "admin" | "teacher" | "student";

interface FixtureArgs {
  browser: {
    newContext(options?: { baseURL?: string }): Promise<{ request: APIRequestContext; close(): Promise<void> }>;
  };
  request: APIRequestContext;
}

function apiSessionFixture(role: FixtureRole) {
  return async ({ browser, request }: FixtureArgs, use: (api: APIRequestContext) => Promise<void>): Promise<void> => {
    await ensureSeeded(request);
    const response = await request.get("/api/dev/accounts");
    expect(response.status()).toBe(200);
    const account = DevAccountsSchema.parse(await response.json()).accounts.find((entry) => entry.fixtureRole === role);
    if (!account) throw new Error(`No seeded fixture account with fixtureRole ${role}`);
    const context = await browser.newContext({ baseURL: BASE_URL });
    await loginAsFixture(context.request, account.email);
    await use(context.request);
    await context.close();
  };
}

export const test = base.extend<{ teacherApi: APIRequestContext; adminApi: APIRequestContext }>({
  teacherApi: apiSessionFixture("teacher"),
  adminApi: apiSessionFixture("admin"),
});

export { expect, type Page };
