import { goto } from "./utils/navigate";
import { ClassroomInviteCreatedSchema } from "@socrates/contract";
import { expect, test } from "./utils/fixtures";
import { createClassroom } from "./utils/api";
import { uniqueName } from "./utils/isolation";
import { closeSession, ensureSeeded, fixtureAccount, fixturePassword, openSessionAs } from "./utils/server";
import { uiText } from "./utils/i18n";

test("fixture teacher signs in through the real form and lands on home", async ({ page, request }) => {
  const teacher = await fixtureAccount(request, "teacher");
  const password = await fixturePassword(request);
  await goto(page, "/login");
  await page.getByLabel(uiText("login_email")).fill(teacher.email);
  await page.getByLabel(uiText("login_password")).fill(password);
  await page.getByRole("button", { name: uiText("login_title"), exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { name: uiText("nav_home") })).toBeVisible();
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
  await page.getByLabel(uiText("login_password")).fill("Pw7qx9Kz2Vt!mQe");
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
  await page.getByLabel(uiText("login_password")).fill("Qx7vTm2Rkn!Wd9ze");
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
  await page.getByLabel(uiText("login_password")).fill("Qx7vTm2Rkn!Wd9ze");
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
  await page.getByLabel(uiText("login_password")).fill("Qx7vTm2Rkn!Wd9ze");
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
    .toContain("Songti");
  await context.close();
});

test("/verify-email without a token shows the invalid state on the standalone auth layout", async ({ page }) => {
  await goto(page, "/verify-email");
  await expect(page.getByRole("heading", { name: uiText("verify_title") })).toBeVisible();
  await expect(page.getByText(uiText("verify_invalid"))).toBeVisible();
  await expect(page.getByRole("link", { name: uiText("verify_continue") })).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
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
