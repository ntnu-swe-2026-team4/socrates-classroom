import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AdminUser } from "@socrates/contract";
import { AdminUsers } from "@/components/AdminUsers";
import { setLocale } from "@/i18n";

const calls = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  client: { platform: { users: { list: calls.list, create: calls.create, update: calls.update } } },
}));

function userOf(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: "u_student",
    name: "王小明",
    email: "ming@example.edu",
    isAdmin: false,
    disabled: false,
    createdAt: "2026-12-10T00:00:00Z",
    ...overrides,
  };
}

const soleAdmin = userOf({ id: "u_admin", name: "系統管理員", email: "admin@socrates.tw", isAdmin: true });
const teacher = userOf({ id: "u_teacher", name: "林老師", email: "demo@socrates.tw" });
const student = userOf();
const secondAdmin = userOf({ id: "u_admin2", name: "第二管理員", email: "second@socrates.tw", isAdmin: true });
const disabledAccount = userOf({ id: "u_disabled", name: "停用帳號", email: "off@socrates.tw", disabled: true });

const allUsers = [soleAdmin, teacher, student];

function renderUsers() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminUsers />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
  calls.list.mockResolvedValue(allUsers);
  calls.update.mockImplementation((input: { id: string; isAdmin?: boolean; disabled?: boolean }) => {
    const base = [soleAdmin, teacher, student, secondAdmin, disabledAccount].find((user) => user.id === input.id);
    if (!base) return Promise.reject(new Error(`unexpected update for ${input.id}`));
    return Promise.resolve({
      ...base,
      ...(input.isAdmin === undefined ? {} : { isAdmin: input.isAdmin }),
      ...(input.disabled === undefined ? {} : { disabled: input.disabled }),
    });
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test("searches accounts by name or email and shows an empty state when nothing matches", async () => {
  renderUsers();
  await waitFor(() => expect(screen.getByText("林老師")).toBeTruthy());
  expect(screen.getByText("系統管理員")).toBeTruthy();
  expect(screen.getByText("王小明")).toBeTruthy();

  fireEvent.change(screen.getByLabelText("Search accounts"), { target: { value: "DEMO@" } });
  await waitFor(() => expect(screen.queryByText("系統管理員")).toBeNull());
  expect(screen.getByText("林老師")).toBeTruthy();
  expect(screen.queryByText("王小明")).toBeNull();

  fireEvent.change(screen.getByLabelText("Search accounts"), { target: { value: "小明" } });
  await waitFor(() => expect(screen.queryByText("林老師")).toBeNull());
  expect(screen.getByText("王小明")).toBeTruthy();

  fireEvent.change(screen.getByLabelText("Search accounts"), { target: { value: "nobody" } });
  await waitFor(() => expect(screen.getByText("No accounts match.")).toBeTruthy());
});

test("promotes an account through a confirmation dialog", async () => {
  renderUsers();
  fireEvent.click(await screen.findByRole("button", { name: "Make 林老師 an admin" }));

  expect(screen.getByText("Make “林老師” an admin?")).toBeTruthy();
  expect(screen.getByText("They can manage every account, provider key, and platform setting.")).toBeTruthy();
  expect(calls.update).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Make admin" }));
  await waitFor(() => expect(calls.update).toHaveBeenCalledWith({ id: "u_teacher", isAdmin: true }));
});

test("locks demotion of the sole active admin and blocks promoting a disabled account", async () => {
  calls.list.mockResolvedValue([soleAdmin, disabledAccount]);
  renderUsers();

  const soleDemote = await screen.findByRole("button", { name: "Remove admin from 系統管理員" });
  expect(soleDemote.hasAttribute("disabled")).toBe(true);
  expect(soleDemote.getAttribute("title")).toBe("At least one active admin is required.");

  const promoteDisabled = screen.getByRole("button", { name: "Make 停用帳號 an admin" });
  expect(promoteDisabled.hasAttribute("disabled")).toBe(true);
  expect(promoteDisabled.getAttribute("title")).toBe("Restore the account before making it an admin.");
});

test("demotes a non-sole admin after confirmation", async () => {
  calls.list.mockResolvedValue([soleAdmin, secondAdmin]);
  renderUsers();

  const demote = await screen.findByRole("button", { name: "Remove admin from 第二管理員" });
  expect(demote.hasAttribute("disabled")).toBe(false);
  fireEvent.click(demote);

  expect(screen.getByText("Remove admin from “第二管理員”?")).toBeTruthy();
  expect(screen.getByText("They are signed out at once and lose access to the admin console.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Remove admin" }));
  await waitFor(() => expect(calls.update).toHaveBeenCalledWith({ id: "u_admin2", isAdmin: false }));
});

test("renders the server rejection of a locked last-admin change", async () => {
  calls.list.mockResolvedValue([soleAdmin, secondAdmin]);
  const { ApiError } = await import("@/api/client");
  calls.update.mockRejectedValue(new ApiError("last_admin", "last admin"));
  renderUsers();

  fireEvent.click(await screen.findByRole("button", { name: "Remove admin from 第二管理員" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove admin" }));

  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toBe(
      "At least one active admin is required, so this change was not applied.",
    ),
  );
});
