import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AdminKeyStatus, AdminProviderChain, AdminTeacherKeyStatus } from "@socrates/contract";
import { AdminProviderKeys } from "@/components/AdminProviderKeys";
import { setLocale } from "@/i18n";
import { quotaLevelOf } from "@/lib/providers";

const calls = vi.hoisted(() => ({
  listAdminKeys: vi.fn(),
  orderAdminKeys: vi.fn().mockResolvedValue(undefined),
  approveAdminKeyZdr: vi.fn().mockResolvedValue(undefined),
  createAdminKey: vi.fn().mockResolvedValue({ id: "ak_new" }),
  adminTeacherKeys: vi.fn().mockResolvedValue([]),
  setAdminTeacherKeyDisabled: vi.fn().mockResolvedValue(undefined),
  adminPlatformChain: vi.fn(),
  keyProviders: vi.fn().mockResolvedValue([]),
  adminKeyProviderModels: vi.fn(),
  putAdminKeyModel: vi.fn().mockResolvedValue({ id: "ak_1", provider: "openrouter", model: "", maxConcurrency: null }),
  orderAdminKeyModels: vi.fn().mockResolvedValue(undefined),
  updateAdminKey: vi.fn().mockResolvedValue({ id: "ak_1" }),
  deleteAdminKey: vi.fn().mockResolvedValue(undefined),
  deleteAdminKeyModel: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  client: {
    platform: {
      keys: {
        list: calls.listAdminKeys,
        order: calls.orderAdminKeys,
        zdr: calls.approveAdminKeyZdr,
        create: calls.createAdminKey,
        providerModels: calls.adminKeyProviderModels,
        modelUpsert: calls.putAdminKeyModel,
        modelsOrder: calls.orderAdminKeyModels,
        update: calls.updateAdminKey,
        remove: calls.deleteAdminKey,
        modelRemove: calls.deleteAdminKeyModel,
      },
      teacherKeys: {
        list: calls.adminTeacherKeys,
        setDisabled: calls.setAdminTeacherKeyDisabled,
        platformChain: calls.adminPlatformChain,
      },
    },
    teacherKeys: {
      providers: calls.keyProviders,
    },
  },
}));

const surveyRow: AdminTeacherKeyStatus = {
  userId: "u_fx_teacher",
  userName: "Ada Lovelace",
  userEmail: "ada@socrates.tw",
  provider: "openrouter",
  last4: "abcd",
  disabled: false,
  disabledAt: null,
  monthlyQuotaUsd: 50,
  quotaWindow: "monthly",
  monthCostUsd: 32,
  monthTokens: 12000,
  updatedAt: "2026-12-01T00:00:00.000Z",
  models: [{ model: "z-ai/glm-4.7-flash", sortOrder: 0 }],
};

const adminKey: AdminKeyStatus = {
  id: "ak_1",
  provider: "anthropic",
  last4: "zzzz",
  maxConcurrency: null,
  monthlyQuotaUsd: null,
  quotaWindow: "monthly",
  monthCostUsd: 0,
  monthTokens: 0,
  sortOrder: 0,
  updatedAt: "2026-12-01T00:00:00.000Z",
  zdr: { status: "unverified" },
  models: [{ model: "z-ai/glm-4.7-flash", maxConcurrency: null, rpmLimit: null, spendCapMonthly: null, sortOrder: 0 }],
};

const chain: AdminProviderChain = {
  mode: "static",
  members: [
    { provider: "openrouter", model: "z-ai/glm-4.7-flash", credential: "teacher", maxConcurrency: 2, priority: 10 },
  ],
};

const modelCatalog = [
  { id: "z-ai/glm-4.7-flash", name: "GLM-4.7 Flash" },
  { id: "z-ai/glm-5.3", name: "GLM-5.3" },
  { id: "openai/gpt-5.2", name: "GPT-5.2" },
];

const candidate = (model: string, name: string) => screen.getByRole("button", { name: `${model} ${name}` });

function renderAdminKeys() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminProviderKeys />
    </QueryClientProvider>,
  );
}

const renderConsole = renderAdminKeys;

const expandRow = async () => {
  await screen.findByText("anthropic");
  fireEvent.click(screen.getByRole("button", { expanded: false }));
  await screen.findByRole("button", { name: "openai/gpt-5.2 GPT-5.2" });
};

const alertTexts = () => screen.getAllByRole("alert").map((el) => el.textContent);
const levelAt = (label: string) => screen.getByText(label);
const fillWidth = (label: string) => levelAt(label)?.firstElementChild?.firstElementChild?.getAttribute("style");

beforeEach(() => {
  setLocale("en");
  calls.listAdminKeys.mockResolvedValue([adminKey]);
  calls.adminTeacherKeys.mockResolvedValue([surveyRow]);
  calls.adminPlatformChain.mockResolvedValue(chain);
  calls.keyProviders.mockResolvedValue([]);
  calls.adminKeyProviderModels.mockResolvedValue(modelCatalog);
  calls.setAdminTeacherKeyDisabled.mockResolvedValue(undefined);
  for (const mock of Object.values(calls)) mock.mockClear();
});

afterEach(() => {
  cleanup();
});

test("#768: the admin pool picker lists every catalog model before anything is typed", async () => {
  renderAdminKeys();
  await expandRow();
  expect(candidate("z-ai/glm-5.3", "GLM-5.3")).toBeTruthy();
  expect(candidate("openai/gpt-5.2", "GPT-5.2")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "z-ai/glm-4.7-flash GLM-4.7 Flash" })).toBeNull();
});

test("picking a listed model adds it to the admin key and clears the query", async () => {
  renderAdminKeys();
  await expandRow();
  fireEvent.click(candidate("z-ai/glm-5.3", "GLM-5.3"));
  await waitFor(() => expect(calls.putAdminKeyModel).toHaveBeenCalledWith({ id: "ak_1", model: "z-ai/glm-5.3" }));
  expect(screen.getByLabelText<HTMLInputElement>("Search models…").value).toBe("");
});

test("quota water level maps spend to percent, clamps the level, and warns from 80%", () => {
  expect(quotaLevelOf(32, 50)).toEqual({ percent: 64, level: 64, warn: false });
  expect(quotaLevelOf(0, 50)).toEqual({ percent: 0, level: 0, warn: false });
  expect(quotaLevelOf(40, 50)).toEqual({ percent: 80, level: 80, warn: true });
  expect(quotaLevelOf(79.9, 100)).toEqual({ percent: 80, level: 80, warn: true });
  expect(quotaLevelOf(120, 50)).toEqual({ percent: 240, level: 100, warn: true });
});

test("survey row shows usage, quota water level, owner, and last4-only material", async () => {
  renderConsole();
  expect(await screen.findByText("Ada Lovelace")).toBeTruthy();
  expect(screen.getByText("This month 32.00 / 12000 tokens")).toBeTruthy();
  const level = levelAt("Quota 64%");
  expect(level?.className).toContain("text-moss");
  expect(level?.className).not.toContain("text-flag");
  expect(fillWidth("Quota 64%")).toBe("width: 64%;");
  expect(screen.getByText("····abcd")).toBeTruthy();
  expect(screen.queryByText(/sk-/)).toBeNull();
});

test("survey row at or beyond 80% of quota flips the water level to the warning tone", async () => {
  calls.adminTeacherKeys.mockResolvedValue([{ ...surveyRow, monthCostUsd: 45 }]);
  renderConsole();
  expect(await screen.findByText("Quota 90%")).toBeTruthy();
  expect(levelAt("Quota 90%")?.className).toContain("text-flag");
  expect(levelAt("Quota 90%")?.className).not.toContain("text-moss");
  expect(fillWidth("Quota 90%")).toBe("width: 90%;");
});

test("survey row over quota keeps the displayed percent and fills the bar fully", async () => {
  calls.adminTeacherKeys.mockResolvedValue([{ ...surveyRow, monthCostUsd: 60 }]);
  renderConsole();
  expect(await screen.findByText("Quota 120%")).toBeTruthy();
  expect(fillWidth("Quota 120%")).toBe("width: 100%;");
});

test("teacher keys without a quota render no water level and say so", async () => {
  calls.adminTeacherKeys.mockResolvedValue([{ ...surveyRow, monthlyQuotaUsd: null }]);
  renderConsole();
  expect(await screen.findByText("No quota")).toBeTruthy();
  expect(screen.queryByText(/^Quota \d+%$/)).toBeNull();
});

test("suspending a teacher key confirms and calls the disable endpoint", async () => {
  renderConsole();
  fireEvent.click(await screen.findByRole("button", { name: "Suspend" }));
  const dialog = screen.getByRole("alertdialog");
  expect(within(dialog).getByText("Suspend Ada Lovelace's openrouter key?")).toBeTruthy();
  expect(calls.setAdminTeacherKeyDisabled).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Suspend" }));
  await waitFor(() =>
    expect(calls.setAdminTeacherKeyDisabled).toHaveBeenCalledWith({
      userId: "u_fx_teacher",
      provider: "openrouter",
      disabled: true,
    }),
  );
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  await waitFor(() => expect(calls.adminTeacherKeys).toHaveBeenCalledTimes(2));
});

test("restoring a suspended teacher key confirms and calls the enable endpoint", async () => {
  calls.adminTeacherKeys.mockResolvedValue([{ ...surveyRow, disabled: true, disabledAt: "2026-11-30T00:00:00.000Z" }]);
  renderConsole();
  expect(await screen.findByText("Suspended")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Restore" }));
  const dialog = screen.getByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Restore" }));
  await waitFor(() =>
    expect(calls.setAdminTeacherKeyDisabled).toHaveBeenCalledWith({
      userId: "u_fx_teacher",
      provider: "openrouter",
      disabled: false,
    }),
  );
});

test("a failed toggle surfaces the error alert next to the survey", async () => {
  calls.setAdminTeacherKeyDisabled.mockRejectedValue(new Error("boom"));
  renderConsole();
  fireEvent.click(await screen.findByRole("button", { name: "Suspend" }));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Suspend" }));
  await waitFor(() => expect(alertTexts()).toContain("Something went wrong"));
});

test("a failed survey fetch renders the error instead of a blank section", async () => {
  calls.adminTeacherKeys.mockRejectedValue(new Error("401"));
  renderConsole();
  await waitFor(() => expect(alertTexts()).toContain("Something went wrong"));
  expect(screen.getByText("openrouter")).toBeTruthy();
  expect(screen.getByText("z-ai/glm-4.7-flash")).toBeTruthy();
});

test("an empty survey renders its empty state", async () => {
  calls.adminTeacherKeys.mockResolvedValue([]);
  renderConsole();
  expect(await screen.findByText("No teacher has set a key yet.")).toBeTruthy();
});
