import { AdminUserSchema } from "@socrates/contract";
import { expect, test } from "./utils/fixtures";
import { STRONG_E2E_PASSWORD, setAdminUser } from "./utils/api";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { closeSession, openSessionAs } from "./utils/server";

test("admin searches users and promotes/demotes an admin role (#798)", async ({ browser, request, adminApi }) => {
  const stamp = uniqueName("role");
  const email = `${stamp}@socrates.tw`;
  const name = `角色測試 ${stamp}`;
  const created = await adminApi.post("/api/admin/users", { data: { name, email, password: STRONG_E2E_PASSWORD } });
  expect(created.status(), await created.text()).toBe(201);
  const target = AdminUserSchema.parse(await created.json());
  const adminSession = await openSessionAs(browser, request, "admin", "/admin?tab=users");
  try {
    const page = adminSession.page;
    const search = page.getByLabel(uiText("admin_search_label"));
    await expect(search).toBeVisible({ timeout: 15_000 });
    await search.fill(email);
    const row = page.getByRole("listitem").filter({ hasText: email });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: uiText("admin_promote") }).click();
    await expect(row.getByText(uiText("admin_badge_admin"), { exact: true })).toBeVisible();
    await expect(row.getByRole("button", { name: uiText("admin_demote") })).toBeVisible();
    await row.getByRole("button", { name: uiText("admin_demote") }).click();
    await expect(row.getByText(uiText("admin_badge_admin"), { exact: true })).toHaveCount(0);
    await expect(row.getByRole("button", { name: uiText("admin_promote") })).toBeVisible();
    await search.fill(`missing-${stamp}`);
    await expect(page.getByText(uiText("admin_list_empty"))).toBeVisible();
  } finally {
    await setAdminUser(adminApi, target.id, false);
    await closeSession(adminSession);
  }
});
