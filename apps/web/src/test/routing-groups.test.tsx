import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { RoutingGroups } from "@/components/RoutingGroups";
import { setLocale } from "@/i18n";
import type { RoutingSettings, TeacherKeyStatus } from "@socrates/contract";

const calls = vi.hoisted(() => ({
  settings: vi.fn(),
  groupCreate: vi.fn().mockResolvedValue(undefined),
  groupRename: vi.fn().mockResolvedValue(undefined),
  groupDelete: vi.fn().mockResolvedValue(undefined),
  groupMembers: vi.fn().mockResolvedValue(undefined),
  bindings: vi.fn().mockResolvedValue(undefined),
  listTeacherKeys: vi.fn(),
}));

vi.mock("@/api", () => ({
  client: {
    routing: {
      settings: calls.settings,
      groupCreate: calls.groupCreate,
      groupRename: calls.groupRename,
      groupDelete: calls.groupDelete,
      groupMembers: calls.groupMembers,
      bindings: calls.bindings,
    },
    teacherKeys: {
      list: calls.listTeacherKeys,
    },
  },
}));

const keyOf = (provider: string, model: string): TeacherKeyStatus => ({
  provider,
  last4: "abcd",
  maxConcurrency: null,
  monthlyQuotaUsd: null,
  monthCostUsd: 0,
  monthTokens: 0,
  sortOrder: 0,
  updatedAt: "2026-12-01T00:00:00.000Z",
  models: [{ model, maxConcurrency: null, sortOrder: 0 }],
});

const groupId = "tg-1";

const settings: RoutingSettings = {
  groups: [
    {
      id: groupId,
      name: "Primary",
      strategy: "order",
      sortOrder: 0,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      members: [
        { provider: "deepseek", model: "glm-4.6", sortOrder: 0 },
        { provider: "openrouter", model: "z-ai/glm-4.7-flash", sortOrder: 1 },
      ],
    },
  ],
  bindings: { interactive: groupId, judgment: null, batch: null },
};

const selectOf = (label: string): HTMLSelectElement => {
  const element = screen.getByLabelText(label);
  if (!(element instanceof HTMLSelectElement)) throw new Error(`not a select: ${label}`);
  return element;
};

const inputOf = (label: string, index = 0): HTMLInputElement => {
  const element = screen.getAllByLabelText(label)[index];
  if (!(element instanceof HTMLInputElement)) throw new Error(`not an input: ${label}`);
  return element;
};

const buttonOf = (name: string, index = 0): HTMLButtonElement => {
  const element = screen.getAllByRole("button", { name })[index];
  if (!(element instanceof HTMLButtonElement)) throw new Error(`not a button: ${name}`);
  return element;
};

function renderGroups() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RoutingGroups />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
  calls.settings.mockResolvedValue(settings);
  calls.listTeacherKeys.mockResolvedValue([
    keyOf("deepseek", "glm-4.6"),
    keyOf("openrouter", "z-ai/glm-4.7-flash"),
    keyOf("openrouter", "z-ai/glm-5.3-flash"),
  ]);
  calls.groupCreate.mockClear();
  calls.groupRename.mockClear();
  calls.groupDelete.mockClear();
  calls.groupMembers.mockClear();
  calls.bindings.mockClear();
});

afterEach(() => {
  cleanup();
});

test("renders group members in order with the strategy and bound traffic classes", async () => {
  renderGroups();
  expect(await screen.findByRole("button", { name: "Rename group Primary" })).toBeTruthy();
  expect(screen.getByText("order: try in sequence")).toBeTruthy();
  expect(screen.getAllByText("Interactive").length).toBe(2);
  const items = document.querySelectorAll("li[data-sort-id]");
  expect(items).toHaveLength(2);
  expect(JSON.parse(items[0]?.getAttribute("data-sort-id") ?? "{}")).toEqual({
    provider: "deepseek",
    model: "glm-4.6",
  });
  expect(JSON.parse(items[1]?.getAttribute("data-sort-id") ?? "{}")).toEqual({
    provider: "openrouter",
    model: "z-ai/glm-4.7-flash",
  });
});

test("the member model picker lists only owned models missing from the group, and adding a member appends in order", async () => {
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  const provider = selectOf("Provider");
  fireEvent.change(provider, { target: { value: "openrouter" } });
  const model = selectOf("Model");
  const options = [...model.options].filter((option) => option.value !== "").map((option) => option.value);
  expect(options).toEqual(["z-ai/glm-5.3-flash"]);
  fireEvent.change(model, { target: { value: "z-ai/glm-5.3-flash" } });
  fireEvent.click(screen.getByRole("button", { name: "Add member" }));
  await waitFor(() =>
    expect(calls.groupMembers).toHaveBeenCalledWith({
      id: groupId,
      members: [
        { provider: "deepseek", model: "glm-4.6" },
        { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
        { provider: "openrouter", model: "z-ai/glm-5.3-flash" },
      ],
    }),
  );
});

test("removing a member keeps the rest in order", async () => {
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.click(screen.getByRole("button", { name: "Remove member glm-4.6" }));
  await waitFor(() =>
    expect(calls.groupMembers).toHaveBeenCalledWith({
      id: groupId,
      members: [{ provider: "openrouter", model: "z-ai/glm-4.7-flash" }],
    }),
  );
});

test("renaming a group goes through the inline editor", async () => {
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.click(screen.getByRole("button", { name: "Rename group Primary" }));
  const field = inputOf("Group name");
  fireEvent.change(field, { target: { value: "Backup" } });
  fireEvent.click(buttonOf("Save"));
  await waitFor(() => expect(calls.groupRename).toHaveBeenCalledWith({ id: groupId, name: "Backup" }));
});

test("deleting a group asks for confirmation and only then calls the API", async () => {
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.click(screen.getByRole("button", { name: "Delete group Primary" }));
  expect(screen.getByRole("alertdialog")).toBeTruthy();
  expect(calls.groupDelete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await waitFor(() => expect(calls.groupDelete).toHaveBeenCalledWith({ id: groupId }));
});

test("unbinding a traffic class falls back to the default key order", async () => {
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  const select = selectOf("Interactive");
  expect(select.value).toBe(groupId);
  fireEvent.change(select, { target: { value: "" } });
  await waitFor(() =>
    expect(calls.bindings).toHaveBeenCalledWith({
      interactive: null,
      judgment: null,
      batch: null,
    }),
  );
});

test("creating a group posts the trimmed name", async () => {
  calls.settings.mockResolvedValue({ ...settings, groups: [] });
  renderGroups();
  await screen.findByText("No routing groups yet.");
  const field = inputOf("Group name");
  fireEvent.change(field, { target: { value: "  Fast lane  " } });
  fireEvent.click(screen.getByRole("button", { name: "Add group" }));
  await waitFor(() => expect(calls.groupCreate).toHaveBeenCalledWith({ name: "Fast lane" }));
});
