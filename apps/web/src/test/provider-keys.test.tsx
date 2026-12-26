import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "@/api";
import { ProviderKeys } from "@/components/ProviderKeys";
import { setLocale } from "@/i18n";
import type { TeacherKeyStatus } from "@socrates/contract";

const calls = vi.hoisted(() => ({
  deleteTeacherKey: vi.fn().mockResolvedValue(undefined),
  deleteTeacherKeyModel: vi.fn().mockResolvedValue(undefined),
  orderTeacherKeys: vi.fn().mockResolvedValue(undefined),
  orderTeacherKeyModels: vi.fn().mockResolvedValue(undefined),
  putTeacherKeyProviderLimit: vi.fn().mockResolvedValue({
    provider: "openrouter",
    maxConcurrency: null,
  }),
  putTeacherKeyMonthlyQuota: vi.fn().mockResolvedValue({
    provider: "openrouter",
    monthlyQuotaUsd: null,
    quotaWindow: "monthly",
  }),
  putTeacherKeyQuotaWindow: vi.fn().mockResolvedValue({
    provider: "openrouter",
    maxConcurrency: null,
    monthlyQuotaUsd: null,
    quotaWindow: "weekly",
  }),
  listTeacherKeys: vi.fn(),
  upsertTeacherKey: vi.fn(),
  listKeyProviders: vi.fn(),
  listKeyProviderModels: vi.fn(),
  putTeacherKeyModel: vi.fn().mockResolvedValue({
    provider: "openrouter",
    model: "",
    maxConcurrency: null,
  }),
}));

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  client: {
    teacherKeys: {
      list: calls.listTeacherKeys,
      providers: calls.listKeyProviders,
      providerModels: calls.listKeyProviderModels,
      remove: calls.deleteTeacherKey,
      modelRemove: calls.deleteTeacherKeyModel,
      order: calls.orderTeacherKeys,
      providerModelsOrder: calls.orderTeacherKeyModels,
      modelUpsert: calls.putTeacherKeyModel,
      upsert: (input: {
        provider: string;
        key?: string;
        maxConcurrency?: number | null;
        monthlyQuotaUsd?: number | null;
        quotaWindow?: "monthly" | "weekly" | "rolling7d";
      }) =>
        "key" in input
          ? calls.upsertTeacherKey(input)
          : "quotaWindow" in input
            ? calls.putTeacherKeyQuotaWindow(input.provider, input.quotaWindow)
            : "monthlyQuotaUsd" in input
              ? calls.putTeacherKeyMonthlyQuota(input.provider, input.monthlyQuotaUsd)
              : calls.putTeacherKeyProviderLimit(input.provider, input.maxConcurrency),
    },
  },
}));

const fixture: TeacherKeyStatus = {
  provider: "openrouter",
  last4: "abcd",
  maxConcurrency: null,
  monthlyQuotaUsd: null,
  quotaWindow: "monthly",
  monthCostUsd: 0,
  monthTokens: 0,
  sortOrder: 0,
  updatedAt: "2026-11-20T00:00:00.000Z",
  models: [{ model: "z-ai/glm-4.7-flash", maxConcurrency: null, rpmLimit: null, spendCapMonthly: null, sortOrder: 0 }],
};

const keyOf = (provider: string, sortOrder: number): TeacherKeyStatus => ({
  ...fixture,
  provider,
  last4: `${provider.slice(0, 4)}${sortOrder}`,
  sortOrder,
  models: [],
});

function renderKeys() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ProviderKeys />
    </QueryClientProvider>,
  );
}

const modelCatalog = [
  { id: "z-ai/glm-4.7-flash", name: "GLM-4.7 Flash" },
  { id: "z-ai/glm-5.3", name: "GLM-5.3" },
  { id: "openai/gpt-5.2", name: "GPT-5.2" },
];

const candidate = (model: string, name: string) => screen.getByRole("button", { name: `${model} ${name}` });

beforeEach(() => {
  setLocale("en");
  calls.listTeacherKeys.mockResolvedValue([fixture]);
  calls.listKeyProviderModels.mockResolvedValue(modelCatalog);
  calls.deleteTeacherKey.mockClear();
  calls.deleteTeacherKeyModel.mockClear();
  calls.orderTeacherKeys.mockClear();
  calls.orderTeacherKeyModels.mockClear();
  calls.putTeacherKeyProviderLimit.mockClear();
  calls.putTeacherKeyMonthlyQuota.mockClear();
  calls.putTeacherKeyQuotaWindow.mockClear();
  calls.upsertTeacherKey.mockClear();
  calls.putTeacherKeyModel.mockClear();
  calls.listKeyProviders.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
});

const expandRow = async () => {
  await screen.findByRole("button", { name: /Drag to reorder/ });
  fireEvent.click(screen.getByRole("button", { expanded: false }));
  await screen.findByRole("button", { name: "Delete provider" });
  await screen.findByRole("button", { name: "openai/gpt-5.2 GPT-5.2" });
};

test("#768: every catalog model is listed before anything is typed", async () => {
  renderKeys();
  await expandRow();
  expect(candidate("z-ai/glm-5.3", "GLM-5.3")).toBeTruthy();
  expect(candidate("openai/gpt-5.2", "GPT-5.2")).toBeTruthy();
  expect(screen.getByLabelText("Search models…")).toBeTruthy();
});

test("the picker never offers a model the key already owns", async () => {
  renderKeys();
  await expandRow();
  expect(screen.queryByRole("button", { name: "z-ai/glm-4.7-flash GLM-4.7 Flash" })).toBeNull();
});

test("typing narrows the pre-listed options by id and name", async () => {
  renderKeys();
  await expandRow();
  const input = screen.getByLabelText("Search models…");
  fireEvent.change(input, { target: { value: "gpt" } });
  expect(candidate("openai/gpt-5.2", "GPT-5.2")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "z-ai/glm-5.3 GLM-5.3" })).toBeNull();
  fireEvent.change(input, { target: { value: "GLM" } });
  expect(candidate("z-ai/glm-5.3", "GLM-5.3")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "openai/gpt-5.2 GPT-5.2" })).toBeNull();
});

test("a query with no matches reports it instead of rendering an empty list", async () => {
  renderKeys();
  await expandRow();
  fireEvent.change(screen.getByLabelText("Search models…"), { target: { value: "gemini" } });
  expect(screen.getByText("No matching model")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "z-ai/glm-5.3 GLM-5.3" })).toBeNull();
});

test("picking a listed model adds it and clears the query", async () => {
  renderKeys();
  await expandRow();
  fireEvent.click(candidate("z-ai/glm-5.3", "GLM-5.3"));
  await waitFor(() =>
    expect(calls.putTeacherKeyModel).toHaveBeenCalledWith({ provider: "openrouter", model: "z-ai/glm-5.3" }),
  );
  expect(screen.getByLabelText<HTMLInputElement>("Search models…").value).toBe("");
});

test("adding a model from the pre-listed options makes it disappear from the picker", async () => {
  calls.listTeacherKeys.mockResolvedValue([
    {
      ...fixture,
      models: [
        { model: "z-ai/glm-4.7-flash", maxConcurrency: null, sortOrder: 0 },
        { model: "z-ai/glm-5.3", maxConcurrency: null, sortOrder: 1 },
      ],
    },
  ]);
  renderKeys();
  await expandRow();
  expect(candidate("openai/gpt-5.2", "GPT-5.2")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "z-ai/glm-5.3 GLM-5.3" })).toBeNull();
});

test("#471: the key field hints at no particular provider's key format", async () => {
  renderKeys();
  await expandRow();
  const field = screen.getByLabelText("Replace key");
  expect(field.getAttribute("placeholder")).toBe("Paste the key your provider gave you");
  for (const input of document.querySelectorAll("input[placeholder]")) {
    expect(input.getAttribute("placeholder")).not.toMatch(/^sk-/);
  }
});

test("deleting a provider asks for confirmation and only then calls the API", async () => {
  renderKeys();
  await expandRow();
  fireEvent.click(screen.getByRole("button", { name: "Delete provider" }));
  expect(screen.getByRole("alertdialog")).toBeTruthy();
  expect(calls.deleteTeacherKey).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await waitFor(() => expect(calls.deleteTeacherKey).toHaveBeenCalledWith({ provider: "openrouter" }));
});

test("canceling the provider delete leaves the row untouched", async () => {
  renderKeys();
  await expandRow();
  fireEvent.click(screen.getByRole("button", { name: "Delete provider" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(calls.deleteTeacherKey).not.toHaveBeenCalled();
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

test("removing a model entry asks for confirmation and names the model", async () => {
  renderKeys();
  await expandRow();
  fireEvent.click(screen.getByRole("button", { name: "Remove model z-ai/glm-4.7-flash" }));
  expect(screen.getByRole("alertdialog")).toBeTruthy();
  expect(calls.deleteTeacherKeyModel).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await waitFor(() =>
    expect(calls.deleteTeacherKeyModel).toHaveBeenCalledWith({ provider: "openrouter", model: "z-ai/glm-4.7-flash" }),
  );
});

test("saving an invalid concurrency limit shows an inline error and keeps the editor open", async () => {
  renderKeys();
  await expandRow();
  fireEvent.click(screen.getByRole("button", { name: /Edit concurrency limit/i }));
  const input = screen.getByRole("spinbutton", { name: /Edit concurrency limit/i });
  fireEvent.change(input, { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Save concurrency limit" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("spinbutton", { name: /Edit concurrency limit/i })).toBeTruthy();
});

test("editing the provider total cap calls the keyless limit endpoint", async () => {
  renderKeys();
  await expandRow();
  expect(screen.getByRole("button", { name: /total concurrency cap/i })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /total concurrency cap/i }));
  const input = screen.getByRole("spinbutton", { name: /total concurrency cap/i });
  fireEvent.change(input, { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Save the total concurrency cap" }));
  await waitFor(() => expect(calls.putTeacherKeyProviderLimit).toHaveBeenCalledWith("openrouter", 3));
});

test("editing the quota calls the keyless quota endpoint", async () => {
  renderKeys();
  await expandRow();
  fireEvent.click(screen.getByRole("button", { name: /quota/i }));
  const input = screen.getByRole("spinbutton", { name: /quota/i });
  fireEvent.change(input, { target: { value: "5" } });
  fireEvent.click(screen.getByRole("button", { name: "Save the quota" }));
  await waitFor(() => expect(calls.putTeacherKeyMonthlyQuota).toHaveBeenCalledWith("openrouter", 5));
});

test("quota window picker and per-leg rpm/spend cap chips update the selected leg", async () => {
  renderKeys();
  await expandRow();
  const picker = screen.getByRole("group", { name: "Quota window" });
  fireEvent.click(within(picker).getByRole("button", { name: "Weekly" }));
  await waitFor(() => expect(calls.putTeacherKeyQuotaWindow).toHaveBeenCalledWith("openrouter", "weekly"));

  fireEvent.click(screen.getByRole("button", { name: "Requests per minute cap (RPM) z-ai/glm-4.7-flash" }));
  const rpm = screen.getByRole("spinbutton", { name: "Requests per minute cap (RPM)" });
  fireEvent.change(rpm, { target: { value: "120" } });
  fireEvent.click(screen.getByRole("button", { name: "Save the RPM cap" }));
  await waitFor(() =>
    expect(calls.putTeacherKeyModel).toHaveBeenCalledWith({
      provider: "openrouter",
      model: "z-ai/glm-4.7-flash",
      rpmLimit: 120,
    }),
  );

  fireEvent.click(screen.getByRole("button", { name: "Monthly model spend cap (USD) z-ai/glm-4.7-flash" }));
  const cap = screen.getByRole("spinbutton", { name: "Monthly model spend cap (USD)" });
  fireEvent.change(cap, { target: { value: "2.5" } });
  fireEvent.click(screen.getByRole("button", { name: "Save the model spend cap" }));
  await waitFor(() =>
    expect(calls.putTeacherKeyModel).toHaveBeenCalledWith({
      provider: "openrouter",
      model: "z-ai/glm-4.7-flash",
      spendCapMonthly: 2.5,
    }),
  );
});

const dragHandle = (provider: string) =>
  screen.getByRole("button", { name: `Drag to reorder — the higher one is tried first ${provider}` });

const sortIds = () =>
  Array.from(document.querySelectorAll("li[data-sort-id]")).map((li) => li.getAttribute("data-sort-id"));

async function renderOrderedKeys() {
  calls.listTeacherKeys.mockResolvedValue([keyOf("openrouter", 0), keyOf("deepseek", 1), keyOf("kimi", 2)]);
  renderKeys();
  await screen.findAllByRole("button", { name: /Drag to reorder/ });
}

test("Alt+ArrowDown on a handle persists the new provider order", async () => {
  await renderOrderedKeys();
  fireEvent.keyDown(dragHandle("openrouter"), { altKey: true, key: "ArrowDown" });
  await waitFor(() =>
    expect(calls.orderTeacherKeys).toHaveBeenCalledWith({ providers: ["deepseek", "openrouter", "kimi"] }),
  );
});

test("Alt+Shift+ArrowDown sends the provider to the bottom", async () => {
  await renderOrderedKeys();
  fireEvent.keyDown(dragHandle("openrouter"), { altKey: true, shiftKey: true, key: "ArrowDown" });
  await waitFor(() =>
    expect(calls.orderTeacherKeys).toHaveBeenCalledWith({ providers: ["deepseek", "kimi", "openrouter"] }),
  );
});

test("a pointer drag past the threshold commits the drop exactly once", async () => {
  await renderOrderedKeys();
  const handle = dragHandle("openrouter");
  fireEvent.pointerDown(handle, { button: 0, pointerId: 7, clientX: 8, clientY: 20 });
  fireEvent.pointerMove(handle, { pointerId: 7, clientX: 8, clientY: 70 });
  fireEvent.pointerUp(handle, { pointerId: 7 });
  await waitFor(() => expect(calls.orderTeacherKeys).toHaveBeenCalledTimes(1));
  expect(calls.orderTeacherKeys).toHaveBeenCalledWith({ providers: ["deepseek", "kimi", "openrouter"] });
});

test("a scrolled list keeps the pointer displacement 1:1 with the dragged row", async () => {
  await renderOrderedKeys();
  const rows = Array.from(document.querySelectorAll<HTMLElement>("li[data-sort-id]"));
  const scrollY = 200;
  rows.forEach((row, index) => {
    Object.defineProperty(row, "offsetTop", { value: index * 30, configurable: true });
    Object.defineProperty(row, "offsetHeight", { value: 30, configurable: true });
    Object.defineProperty(row, "getBoundingClientRect", {
      value: () => ({
        top: index * 30 - scrollY,
        bottom: index * 30 - scrollY + 30,
        height: 30,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 0,
      }),
      configurable: true,
    });
  });

  const handle = dragHandle("deepseek");
  fireEvent.pointerDown(handle, { button: 0, pointerId: 7, clientX: 8, clientY: 30 - scrollY + 15 });
  fireEvent.pointerMove(handle, { pointerId: 7, clientX: 8, clientY: 30 - scrollY + 21 });
  expect(rows[1]?.style.transform).toBe("translateY(6px)");
  fireEvent.pointerUp(handle, { pointerId: 7 });
  expect(calls.orderTeacherKeys).not.toHaveBeenCalled();
});

test("pressing a handle without crossing the threshold commits nothing", async () => {
  await renderOrderedKeys();
  const handle = dragHandle("openrouter");
  fireEvent.pointerDown(handle, { button: 0, pointerId: 7, clientX: 8, clientY: 20 });
  fireEvent.pointerUp(handle, { pointerId: 7 });
  expect(calls.orderTeacherKeys).not.toHaveBeenCalled();
});

test("Escape cancels an in-flight drag and nothing is persisted", async () => {
  await renderOrderedKeys();
  const handle = dragHandle("openrouter");
  fireEvent.pointerDown(handle, { button: 0, pointerId: 7, clientX: 8, clientY: 20 });
  fireEvent.pointerMove(handle, { pointerId: 7, clientX: 8, clientY: 70 });
  fireEvent.keyDown(handle, { key: "Escape" });
  fireEvent.pointerUp(handle, { pointerId: 7 });
  expect(calls.orderTeacherKeys).not.toHaveBeenCalled();
  expect(sortIds()).toEqual(["openrouter", "deepseek", "kimi"]);
});

test("a failed order save rolls the visual order back and reports the error", async () => {
  await renderOrderedKeys();
  calls.orderTeacherKeys.mockRejectedValueOnce(new Error("order rejected"));
  fireEvent.keyDown(dragHandle("openrouter"), { altKey: true, key: "ArrowDown" });
  expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
  expect(sortIds()).toEqual(["openrouter", "deepseek", "kimi"]);
});

test("saving a rejected key in the add-provider sheet shows the localized validation copy", async () => {
  calls.listKeyProviders.mockResolvedValue([{ id: "deepseek", name: "DeepSeek" }]);
  calls.upsertTeacherKey.mockRejectedValueOnce(new ApiError("validation", "provider rejected the key"));
  renderKeys();
  await screen.findAllByRole("button", { name: /Drag to reorder/ });
  fireEvent.click(screen.getByRole("button", { name: "+ Add a provider" }));
  fireEvent.click(await screen.findByRole("button", { name: "DeepSeek" }));
  const input = await screen.findByLabelText("API key");
  fireEvent.change(input, { target: { value: "bad-key" } });
  fireEvent.click(screen.getByRole("button", { name: "Save key" }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("The submitted data is invalid");
  expect(alert.textContent).not.toContain("provider rejected the key");
});

test("model entries reorder through the same handle semantics", async () => {
  calls.listTeacherKeys.mockResolvedValue([
    {
      ...fixture,
      models: [
        { model: "z-ai/glm-4.7-flash", maxConcurrency: null, rpmLimit: null, spendCapMonthly: null, sortOrder: 0 },
        { model: "z-ai/glm-4.6", maxConcurrency: null, rpmLimit: null, spendCapMonthly: null, sortOrder: 1 },
      ],
    },
  ]);
  renderKeys();
  await screen.findAllByRole("button", { name: /Drag to reorder/ });
  fireEvent.click(screen.getByRole("button", { expanded: false }));
  fireEvent.keyDown(
    screen.getByRole("button", { name: "Drag to reorder — the higher one is tried first z-ai/glm-4.7-flash" }),
    { altKey: true, key: "ArrowDown" },
  );
  await waitFor(() =>
    expect(calls.orderTeacherKeyModels).toHaveBeenCalledWith({
      provider: "openrouter",
      models: ["z-ai/glm-4.6", "z-ai/glm-4.7-flash"],
    }),
  );
});

test("an ApiError from order save renders the translated copy, never the raw server message", async () => {
  calls.orderTeacherKeys.mockRejectedValueOnce(new ApiError("rate_limited", "RAW-SERVER-THROTTLE-TEXT"));
  await renderOrderedKeys();
  fireEvent.keyDown(dragHandle("openrouter"), { altKey: true, key: "ArrowDown" });
  await waitFor(() => expect(screen.getByText("Too many requests. Please slow down.")).toBeTruthy());
  expect(screen.queryByText(/RAW-SERVER-THROTTLE-TEXT/)).toBeNull();
});
