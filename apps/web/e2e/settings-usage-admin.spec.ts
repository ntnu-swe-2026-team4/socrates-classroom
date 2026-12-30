import { PASSWORD_MIN } from "@socrates/contract";
import { goto, reload } from "./utils/navigate";
import { expect, test } from "./utils/fixtures";
import { BASE_URL } from "./utils/env";
import {
  adminActions,
  adminKeyProviderModels,
  createAdminKey,
  createClassroom,
  createTopic,
  deleteAdminKey,
  keyProviderModels,
  startActivity,
  STRONG_E2E_PASSWORD,
  upsertAdminKeyModel,
  usageTotals,
} from "./utils/api";
import { sendAndAwaitReply } from "./utils/dialogue";
import { uiText, uiTextIn } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import {
  closeSession,
  closeSessions,
  fixturePassword,
  openSessionAs,
  openSessionAsEmail,
  openStudentJoinedSession,
} from "./utils/server";

test("profile display-name change persists across reload (#712)", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/settings?section=account");
  const newName = `王同學 ${uniqueName("name")}`;
  const profileForm = student.page.locator("form").filter({ has: student.page.getByLabel(uiText("profile_name")) });
  await profileForm.getByLabel(uiText("profile_name")).fill(newName);
  await profileForm.getByRole("button", { name: uiText("common_save"), exact: true }).click();
  await expect(student.page.getByText(uiText("profile_saved"))).toBeVisible({ timeout: 15_000 });
  await student.page.reload();
  await expect(
    student.page
      .locator("form")
      .filter({ has: student.page.getByLabel(uiText("profile_name")) })
      .getByLabel(uiText("profile_name")),
  ).toHaveValue(newName);
  await closeSession(student);
});

test("a zoomed avatar follows the full drag and saves the previewed crop (#1038)", async ({ adminApi, page }) => {
  const email = `${uniqueName("avatar")}@socrates.tw`;
  const password = STRONG_E2E_PASSWORD;
  const created = await adminApi.post("/api/admin/users", { data: { name: "頭像測試", email, password } });
  expect(created.status()).toBe(201);
  expect((await page.request.post("/api/auth/login", { data: { email, password } })).status()).toBe(200);
  expect((await page.request.patch("/api/me/preferences", { data: { tourSeen: true } })).status()).toBe(200);
  await goto(page, "/settings?section=account");
  const form = page.locator("form").filter({ has: page.getByLabel(uiText("profile_name")) });
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 160;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.fillStyle = "navy";
    context.fillRect(0, 0, 320, 160);
    context.fillStyle = "gold";
    context.fillRect(132, 56, 16, 16);
    return canvas.toDataURL().slice("data:image/png;base64,".length);
  });
  await form.getByLabel(uiText("profile_avatar_upload")).setInputFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  const preview = form.getByLabel(uiText("profile_avatar_preview"));
  const zoom = form.getByRole("slider", { name: uiText("profile_avatar_zoom") });
  await zoom.fill("2");
  const centreRed = () =>
    preview.evaluate(
      (canvas: HTMLCanvasElement) =>
        canvas.getContext("2d")?.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[0],
    );
  const dragFromCentre = async (dx: number, dy: number) => {
    await preview.hover();
    const box = await preview.boundingBox();
    if (!box) throw new Error("Missing crop preview");
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * (0.5 + dx), box.y + box.height * (0.5 + dy), { steps: 8 });
    await page.mouse.up();
  };
  await expect.poll(centreRed).toBe(0);
  await dragFromCentre(0.25, 0.2);
  await expect.poll(centreRed).toBe(255);
  const recrop = form.getByRole("button", { name: uiText("profile_avatar_recrop") });
  const save = form.getByRole("button", { name: uiText("common_save"), exact: true });
  await form.getByRole("button", { name: uiText("profile_avatar_apply") }).click();
  await recrop.click();
  await expect(zoom).toHaveValue("2");
  await expect.poll(centreRed).toBe(255);
  await expect(save).toBeDisabled();
  await form.getByRole("button", { name: uiText("profile_avatar_discard") }).click();
  await save.click();
  await expect(form.getByText(uiText("profile_saved"))).toBeVisible();
  await reload(page);
  await recrop.click();
  await expect(zoom).toHaveValue("1");
  await expect.poll(centreRed).toBeGreaterThan(230);
  await zoom.fill("2");
  await dragFromCentre(0.6, 0);
  await expect.poll(centreRed).toBeLessThan(30);
});

test("a renamed member sees the new display name in the classroom roster (#1035)", async ({
  browser,
  teacherApi,
  adminApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("rename-roster"));
  const email = `${uniqueName("roster")}@socrates.tw`;
  const created = await adminApi.post("/api/admin/users", {
    data: { name: `原名 ${uniqueName("old")}`, email, password: STRONG_E2E_PASSWORD },
  });
  expect(created.status()).toBe(201);
  const context = await browser.newContext({ baseURL: BASE_URL, locale: "zh-TW", timezoneId: "Asia/Taipei" });
  try {
    const login = await context.request.post("/api/auth/login", { data: { email, password: STRONG_E2E_PASSWORD } });
    expect(login.status()).toBe(200);
    const preferences = await context.request.patch("/api/me/preferences", { data: { tourSeen: true } });
    expect([200, 201]).toContain(preferences.status());
    const joined = await context.request.post("/api/join", { data: { code: classroom.code, tosAccepted: true } });
    expect(joined.status()).toBe(200);
    const page = await context.newPage();
    await goto(page, "/settings?section=account");
    const newName = `新名字 ${uniqueName("rename")}`;
    const profileForm = page.locator("form").filter({ has: page.getByLabel(uiText("profile_name")) });
    await profileForm.getByLabel(uiText("profile_name")).fill(newName);
    await profileForm.getByRole("button", { name: uiText("common_save"), exact: true }).click();
    await expect(page.getByText(uiText("profile_saved"))).toBeVisible({ timeout: 15_000 });
    await goto(page, `/classrooms/${classroom.classroomId}?tab=members`);
    await expect(page.getByRole("main").getByText(newName)).toBeVisible({ timeout: 15_000 });
  } finally {
    await context.close();
  }
});

test("the settings password card shows the 15-128 rule before input on the new-password field (#612)", async ({
  browser,
  request,
}) => {
  const student = await openSessionAs(browser, request, "student", "/settings?section=account");
  const hint = student.page.getByText(uiText("password_length_hint", { min: 15, max: 128 }));
  await expect(hint).toBeVisible();
  const hintId = await hint.getAttribute("id");
  await expect(student.page.getByLabel(uiText("password_new"))).toHaveAttribute(
    "aria-describedby",
    hintId ?? "missing-hint-id",
  );
  await expect(student.page.getByLabel(uiText("password_current"))).not.toHaveAttribute(
    "aria-describedby",
    hintId ?? "missing-hint-id",
  );
  await closeSession(student);
});

test("password change rejects a wrong current password (#519)", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/settings?section=account");
  await student.page.getByLabel(uiText("password_current")).fill("not-the-password");
  await student.page.getByLabel(uiText("password_new")).fill(STRONG_E2E_PASSWORD);
  await student.page
    .getByRole("button", { name: uiText("common_save") })
    .last()
    .click();
  await expect(student.page.getByRole("alert").first()).toBeVisible();
  await closeSession(student);
});

test("password change flags a short new password and clears the alert once it reaches the minimum (#1067)", async ({
  browser,
  request,
}) => {
  const student = await openSessionAs(browser, request, "student", "/settings?section=account");
  const shortAlert = student.page
    .getByRole("alert")
    .filter({ hasText: uiText("api_err_password_too_short", { min: PASSWORD_MIN }) });
  await student.page.getByLabel(uiText("password_new")).fill("abcdefghijklmn");
  await expect(shortAlert).toBeVisible();
  await expect(student.page.getByLabel(uiText("password_new"))).toHaveAttribute("aria-invalid", "true");
  await student.page.getByLabel(uiText("password_new")).fill(STRONG_E2E_PASSWORD);
  await expect(shortAlert).toBeHidden();
  await expect(student.page.getByLabel(uiText("password_new"))).not.toHaveAttribute("aria-invalid", "true");
  await closeSession(student);
});

test("locale choice is stored on the account and adopted on a fresh sign-in (#713, #716)", async ({
  browser,
  request,
}) => {
  const student = await openSessionAsEmail(browser, request, "student-e@socrates.tw", "/settings?section=general");
  await student.page.getByRole("combobox", { name: uiText("settings_lang") }).selectOption("en");
  await expect(student.page.locator("html")).toHaveAttribute("lang", "en");
  await closeSession(student);

  const fresh = await browser.newContext({ locale: "zh-TW", timezoneId: "Asia/Taipei" });
  const page = await fresh.newPage();
  await goto(page, "/");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
  await goto(page, "/login");
  await page.getByLabel(uiText("login_email")).fill("student-e@socrates.tw");
  await page.getByLabel(uiText("login_password")).fill(await fixturePassword(request));
  await page.getByRole("button", { name: uiText("login_title"), exact: true }).click();
  await expect(page).toHaveURL(/\/classrooms\?view=/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: uiTextIn("en", "classrooms_enrolled"), level: 1 })).toBeVisible();
  await fresh.close();
});

test("a Japanese fixture saves ja on the account and restores it after a fresh sign-in (#786)", async ({
  browser,
  request,
  page,
}) => {
  const email = "student-d@socrates.tw";
  const student = await openSessionAsEmail(browser, request, email, "/classrooms", { locale: "ja" });
  try {
    const profile = await student.context.request.get("/api/me/profile");
    expect(profile.status()).toBe(200);
    expect(await profile.json()).toMatchObject({ lang: "ja" });
    await expect(student.page.locator("html")).toHaveAttribute("lang", "ja");
  } finally {
    await closeSession(student);
  }

  await goto(page, "/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
  await page.getByLabel(uiText("login_email")).fill(email);
  await page.getByLabel(uiText("login_password")).fill(await fixturePassword(request));
  await page.getByRole("button", { name: uiText("login_title"), exact: true }).click();
  await expect(page).toHaveURL(/\/classrooms\?view=/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { name: uiTextIn("ja", "classrooms_enrolled"), level: 1 })).toBeVisible();
});

test("classrooms viewpoint preference is applied on the next visit (#649)", async ({ browser, request }) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/settings?section=general");
  const tabs = teacher.page.getByRole("tablist", { name: uiText("settings_viewpoint") });
  await tabs.getByRole("tab", { name: uiText("nav_classrooms_enrolled") }).click();
  await goto(teacher.page, "/classrooms");
  await expect(teacher.page).toHaveURL(/view=enrolled/);
  await goto(teacher.page, "/settings?section=general");
  await teacher.page
    .getByRole("tablist", { name: uiText("settings_viewpoint") })
    .getByRole("tab", { name: uiText("nav_classrooms_manage") })
    .click();
  await goto(teacher.page, "/classrooms");
  await expect(teacher.page).toHaveURL(/view=teaching/);
  await expect(teacher.page.getByRole("button", { name: uiText("nav_setup") })).toBeVisible();
  await closeSession(teacher);
});

test("admin key editor exposes the quota window picker and per-leg limit chips (#476)", async ({
  browser,
  request,
  adminApi,
}) => {
  const key = await createAdminKey(adminApi, {
    provider: "openai",
    key: uniqueName("sk-e2e-476-"),
    quotaWindow: "weekly",
  });
  try {
    const catalog = await adminKeyProviderModels(adminApi, "openai");
    const model = catalog[0]?.id;
    expect(model).toBeTruthy();
    if (model === undefined) return;
    await upsertAdminKeyModel(adminApi, key.id, { model });

    const admin = await openSessionAs(browser, request, "admin", "/admin?tab=providers");
    await admin.page.getByRole("button").filter({ hasText: "openai" }).first().click();
    const picker = admin.page.getByRole("group", { name: uiText("settings_keys_quota_window") });
    await expect(picker).toBeVisible({ timeout: 15_000 });
    await expect(picker.getByRole("button", { name: uiText("settings_keys_window_weekly") })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await picker.getByRole("button", { name: uiText("settings_keys_window_rolling7d") }).click();
    await expect(picker.getByRole("button", { name: uiText("settings_keys_window_rolling7d") })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(
      admin.page.getByRole("button", { name: `${uiText("settings_keys_rpm_edit")} ${model}` }),
    ).toBeVisible();
    await expect(
      admin.page.getByRole("button", { name: `${uiText("settings_keys_spend_cap_edit")} ${model}` }),
    ).toBeVisible();
    await closeSession(admin);
  } finally {
    await deleteAdminKey(adminApi, key.id);
  }
});

test("BYOK key form never hints at a sk- prefixed key (#660)", async ({ browser, request }) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/settings?section=keys");
  await teacher.page.getByRole("button", { name: uiText("settings_keys_add_title") }).click();
  const sheet = teacher.page.getByRole("dialog", { name: uiText("settings_keys_add_title") });
  await expect(sheet).toBeVisible();
  await sheet.getByLabel(uiText("settings_keys_find")).fill("openai");
  await sheet
    .getByRole("button", { name: /openai/i })
    .first()
    .click();
  const keyField = sheet.getByLabel(uiText("settings_keys_key"));
  await expect(keyField).toBeVisible({ timeout: 15_000 });
  const placeholder = await keyField.getAttribute("placeholder");
  expect(placeholder).toBeTruthy();
  expect(placeholder).not.toMatch(/sk-/);
  const sheetText = await sheet.textContent();
  expect(sheetText).not.toMatch(/sk-[A-Za-z0-9]{8,}/);
  await closeSession(teacher);
});

test("BYOK model picker pre-lists the whole provider catalog before search input (#768)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const catalog = await keyProviderModels(teacherApi, "openrouter");
  expect(catalog.length).toBeGreaterThan(1);
  const first = catalog[0];
  const last = catalog[catalog.length - 1];
  if (!first || !last) throw new Error("openrouter catalog must have models");
  const engineAccounts: Record<string, string> = {
    chromium: "chen@socrates.tw",
    firefox: "student-d@socrates.tw",
    webkit: "student-e@socrates.tw",
  };
  const email = engineAccounts[browser.browserType().name()] ?? "chen@socrates.tw";
  const teacher = await openSessionAsEmail(browser, request, email, "/classrooms");
  const api = teacher.context.request;
  await api.delete("/api/settings/keys/openrouter");
  const page = teacher.page;
  await goto(page, "/settings?section=keys");
  try {
    await page.getByRole("button", { name: uiText("settings_keys_add_provider") }).click();
    const sheet = page.getByRole("dialog", { name: uiText("settings_keys_add_title") });
    await sheet.getByLabel(uiText("settings_keys_find")).fill("openrouter");
    await sheet
      .getByRole("button", { name: /openrouter/i })
      .first()
      .click();
    await sheet.getByLabel(uiText("settings_keys_key")).fill("e2e-model-picker-fake-key");
    await sheet.getByRole("button", { name: uiText("settings_keys_save") }).click();

    const search = page.getByLabel(uiText("settings_keys_search_model"));
    const picker = search.locator("xpath=ancestor::div[1]").getByRole("list");
    const firstButton = page.getByRole("button", { name: `${first.id} ${first.name}` });
    await expect(firstButton).toBeVisible();
    await expect(page.getByRole("button", { name: `${last.id} ${last.name}` })).toBeVisible();
    await expect(picker.getByRole("button")).toHaveCount(catalog.length);

    const target = [...catalog]
      .reverse()
      .find((model) =>
        catalog.every(
          (other) =>
            other.id === model.id ||
            !(
              other.id.toLowerCase().includes(model.id.toLowerCase()) ||
              other.name.toLowerCase().includes(model.id.toLowerCase())
            ),
        ),
      );
    if (!target) throw new Error("openrouter catalog has no uniquely filterable model");
    await search.fill(target.id);
    await expect(picker.getByRole("button")).toHaveCount(1);
    const targetButton = page.getByRole("button", { name: `${target.id} ${target.name}` });
    await expect(targetButton).toBeVisible();

    await targetButton.click();
    await expect(page.getByText(uiText("settings_keys_one_model"))).toBeVisible();
    await expect(search).toHaveValue("");
    await expect(picker.getByRole("button")).toHaveCount(catalog.length - 1);
    await expect(targetButton).toBeHidden();

    await page.getByRole("button", { name: uiText("settings_keys_delete") }).click();
    await page.getByRole("button", { name: uiText("settings_keys_confirm_remove"), exact: true }).click();
    await expect(page.getByText(uiText("settings_keys_empty"))).toBeVisible();
  } finally {
    await api.delete("/api/settings/keys/openrouter");
    await closeSession(teacher);
  }
});

test("settings tour can be replayed from the general section (#489)", async ({ browser, request }) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/settings?section=general");
  await teacher.page.getByRole("button", { name: uiText("settings_tour_replay") }).click();
  await expect(teacher.page.getByText(uiText("tour_classrooms_body"))).toBeVisible({ timeout: 15_000 });
  await teacher.page.getByRole("button", { name: uiText("tour_skip") }).click();
  await expect(teacher.page.getByText(uiText("tour_classrooms_body"))).toBeHidden();
  await closeSession(teacher);
});

test("settings sound card renders, toggles, and persists across reload (#129)", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/settings?section=general");
  const soundToggle = student.page.getByRole("switch", { name: uiText("settings_sound_toggle") });
  await expect(soundToggle).toBeVisible();
  await expect(soundToggle).not.toBeChecked();
  const row = soundToggle.locator("..");
  await expect(row.getByText(uiText("settings_sound_off"), { exact: true })).toBeVisible();

  await soundToggle.click();
  await expect(soundToggle).toBeChecked();
  await expect(row.getByText(uiText("settings_sound_on"), { exact: true })).toBeVisible();
  const volume = student.page.getByLabel(uiText("settings_sound_volume"));
  await expect(volume).toBeEnabled();
  await volume.fill("60");

  await student.page.reload();
  const reloadedToggle = student.page.getByRole("switch", { name: uiText("settings_sound_toggle") });
  await expect(reloadedToggle).toBeChecked();
  await expect(student.page.getByLabel(uiText("settings_sound_volume"))).toHaveValue("60");

  await reloadedToggle.click();
  await expect(reloadedToggle).not.toBeChecked();
  await expect(row.getByText(uiText("settings_sound_off"), { exact: true })).toBeVisible();
  await closeSession(student);
});

test("usage observation dashboard renders for admins (#686, #626)", async ({ browser, request, adminApi }) => {
  const totals = await usageTotals(adminApi, "admin");
  expect(totals.requests).toBeGreaterThanOrEqual(0);
  const admin = await openSessionAs(browser, request, "admin", "/admin?tab=usage");
  await expect(admin.page.getByText(uiText("usage_panel_title"))).toBeVisible({ timeout: 15_000 });
  await expect(admin.page.getByText(uiText("usage_empty")).first()).toBeVisible();
  await closeSession(admin);
});

test("admin system health panel renders readable ledger and storage status (#753)", async ({ browser, request }) => {
  const admin = await openSessionAs(browser, request, "admin", "/admin?tab=providers");
  await expect(admin.page.getByText(uiText("health_panel_title"))).toBeVisible({ timeout: 15_000 });
  await expect(admin.page.getByText(uiText("health_ledger_title"))).toBeVisible();
  await expect(admin.page.getByText(uiText("health_storage_title"))).toBeVisible();
  await expect(admin.page.getByText(/10\.00 GB/).first()).toBeVisible();
  const panel = admin.page.getByTestId("admin-system-health");
  await expect(panel).toBeVisible();
  const panelText = await panel.textContent();
  expect(panelText).not.toMatch(/\brate_limit\b|\bquota\b|\binternal_error\b/);
  await closeSession(admin);
});

test("admin console renders overview, users, audit, topics, and providers; students are redirected (#800, #359)", async ({
  browser,
  request,
  adminApi,
}) => {
  const admin = await openSessionAs(browser, request, "admin", "/admin");
  await expect(
    admin.page.getByRole("heading", { name: `${uiText("admin_eyebrow")} ${uiText("admin_tab_overview")}` }),
  ).toBeVisible();
  await expect(admin.page.getByText(uiText("admin_stat_users"))).toBeVisible();
  await expect(admin.page.getByRole("main").getByText(uiText("admin_stat_classrooms"), { exact: true })).toBeVisible();

  const newUserName = `批量建立 ${uniqueName("admin")}`;
  await goto(admin.page, "/admin?tab=users");
  const createForm = admin.page.locator("form").filter({ has: admin.page.getByLabel(uiText("admin_create_name")) });
  await createForm.getByLabel(uiText("admin_create_name")).fill(newUserName);
  await createForm.getByLabel(uiText("admin_create_email")).fill(`${uniqueName("bulk")}@socrates.tw`);
  await createForm.getByLabel(uiText("admin_create_password")).fill(STRONG_E2E_PASSWORD);
  await createForm.getByRole("button", { name: uiText("admin_create_submit") }).click();
  await expect(admin.page.getByText(uiText("admin_create_done", { name: newUserName }))).toBeVisible({
    timeout: 15_000,
  });
  await expect(admin.page.getByText(newUserName).last()).toBeVisible();

  await goto(admin.page, "/admin?tab=audit");
  await expect(admin.page.getByLabel(uiText("admin_audit_target"))).toBeVisible();
  const actions = await adminActions(adminApi);
  await expect(actions.items.length).toBeGreaterThan(0);

  await goto(admin.page, "/admin?tab=topics");
  await expect(admin.page.getByRole("button", { name: uiText("admin_topic_create") })).toBeVisible();

  await goto(admin.page, "/admin?tab=providers");
  await expect(admin.page.getByText(uiText("admin_providers_pool_title"))).toBeVisible();
  await expect(admin.page.getByText(uiText("admin_providers_chain_title"))).toBeVisible();
  await closeSessions([admin]);

  const student = await openSessionAs(browser, request, "student", "/admin");
  await expect(student.page).toHaveURL(/\/classrooms/);
  await closeSession(student);
});

test("admin provider console shows the teacher key quota water level (#360)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const keyText = `sk-e2e-${uniqueName("quota")}`;
  const upserted = await teacherApi.put("/api/settings/keys/openrouter", {
    data: { key: keyText, monthlyQuotaUsd: 50 },
  });
  expect(upserted.status(), "upsert teacher key").toBe(200);
  try {
    const admin = await openSessionAs(browser, request, "admin", "/admin?tab=providers");
    await expect(admin.page.getByText(uiText("admin_providers_teacher_title"))).toBeVisible();
    const level = admin.page.getByText(uiText("admin_providers_quota_level", { n: 0 }));
    await expect(level).toBeVisible();
    await expect(admin.page.getByText(`····${keyText.slice(-4)}`)).toBeVisible();
    expect(await admin.page.getByRole("main").textContent()).not.toContain(keyText);
    await closeSession(admin);
  } finally {
    const removed = await teacherApi.delete("/api/settings/keys/openrouter");
    expect([204, 404], "remove teacher key").toContain(removed.status());
  }
});

test("admin bulk-creates accounts from CSV and reports per-row conflicts (#800)", async ({ browser, request }) => {
  const admin = await openSessionAs(browser, request, "admin", "/admin?tab=users");
  await expect(
    admin.page.getByRole("heading", { name: `${uiText("admin_eyebrow")} ${uiText("admin_tab_users")}` }),
  ).toBeVisible();

  const stamp = uniqueName("bulk");
  const firstEmail = `${stamp}-a@socrates.tw`;
  const secondEmail = `${stamp}-b@socrates.tw`;
  const csv = [
    "",
    `批量一號,${firstEmail}`,
    `批量二號,${secondEmail},${STRONG_E2E_PASSWORD}`,
    `批量重複,${firstEmail}`,
  ].join("\n");
  await admin.page.getByLabel(uiText("admin_bulk_title")).fill(csv);
  await admin.page.getByRole("button", { name: uiText("admin_bulk_submit", { count: 3 }) }).click();

  await expect(admin.page.getByText(uiText("admin_bulk_done", { created: 2, failed: 1 }))).toBeVisible({
    timeout: 15_000,
  });
  const generatedRow = admin.page
    .getByRole("listitem")
    .filter({ hasText: firstEmail })
    .filter({ hasText: uiText("admin_bulk_temp_password") });
  await expect(generatedRow).toBeVisible();
  await expect(generatedRow.getByText(uiText("admin_bulk_temp_password"))).toBeVisible();
  await expect(generatedRow.locator("code")).toHaveText(
    /^[abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/,
  );
  await expect(admin.page.getByRole("listitem").filter({ hasText: secondEmail }).locator("code")).toHaveCount(0);
  await expect(
    admin.page
      .getByRole("listitem")
      .filter({ hasText: uiText("admin_bulk_conflict") })
      .filter({ hasText: uiText("admin_bulk_failed_line", { line: 4 }) })
      .filter({ hasText: firstEmail }),
  ).toBeVisible();

  await closeSession(admin);

  const student = await browser.newContext({ locale: "zh-TW", timezoneId: "Asia/Taipei" });
  const page = await student.newPage();
  await goto(page, "/login");
  await page.getByLabel(uiText("login_email")).fill(secondEmail);
  await page.getByLabel(uiText("login_password")).fill(STRONG_E2E_PASSWORD);
  await page.getByRole("button", { name: uiText("login_title"), exact: true }).click();
  await expect(page).toHaveURL(/\/classrooms\?view=enrolled/);
  await student.close();
});

test("teacher keys section shows the usage observation panel (#711)", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("usage-live"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "用量題",
    statement: "用量觀測的直播",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "平台鏈的用量也應該被觀測。");
  await closeSessions([student]);

  const teacher = await openSessionAs(browser, request, "teacher", "/settings?section=keys");
  await expect(teacher.page.getByText(uiText("usage_panel_title"))).toBeVisible({ timeout: 15_000 });
  await closeSession(teacher);
});

test("monthly spend statement appears on the keys page once a provider key exists (#446)", async ({
  browser,
  adminApi,
}) => {
  const email = `${uniqueName("monthly")}@socrates.tw`;
  const password = STRONG_E2E_PASSWORD;
  const created = await adminApi.post("/api/admin/users", {
    data: { name: uniqueName("月報表"), email, password },
  });
  expect(created.status()).toBe(201);

  const context = await browser.newContext({ baseURL: BASE_URL, locale: "zh-TW", timezoneId: "Asia/Taipei" });
  const page = await context.newPage();
  const login = await context.request.post("/api/auth/login", { data: { email, password } });
  expect(login.status()).toBe(200);

  await goto(page, "/settings?section=keys");
  await expect(page.getByText(uiText("usage_month_title"))).toHaveCount(0);

  const added = await context.request.put("/api/settings/keys/openrouter", {
    data: { key: "sk-e2e-monthly-000001" },
  });
  expect(added.status()).toBe(200);

  await goto(page, "/settings?section=keys");
  await expect(page.getByText(uiText("usage_month_title"))).toBeVisible({ timeout: 15_000 });
  const now = new Date();
  const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  await expect(page.getByText(uiText("usage_month_label", { month }))).toBeVisible();
  await expect(page.getByText(uiText("usage_month_empty"))).toBeVisible();
  await context.close();
});
