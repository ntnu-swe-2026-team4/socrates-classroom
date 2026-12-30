import { chooseInitialGuidance } from "./utils/guidance";
import { expect, test } from "@playwright/test";
import { STRONG_E2E_PASSWORD } from "./utils/api";
import { fauxReplyOf, sendAndAwaitReply } from "./utils/dialogue";
import { BASE_URL, E2E_SECRETS } from "./utils/env";
import { uiText } from "./utils/i18n";
import { goto } from "./utils/navigate";

async function pendingEmailToken(userId: string, email: string): Promise<string> {
  const encoder = new TextEncoder();
  const b64url = (bytes: Uint8Array): string => Buffer.from(bytes).toString("base64url");
  const sign = async (payload: string, secret: string): Promise<string> => {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
      "sign",
    ]);
    return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload))));
  };
  const purposeSecret = await sign("socrates:email_change_verify", E2E_SECRETS.AUTH_SECRET);
  const payload = b64url(
    encoder.encode(JSON.stringify({ purpose: "email_change_verify", uid: userId, exp: Date.now() + 600_000 })),
  );
  return `${payload}.${await sign(`${payload}.email_verify\n${email}`, purposeSecret)}`;
}

test("anonymous trial claims the account with email and keeps the dialogue history", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE_URL });
  const page = await context.newPage();
  try {
    await goto(page, "/try");
    const guidance = page.getByRole("group", { name: uiText("guidance_title") });
    await expect(guidance.getByRole("radio")).toHaveCount(3);
    await expect(page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toHaveCount(0);
    await chooseInitialGuidance(page);
    expect(await (await context.request.get("/api/me/preferences")).json()).toMatchObject({
      dialogueGuidance: "multiplist",
    });
    const message = `匿名轉正保留對話 ${Date.now()}`;
    await sendAndAwaitReply(page, message);

    const banner = page.getByRole("status").filter({ hasText: uiText("guest_trial_banner") });
    await expect(banner).toBeVisible();
    const claimLink = banner.getByRole("link", { name: uiText("guest_trial_login") });
    await expect(claimLink).toBeVisible();
    await claimLink.click();

    await expect(page).toHaveURL(/\/settings\?section=account$/);
    await expect(page.getByText(uiText("identity_claim_title")).first()).toBeVisible();

    const threadsBefore: Array<{ id: string }> = await (await context.request.get("/api/solo/threads")).json();
    expect(threadsBefore.length).toBeGreaterThan(0);
    const threadId = threadsBefore[0]?.id ?? "";
    expect(threadId).not.toBe("");

    const email = `claim-${Date.now()}@socrates.tw`;
    const bindForm = page.getByRole("form", { name: uiText("identity_bind_email_title") });
    await bindForm.getByLabel(uiText("identity_email_label")).fill(email);
    await bindForm.getByLabel(uiText("identity_password_label"), { exact: true }).fill(STRONG_E2E_PASSWORD);
    await bindForm.getByLabel(uiText("identity_password_confirm"), { exact: true }).fill(STRONG_E2E_PASSWORD);
    await bindForm.getByRole("button", { name: uiText("identity_bind_email_submit") }).click();

    await expect(page.getByText(uiText("identity_bind_pending_title"))).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(email)).toBeVisible();

    const meBeforeVerify = await (await context.request.get("/api/me")).json();
    expect(meBeforeVerify).toMatchObject({ isAnonymous: true });

    const verify = await context.request.post("/api/auth/email/change/verify", {
      data: { token: await pendingEmailToken(meBeforeVerify.id, email) },
    });
    expect(verify.status()).toBe(204);

    const meAfterVerify = await (await context.request.get("/api/me")).json();
    expect(meAfterVerify).toMatchObject({ id: meBeforeVerify.id, isAnonymous: false, emailVerified: true });

    expect(await (await context.request.get("/api/me/preferences")).json()).toMatchObject({
      dialogueGuidance: "multiplist",
    });
    const threadsAfter: Array<{ id: string }> = await (await context.request.get("/api/solo/threads")).json();
    expect(threadsAfter.map((thread) => thread.id)).toContain(threadId);

    await goto(page, `/chat/${threadId}`);
    await expect(page.getByText(fauxReplyOf(message))).toBeVisible({ timeout: 30_000 });
    await expect(guidance).toHaveCount(0);
  } finally {
    await context.close();
  }
});
