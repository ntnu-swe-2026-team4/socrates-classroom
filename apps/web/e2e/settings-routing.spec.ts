import { goto } from "./utils/navigate";
import { expect, test } from "./utils/fixtures";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { openSessionAsEmail, closeSession, type Session } from "./utils/server";

async function seedOpenRouterKey(session: Session): Promise<void> {
  const api = session.context.request;
  const key = await api.put("/api/settings/keys/openrouter", { data: { key: "sk-or-e2e-routing-0001" } });
  expect(key.status(), "upsert openrouter key").toBe(200);
  const model = await api.put("/api/settings/keys/openrouter/models", { data: { model: "z-ai/glm-4.7-flash" } });
  expect(model.status(), "upsert openrouter model").toBe(200);
}

test("teacher creates, wires, renames and deletes a routing group (#472)", async ({ browser, request }) => {
  const session = await openSessionAsEmail(browser, request, "chen@socrates.tw", "/settings?section=routing");
  const { page } = session;
  await seedOpenRouterKey(session);

  const name = uniqueName("主鏈");
  await page.getByLabel(uiText("settings_routing_group_name")).fill(name);
  await page.getByRole("button", { name: uiText("settings_routing_add_group") }).click();
  const groupButton = page.getByRole("button", { name: `${uiText("settings_routing_rename")} ${name}` });
  await expect(groupButton).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(uiText("settings_routing_strategy_order"))).toBeVisible();
  await expect(page.getByText(uiText("settings_routing_no_models"))).toBeHidden();

  const providerSelect = page.getByLabel(uiText("settings_routing_member_provider"));
  await providerSelect.selectOption("openrouter");
  const modelSelect = page.getByLabel(uiText("settings_routing_member_model"));
  await modelSelect.selectOption("z-ai/glm-4.7-flash");
  await page.getByRole("button", { name: uiText("settings_routing_add_member") }).click();
  await expect(
    page.getByRole("button", { name: `${uiText("settings_routing_remove_member")} z-ai/glm-4.7-flash` }),
  ).toBeVisible({ timeout: 15_000 });

  const interactiveSelect = page.getByLabel(uiText("settings_routing_class_interactive"));
  await interactiveSelect.selectOption({ label: name });
  await expect(page.getByText(uiText("settings_routing_class_interactive"))).toHaveCount(2);

  const renamed = `${name}-改名`;
  await groupButton.click();
  const renameField = page.getByLabel(uiText("settings_routing_group_name")).first();
  await renameField.fill(renamed);
  await page.getByRole("button", { name: uiText("settings_routing_save") }).click();
  await expect(page.getByRole("button", { name: `${uiText("settings_routing_rename")} ${renamed}` })).toBeVisible({
    timeout: 15_000,
  });

  await page.getByRole("button", { name: `${uiText("settings_routing_delete")} ${renamed}` }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: uiText("settings_keys_confirm_remove") }).click();
  await expect(page.getByRole("button", { name: `${uiText("settings_routing_rename")} ${renamed}` })).toBeHidden({
    timeout: 15_000,
  });
  await expect(interactiveSelect).toHaveValue("");

  await goto(page, "/settings?section=routing");
  await expect(page.getByRole("button", { name: `${uiText("settings_routing_rename")} ${renamed}` })).toBeHidden();
  await closeSession(session);
});
