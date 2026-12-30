import { AxeBuilder } from "@axe-core/playwright";
import { failingViolations, violationReport } from "./utils/axe";
import { goto } from "./utils/navigate";
import { ClassroomInviteCreatedSchema } from "@socrates/contract";
import { expect, test } from "./utils/fixtures";
import { createClassroom, STRONG_E2E_PASSWORD } from "./utils/api";
import { uniqueName } from "./utils/isolation";
import { closeSession, ensureSeeded, fixtureAccount, fixturePassword, openSessionAs } from "./utils/server";
import { uiText, uiTextPattern } from "./utils/i18n";
import { E2E_SECRETS } from "./utils/env";

async function emailVerifyToken(userId: string, email: string): Promise<string> {
  const encoder = new TextEncoder();
  const b64url = (bytes: Uint8Array): string => Buffer.from(bytes).toString("base64url");
  const sign = async (payload: string, secret: string): Promise<string> => {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
      "sign",
    ]);
    return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload))));
  };
  const purposeSecret = await sign("socrates:email_verify", E2E_SECRETS.AUTH_SECRET);
  const payload = b64url(
    encoder.encode(JSON.stringify({ purpose: "email_verify", uid: userId, exp: Date.now() + 600_000 })),
  );
  return `${payload}.${await sign(`${payload}.email_verify\n${email}`, purposeSecret)}`;
}

test("fixture teacher signs in through the real form and lands on classrooms", async ({
  page,
  request,
  teacherApi,
}) => {
  const preferences = await teacherApi.patch("/api/me/preferences", { data: { dialogueGuidance: "multiplist" } });
  expect(preferences.status()).toBe(200);
  const teacher = await fixtureAccount(request, "teacher");
  const password = await fixturePassword(request);
  await goto(page, "/login");
  await page.getByLabel(uiText("login_email")).fill(teacher.email);
  await page.getByLabel(uiText("login_password")).fill(password);
  await page.getByRole("button", { name: uiText("login_title"), exact: true }).click();
  await expect(page).toHaveURL(/\/classrooms\?view=/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("#941: first sign-in allows sign-out and saves guidance before the tour only once", async ({ page, adminApi }) => {
  const email = `${uniqueName("onboarding")}@socrates.tw`;
  const created = await adminApi.post("/api/admin/users", {
    data: { name: uniqueName("新同學"), email, password: STRONG_E2E_PASSWORD },
  });
  expect(created.status()).toBe(201);
  const choice = page.getByRole("group", { name: uiText("guidance_title") });
  const signIn = async () => {
    await goto(page, "/login");
    await page.getByLabel(uiText("login_email")).fill(email);
    await page.getByLabel(uiText("login_password")).fill(STRONG_E2E_PASSWORD);
    await page.getByRole("button", { name: uiText("login_title"), exact: true }).click();
    await expect(page).toHaveURL(/\/classrooms\?view=/);
    await expect(choice.getByRole("radio")).toHaveCount(3);
  };
  await signIn();
  await page.getByRole("button", { name: uiText("account_logout"), exact: true }).click();
  await expect(page).toHaveURL("/");
  await goto(page, "/home");
  await expect(page).toHaveURL(/\/login/);
  await signIn();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const next = page.getByRole("button", { name: uiText("guidance_continue"), exact: true });
  await expect(next).toBeDisabled();
  expect(violationReport(failingViolations(await new AxeBuilder({ page }).analyze()))).toEqual([]);
  await choice.getByRole("radio", { name: uiText("guidance_absolutist_label") }).check();
  await next.click();
  await expect(page.getByText(uiText("tour_classrooms_body"))).toBeVisible();
  const saved = await page.request.get("/api/me/preferences");
  expect(await saved.json()).toMatchObject({ dialogueGuidance: "absolutist" });
  await page.getByRole("button", { name: uiText("tour_skip") }).click();
  await goto(page, "/chat");
  await expect(page.getByRole("navigation").first()).toBeVisible();
  await expect(choice).toHaveCount(0);
  await goto(page, "/settings?section=dialogue");
  await expect(page.getByRole("radio", { name: uiText("guidance_absolutist_label") })).toBeChecked();
});

test("wrong password shows the credentials error and stays on the form", async ({ page, request }) => {
  const teacher = await fixtureAccount(request, "teacher");
  await goto(page, "/login");
  await page.getByLabel(uiText("login_email")).fill(teacher.email);
  await page.getByLabel(uiText("login_password")).fill("wrong-password-8");
  await page.getByRole("button", { name: uiText("login_title"), exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(uiText("login_err_credentials"));
  await expect(page).toHaveURL(/\/login/);
});

test("the register form shows the 15-128 password rule before any input (#612)", async ({ page }) => {
  await goto(page, "/login?mode=register");
  const hint = page.getByText(uiText("password_length_hint", { min: 15, max: 128 }));
  await expect(hint).toBeVisible();
  const hintId = await hint.getAttribute("id");
  await expect(page.getByLabel(uiText("login_password"))).toHaveAttribute(
    "aria-describedby",
    hintId ?? "missing-hint-id",
  );
  await page.getByRole("button", { name: uiText("login_switch_to_login") }).click();
  await expect(hint).toBeHidden();
  await expect(page.getByLabel(uiText("login_password"))).not.toHaveAttribute(
    "aria-describedby",
    hintId ?? "missing-hint-id",
  );
});

test("register requires name, consent, and a password of at least 15 characters", async ({ page }) => {
  await goto(page, "/login?mode=register");
  const submit = page.getByRole("button", { name: uiText("register_submit") });
  await page.getByLabel(uiText("login_email")).fill("prospective@socrates.tw");
  await page.getByLabel(uiText("login_password")).fill("abcdefghijklmn");
  await expect(submit).toBeDisabled();
  await page.getByLabel(uiText("login_password")).fill(STRONG_E2E_PASSWORD);
  await expect(submit).toBeDisabled();
  await page.getByLabel(uiText("register_name")).fill("試用者");
  await expect(submit).toBeDisabled();
  await page.getByRole("checkbox", { name: uiText("join_tos") }).check();
  await expect(submit).toBeEnabled();
});

test("register rejects a guessable 15-character password with the weak-password error (#617)", async ({ page }) => {
  await goto(page, "/login?mode=register");
  await page.getByLabel(uiText("register_name")).fill("弱密碼生");
  await page.getByLabel(uiText("login_email")).fill(`weak-${Date.now()}@socrates.tw`);
  await page.getByLabel(uiText("login_password")).fill("aaaaaaaaaaaaaaa");
  await page.getByRole("checkbox", { name: uiText("join_tos") }).check();
  await page.getByRole("button", { name: uiText("register_submit") }).click();
  await expect(page.getByRole("alert")).toContainText(uiText("login_err_weak_password"));
  await expect(page).toHaveURL(/\/login/);
});

test("signup lands the new account inside the seeded default classroom (#797)", async ({ page, request }) => {
  await ensureSeeded(request);
  await goto(page, "/login?mode=register");
  await page.getByLabel(uiText("register_name")).fill("試用生 E2E");
  await page.getByLabel(uiText("login_email")).fill(`default-room-${Date.now()}@socrates.tw`);
  await page.getByLabel(uiText("login_password")).fill(STRONG_E2E_PASSWORD);
  await page.getByRole("checkbox", { name: uiText("join_tos") }).check();
  await page.getByRole("button", { name: uiText("register_submit") }).click();
  await expect(page).toHaveURL(/\/classrooms\/c_fx_/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: uiText("verify_gate_title") })).toBeVisible();
});

test("signup with an invite next keeps the original destination (#797)", async ({ page, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("invite-recover"));
  const minted = await teacherApi.post(`/api/classrooms/${classroom.classroomId}/invites`, {
    data: { scope: "classroom" },
  });
  expect(minted.status()).toBe(201);
  const invite = ClassroomInviteCreatedSchema.parse(await minted.json());
  await ensureSeeded(request);
  await goto(page, `/login?mode=register&next=${encodeURIComponent(`/join/i/${invite.token}`)}`);
  await page.getByLabel(uiText("register_name")).fill("邀請回訪生");
  await page.getByLabel(uiText("login_email")).fill(`invite-next-${Date.now()}@socrates.tw`);
  await page.getByLabel(uiText("login_password")).fill(STRONG_E2E_PASSWORD);
  await page.getByRole("checkbox", { name: uiText("join_tos") }).check();
  await page.getByRole("button", { name: uiText("register_submit") }).click();
  await expect(page).toHaveURL(new RegExp(`/join/i/${invite.token}`), { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: uiText("verify_gate_title") })).toBeVisible();
});

test("registered but unverified account hits the verification gate on protected pages (#453)", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await goto(page, "/login?mode=register");
  await page.getByLabel(uiText("register_name")).fill("驗證生");
  await page.getByLabel(uiText("login_email")).fill(`gate-${Date.now()}@socrates.tw`);
  await page.getByLabel(uiText("login_password")).fill(STRONG_E2E_PASSWORD);
  await page.getByRole("checkbox", { name: uiText("join_tos") }).check();
  await page.getByRole("button", { name: uiText("register_submit") }).click();
  await expect(page.getByRole("heading", { name: uiText("verify_gate_title") })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(uiText("verify_gate_email_to"))).toBeVisible();
  await expect(page.getByText(/gate-\d+@socrates\.tw/)).toBeVisible();
  await expect(page.getByText(uiText("verify_gate_wrong_email"))).toBeVisible();
  await expect(page.getByRole("button", { name: uiText("verify_gate_resend") })).toBeEnabled();
  await goto(page, "/classrooms");
  await expect(page.getByRole("heading", { name: uiText("verify_gate_title") })).toBeVisible();
  const gateCard = page.getByRole("heading", { name: uiText("verify_gate_title") }).locator("xpath=..");
  const gateBlock = gateCard.locator("xpath=..");
  const viewportWidth = page.viewportSize()?.width ?? 1280;
  await expect
    .poll(async () => {
      const box = await gateCard.boundingBox();
      if (!box) return Number.POSITIVE_INFINITY;
      return Math.abs(box.x + box.width / 2 - viewportWidth / 2);
    })
    .toBeLessThanOrEqual(8);
  await expect.poll(async () => (await gateBlock.boundingBox())?.width ?? 0).toBe(viewportWidth);
  await expect.poll(async () => (await gateCard.boundingBox())?.width ?? 0).toBe(384);
  await expect
    .poll(async () =>
      page
        .getByRole("heading", { name: uiText("verify_gate_title") })
        .evaluate((element) => getComputedStyle(element).fontFamily),
    )
    .toContain("GenSenRounded2 TW");
  await context.close();
});

test("/verify-email without a token shows the invalid state on the standalone auth layout", async ({ page }) => {
  await goto(page, "/verify-email");
  await expect(page.getByRole("heading", { name: uiText("verify_title") })).toBeVisible();
  await expect(page.getByText(uiText("verify_invalid"))).toBeVisible();
  await expect(page.getByRole("link", { name: uiText("verify_continue") })).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
});

test("/verify-email with a bind link asks before linking and rejects a bad token (#942)", async ({ page }) => {
  await goto(page, "/verify-email#bind=not-a-token");
  await expect(page.getByRole("heading", { name: uiText("verify_bind_title") })).toBeVisible();
  await expect(page.getByText(uiText("verify_bind_hint"))).toBeVisible();
  await page.getByRole("button", { name: uiText("verify_bind_submit") }).click();
  await expect(page.getByText(uiText("verify_invalid"))).toBeVisible();
});

test("role boundaries: student cannot open /admin, guests are bounced from /home", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/admin");
  await expect(student.page).toHaveURL(/\/classrooms/);
  await closeSession(student);

  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await goto(guestPage, "/home");
  await expect(guestPage).toHaveURL(/\/login/);
  await guest.close();
});

test("unauthenticated /settings redirects to login and keeps the next path", async ({ page }) => {
  await goto(page, "/settings");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText(uiText("login_hint"))).toBeVisible();
});

test("logout from the account menu clears the session", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/home");
  await student.page.getByRole("button", { name: student.account.name }).click();
  await student.page.getByRole("button", { name: uiText("account_logout") }).click();
  await expect(student.page).not.toHaveURL(/\/(home|classrooms|chat|settings|admin)/);
  await goto(student.page, "/home");
  await expect(student.page).toHaveURL(/\/login/);
  await closeSession(student);
});

test("self-service account deletion requires reauth, then deletes and signs out (#233)", async ({
  browser,
  request,
}) => {
  const email = `delete-${Date.now()}@socrates.tw`;
  const password = STRONG_E2E_PASSWORD;
  const signup = await request.post("/api/auth/signup", {
    data: { email, password, name: "刪除樣本", tosAccepted: true },
  });
  expect(signup.status(), await signup.text()).toBe(200);
  const { id } = await signup.json();
  const verify = await request.post("/api/auth/email/verify", {
    data: { token: await emailVerifyToken(id, email) },
  });
  expect(verify.status(), await verify.text()).toBe(204);

  const context = await browser.newContext();
  const login = await context.request.post("/api/auth/login", { data: { email, password } });
  expect(login.status(), await login.text()).toBe(200);
  const tourSeen = await context.request.patch("/api/me/preferences", { data: { tourSeen: true } });
  expect(tourSeen.status()).toBe(200);
  const page = await context.newPage();

  await goto(page, "/settings?section=account");
  const deleteButton = page.getByRole("button", { name: uiText("delete_submit") });
  await expect(deleteButton).toBeVisible();

  await deleteButton.click();
  const confirmDialog = page.getByRole("alertdialog", { name: uiText("delete_confirm_title") });
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole("button", { name: uiText("delete_confirm_submit") }).click();
  await expect(page.getByRole("alert").first()).toContainText(uiText("delete_err_reauth"));
  await expect(confirmDialog).toBeHidden();

  await page.getByLabel(uiText("identity_reauth_password")).fill(password);
  await page.getByRole("button", { name: uiText("identity_reauth_submit") }).click();
  await expect(page.getByText(uiTextPattern("identity_reauth_until"))).toBeVisible();

  await deleteButton.click();
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole("button", { name: uiText("delete_confirm_submit") }).click();
  await expect(page).toHaveURL(/\/data-deletion$/);
  await expect(page.getByRole("heading", { name: uiText("datadeletion_title") })).toBeVisible();

  await goto(page, "/home");
  await expect(page).toHaveURL(/\/login/);
  await context.close();
});
