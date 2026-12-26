import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { RoutingGroups } from "@/components/RoutingGroups";
import { ApiError } from "@/api/client";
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
  quotaWindow: "monthly",
  monthCostUsd: 0,
  monthTokens: 0,
  sortOrder: 0,
  updatedAt: "2026-12-01T00:00:00.000Z",
  models: [{ model, maxConcurrency: null, rpmLimit: null, spendCapMonthly: null, sortOrder: 0 }],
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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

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

test("reordering members keeps the optimistic order until the save settles", async () => {
  calls.groupMembers.mockImplementationOnce(() => new Promise<void>(() => {}));
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  const sortedKeys = () =>
    Array.from(document.querySelectorAll("li[data-sort-id]")).map((li) => li.getAttribute("data-sort-id"));
  const before = sortedKeys();
  fireEvent.keyDown(screen.getByRole("button", { name: "Drag to reorder — the higher one is tried first glm-4.6" }), {
    altKey: true,
    key: "ArrowDown",
  });
  await waitFor(() =>
    expect(calls.groupMembers).toHaveBeenCalledWith({
      id: groupId,
      members: [
        { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
        { provider: "deepseek", model: "glm-4.6" },
      ],
    }),
  );
  expect(sortedKeys()).toEqual([before[1], before[0]]);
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

test("two quick member removals compose instead of overwriting each other", async () => {
  calls.groupMembers.mockImplementationOnce(() => new Promise<void>(() => {}));
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.click(screen.getByRole("button", { name: "Remove member glm-4.6" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove member z-ai/glm-4.7-flash" }));
  await waitFor(() => expect(calls.groupMembers).toHaveBeenCalledTimes(2));
  expect(calls.groupMembers.mock.calls[0]).toEqual([
    { id: groupId, members: [{ provider: "openrouter", model: "z-ai/glm-4.7-flash" }] },
  ]);
  expect(calls.groupMembers.mock.calls[1]).toEqual([{ id: groupId, members: [] }]);
});

test("removing a member while a reorder is still pending keeps the pending order", async () => {
  calls.settings.mockResolvedValueOnce({
    ...settings,
    groups: [
      {
        id: groupId,
        name: "Primary",
        strategy: "order",
        sortOrder: 0,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
        members: [
          { provider: "deepseek", model: "m1", sortOrder: 0 },
          { provider: "deepseek", model: "m2", sortOrder: 1 },
          { provider: "deepseek", model: "m3", sortOrder: 2 },
        ],
      },
    ],
  });
  calls.groupMembers.mockImplementationOnce(() => new Promise<void>(() => {}));
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  const handle = await screen.findByRole("button", {
    name: "Drag to reorder — the higher one is tried first m1",
  });
  fireEvent.keyDown(handle, { altKey: true, shiftKey: true, key: "ArrowDown" });
  await waitFor(() => expect(calls.groupMembers).toHaveBeenCalledTimes(1));
  expect(calls.groupMembers.mock.calls[0]).toEqual([
    {
      id: groupId,
      members: [
        { provider: "deepseek", model: "m2" },
        { provider: "deepseek", model: "m3" },
        { provider: "deepseek", model: "m1" },
      ],
    },
  ]);
  fireEvent.click(screen.getByRole("button", { name: "Remove member m2" }));
  await waitFor(() => expect(calls.groupMembers).toHaveBeenCalledTimes(2));
  expect(calls.groupMembers.mock.calls[1]).toEqual([
    {
      id: groupId,
      members: [
        { provider: "deepseek", model: "m3" },
        { provider: "deepseek", model: "m1" },
      ],
    },
  ]);
});

test("a refresh during a pending reorder keeps the pending order when removing a member", async () => {
  const three: RoutingSettings = {
    ...settings,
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
          { provider: "openrouter", model: "z-ai/glm-5.3-flash", sortOrder: 2 },
        ],
      },
    ],
  };
  const refreshed: RoutingSettings = {
    ...three,
    bindings: { ...three.bindings, judgment: groupId },
  };
  calls.groupMembers.mockImplementationOnce(() => new Promise<void>(() => {}));
  calls.settings.mockResolvedValueOnce(three).mockResolvedValue(refreshed);
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.keyDown(screen.getByRole("button", { name: "Drag to reorder — the higher one is tried first glm-4.6" }), {
    altKey: true,
    shiftKey: true,
    key: "ArrowDown",
  });
  await waitFor(() =>
    expect(calls.groupMembers).toHaveBeenCalledWith({
      id: groupId,
      members: [
        { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
        { provider: "openrouter", model: "z-ai/glm-5.3-flash" },
        { provider: "deepseek", model: "glm-4.6" },
      ],
    }),
  );
  fireEvent.change(selectOf("Judgment"), { target: { value: groupId } });
  await waitFor(() => expect(selectOf("Judgment").value).toBe(groupId));
  fireEvent.click(screen.getByRole("button", { name: "Remove member z-ai/glm-4.7-flash" }));
  await waitFor(() => expect(calls.groupMembers).toHaveBeenCalledTimes(2));
  expect(calls.groupMembers.mock.calls[1]).toEqual([
    {
      id: groupId,
      members: [
        { provider: "openrouter", model: "z-ai/glm-5.3-flash" },
        { provider: "deepseek", model: "glm-4.6" },
      ],
    },
  ]);
});

test("a refresh during a pending reorder keeps the pending order when adding a member", async () => {
  const refreshed: RoutingSettings = {
    ...settings,
    bindings: { ...settings.bindings, judgment: groupId },
  };
  calls.groupMembers.mockImplementationOnce(() => new Promise<void>(() => {}));
  calls.settings.mockResolvedValueOnce(settings).mockResolvedValue(refreshed);
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.keyDown(screen.getByRole("button", { name: "Drag to reorder — the higher one is tried first glm-4.6" }), {
    altKey: true,
    key: "ArrowDown",
  });
  await waitFor(() =>
    expect(calls.groupMembers).toHaveBeenCalledWith({
      id: groupId,
      members: [
        { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
        { provider: "deepseek", model: "glm-4.6" },
      ],
    }),
  );
  fireEvent.change(selectOf("Judgment"), { target: { value: groupId } });
  await waitFor(() => expect(selectOf("Judgment").value).toBe(groupId));
  fireEvent.change(selectOf("Provider"), { target: { value: "openrouter" } });
  fireEvent.change(selectOf("Model"), { target: { value: "z-ai/glm-5.3-flash" } });
  fireEvent.click(screen.getByRole("button", { name: "Add member" }));
  await waitFor(() => expect(calls.groupMembers).toHaveBeenCalledTimes(2));
  expect(calls.groupMembers.mock.calls[1]).toEqual([
    {
      id: groupId,
      members: [
        { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
        { provider: "deepseek", model: "glm-4.6" },
        { provider: "openrouter", model: "z-ai/glm-5.3-flash" },
      ],
    },
  ]);
});

test("a failed member save rolls the optimistic member order back", async () => {
  calls.groupMembers.mockRejectedValueOnce(new ApiError("validation", "raw server detail"));
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.click(screen.getByRole("button", { name: "Remove member glm-4.6" }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("The submitted data is invalid.");
  expect(screen.getByRole("button", { name: "Remove member glm-4.6" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Remove member z-ai/glm-4.7-flash" })).toBeTruthy();
});

test("a failed member save rolls the optimistic order back even when the refresh fails", async () => {
  calls.settings.mockResolvedValueOnce(settings).mockRejectedValueOnce(new Error("offline"));
  calls.groupMembers.mockRejectedValueOnce(new ApiError("validation", "raw server detail"));
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.click(screen.getByRole("button", { name: "Remove member glm-4.6" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Remove member glm-4.6" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Remove member z-ai/glm-4.7-flash" })).toBeTruthy();
});

test("a failed member save keeps a newer server member order instead of clobbering it", async () => {
  const three: RoutingSettings = {
    ...settings,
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
          { provider: "openrouter", model: "z-ai/glm-5.3-flash", sortOrder: 2 },
        ],
      },
    ],
  };
  const newer: RoutingSettings = {
    ...three,
    groups: [
      {
        id: groupId,
        name: "Primary",
        strategy: "order",
        sortOrder: 0,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
        members: [{ provider: "openrouter", model: "z-ai/glm-5.3-flash", sortOrder: 0 }],
      },
    ],
  };
  let rejectMembers: (error: unknown) => void = () => {};
  calls.groupMembers.mockImplementationOnce(
    () =>
      new Promise<void>((_resolve, reject) => {
        rejectMembers = reject;
      }),
  );
  calls.settings.mockResolvedValueOnce(three).mockResolvedValueOnce(newer).mockRejectedValueOnce(new Error("offline"));
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.click(screen.getByRole("button", { name: "Remove member glm-4.6" }));
  await waitFor(() => expect(calls.groupMembers).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button", { name: "Remove member z-ai/glm-4.7-flash" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Remove member z-ai/glm-4.7-flash" })).toBeNull());
  expect(screen.getByRole("button", { name: "Remove member z-ai/glm-5.3-flash" })).toBeTruthy();
  rejectMembers(new ApiError("validation", "raw server detail"));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Remove member glm-4.6" })).toBeNull();
  expect(screen.getByRole("button", { name: "Remove member z-ai/glm-5.3-flash" })).toBeTruthy();
});

test("a failed member save refreshes server truth that the local rollback does not know", async () => {
  const withExtra: RoutingSettings = {
    ...settings,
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
          { provider: "openrouter", model: "z-ai/glm-5.3-flash", sortOrder: 2 },
        ],
      },
    ],
  };
  calls.settings.mockResolvedValueOnce(settings).mockResolvedValueOnce(withExtra);
  calls.groupMembers.mockRejectedValueOnce(new ApiError("validation", "raw server detail"));
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.click(screen.getByRole("button", { name: "Remove member glm-4.6" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Remove member z-ai/glm-5.3-flash" })).toBeTruthy();
});

test("a failed member save does not clobber a concurrent binding update", async () => {
  let rejectMembers: (error: unknown) => void = () => {};
  calls.groupMembers.mockImplementationOnce(
    () =>
      new Promise<void>((_resolve, reject) => {
        rejectMembers = reject;
      }),
  );
  const rebound: RoutingSettings = { ...settings, bindings: { interactive: groupId, judgment: groupId, batch: null } };
  calls.settings.mockResolvedValueOnce(settings).mockResolvedValue(rebound);
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.click(screen.getByRole("button", { name: "Remove member glm-4.6" }));
  await waitFor(() => expect(calls.groupMembers).toHaveBeenCalledTimes(1));
  fireEvent.change(selectOf("Judgment"), { target: { value: groupId } });
  await waitFor(() => expect(selectOf("Judgment").value).toBe(groupId));
  rejectMembers(new ApiError("validation", "raw server detail"));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(selectOf("Judgment").value).toBe(groupId);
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
  await waitFor(() => expect(calls.bindings).toHaveBeenCalledWith({ interactive: null }));
});

test("each binding change carries only its own traffic class so a rapid second change cannot revert the first", async () => {
  calls.bindings.mockImplementationOnce(() => new Promise<void>(() => {}));
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.change(selectOf("Interactive"), { target: { value: "" } });
  fireEvent.change(selectOf("Judgment"), { target: { value: groupId } });
  await waitFor(() => expect(calls.bindings).toHaveBeenCalledTimes(2));
  expect(calls.bindings.mock.calls[0]).toEqual([{ interactive: null }]);
  expect(calls.bindings.mock.calls[1]).toEqual([{ judgment: groupId }]);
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

test("every routing mutation payload is scoped to the changed item, never the whole render snapshot", async () => {
  calls.bindings.mockImplementation(() => new Promise<void>(() => {}));
  calls.groupMembers.mockImplementation(() => new Promise<void>(() => {}));
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });

  fireEvent.change(selectOf("Interactive"), { target: { value: "" } });
  fireEvent.change(selectOf("Judgment"), { target: { value: groupId } });
  fireEvent.change(selectOf("Batch"), { target: { value: groupId } });
  fireEvent.keyDown(screen.getByRole("button", { name: "Drag to reorder — the higher one is tried first glm-4.6" }), {
    altKey: true,
    key: "ArrowDown",
  });
  fireEvent.click(screen.getByRole("button", { name: "Remove member z-ai/glm-4.7-flash" }));

  await waitFor(() => {
    expect(calls.bindings).toHaveBeenCalledTimes(3);
    expect(calls.groupMembers).toHaveBeenCalledTimes(2);
  });

  expect(calls.bindings.mock.calls).toEqual([[{ interactive: null }], [{ judgment: groupId }], [{ batch: groupId }]]);
  for (const call of calls.bindings.mock.calls) {
    const payload = call[0];
    expect(isRecord(payload)).toBe(true);
    if (!isRecord(payload)) continue;
    expect(Object.keys(payload)).toHaveLength(1);
  }

  expect(calls.groupMembers.mock.calls).toEqual([
    [
      {
        id: groupId,
        members: [
          { provider: "openrouter", model: "z-ai/glm-4.7-flash" },
          { provider: "deepseek", model: "glm-4.6" },
        ],
      },
    ],
    [
      {
        id: groupId,
        members: [{ provider: "deepseek", model: "glm-4.6" }],
      },
    ],
  ]);
  for (const call of calls.groupMembers.mock.calls) {
    const payload = call[0];
    expect(isRecord(payload)).toBe(true);
    if (!isRecord(payload)) continue;
    expect(Object.keys(payload)).toEqual(["id", "members"]);
    expect(Array.isArray(payload.members)).toBe(true);
    if (!Array.isArray(payload.members)) continue;
    for (const member of payload.members) {
      expect(isRecord(member)).toBe(true);
      if (!isRecord(member)) continue;
      expect(Object.keys(member)).toEqual(["provider", "model"]);
    }
  }

  const source = readFileSync(join(import.meta.dirname, "../components/RoutingGroups.tsx"), "utf-8");
  expect(source).not.toMatch(/\.\.\.bindings\b/);
  expect(source).toMatch(/client\.routing\.bindings\(\s*bindingInputOf\(/);
  expect(source).not.toMatch(/onMembers\(\s*group\.members/);
  expect(source).not.toMatch(/members:\s*group\.members/);
});

test("mutation errors render through the localized API error map and clear on the next success", async () => {
  calls.groupRename.mockRejectedValueOnce(new ApiError("validation", "raw server detail"));
  renderGroups();
  await screen.findByRole("button", { name: "Rename group Primary" });
  fireEvent.click(screen.getByRole("button", { name: "Rename group Primary" }));
  fireEvent.change(inputOf("Group name"), { target: { value: "Backup" } });
  fireEvent.click(buttonOf("Save"));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("The submitted data is invalid.");
  expect(alert.textContent).not.toContain("raw server detail");
  fireEvent.click(screen.getByRole("button", { name: "Rename group Primary" }));
  fireEvent.change(inputOf("Group name"), { target: { value: "Backup 2" } });
  fireEvent.click(buttonOf("Save"));
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
});
