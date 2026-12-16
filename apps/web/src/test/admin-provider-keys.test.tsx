import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AdminKeyStatus } from "@socrates/contract";
import { AdminProviderKeys } from "@/components/AdminProviderKeys";
import { setLocale } from "@/i18n";

const calls = vi.hoisted(() => ({
  listAdminKeys: vi.fn(),
  orderAdminKeys: vi.fn().mockResolvedValue(undefined),
  approveAdminKeyZdr: vi.fn().mockResolvedValue(undefined),
  createAdminKey: vi.fn().mockResolvedValue({ id: "ak_new" }),
  adminTeacherKeys: vi.fn().mockResolvedValue([]),
  setAdminTeacherKeyDisabled: vi.fn().mockResolvedValue(undefined),
  adminPlatformChain: vi.fn(),
  listKeyProviders: vi.fn().mockResolvedValue([]),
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
      providers: vi.fn().mockResolvedValue([]),
    },
  },
}));

const adminKey: AdminKeyStatus = {
  id: "ak_1",
  provider: "openrouter",
  last4: "abcd",
  maxConcurrency: null,
  monthlyQuotaUsd: null,
  monthCostUsd: 0,
  monthTokens: 0,
  sortOrder: 0,
  updatedAt: "2026-12-01T00:00:00.000Z",
  zdr: { status: "unverified" },
  models: [{ model: "z-ai/glm-4.7-flash", maxConcurrency: null, sortOrder: 0 }],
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

const expandRow = async () => {
  await screen.findByText("openrouter");
  fireEvent.click(screen.getByRole("button", { expanded: false }));
  await screen.findByRole("button", { name: "openai/gpt-5.2 GPT-5.2" });
};

beforeEach(() => {
  setLocale("en");
  calls.listAdminKeys.mockResolvedValue([adminKey]);
  calls.adminPlatformChain.mockResolvedValue({ mode: "static", members: [] });
  calls.adminKeyProviderModels.mockResolvedValue(modelCatalog);
  calls.putAdminKeyModel.mockClear();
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
