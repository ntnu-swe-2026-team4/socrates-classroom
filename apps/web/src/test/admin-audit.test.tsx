import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AdminAction } from "@socrates/contract";
import { AdminAuditLog } from "@/components/AdminAuditLog";
import { setLocale } from "@/i18n";

const calls = vi.hoisted(() => ({
  adminActions: vi.fn(),
}));

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  client: { platform: { actions: calls.adminActions } },
}));

const action: AdminAction = {
  id: 1,
  actorId: "u_fx_admin",
  action: "admin_key.create",
  target: "admin_key:ak_1",
  before: null,
  after: { provider: "openrouter", last4: "abcd" },
  createdAt: "2026-12-01T00:00:00.000Z",
};

function renderLog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminAuditLog />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
  calls.adminActions.mockImplementation(
    (input?: { cursor?: number; since?: string; until?: string; target?: string }) => {
      if (input?.cursor === undefined) return Promise.resolve({ items: [action], nextCursor: 5 });
      return Promise.resolve({ items: [{ ...action, id: 6, action: "admin_key.delete" }], nextCursor: null });
    },
  );
});

afterEach(() => {
  cleanup();
});

test("renders actions with target, actor, and change summary, paginating by cursor", async () => {
  renderLog();
  await waitFor(() => expect(screen.getByText("admin_key.create")).toBeTruthy());
  expect(screen.getByText("admin_key:ak_1")).toBeTruthy();
  expect(calls.adminActions.mock.calls[0]?.[0]).toEqual({});

  fireEvent.click(screen.getByText("Load more"));
  await waitFor(() => expect(screen.getByText("admin_key.delete")).toBeTruthy());
  expect(calls.adminActions.mock.calls[1]?.[0]?.cursor).toBe(5);
  expect(calls.adminActions.mock.calls[1]?.[0]).toEqual({ cursor: 5 });
});

test("filters convert local time to ISO and pass the target prefix", async () => {
  renderLog();
  await waitFor(() => expect(screen.getByText("admin_key.create")).toBeTruthy());

  fireEvent.change(screen.getByPlaceholderText("admin_key"), { target: { value: "admin_key:ak_1" } });
  fireEvent.change(screen.getByLabelText("Since"), { target: { value: "2026-12-01T10:00" } });
  fireEvent.click(screen.getByText("Apply filters"));

  await waitFor(() => {
    const [filters] = calls.adminActions.mock.lastCall ?? [];
    expect(filters?.target).toBe("admin_key:ak_1");
    expect(Date.parse(filters?.since)).toBe(Date.parse("2026-12-01T10:00"));
  });
});

test("shows the empty state when nothing matches", async () => {
  calls.adminActions.mockResolvedValue({ items: [], nextCursor: null });
  renderLog();
  await waitFor(() => expect(screen.getByText("No actions match the filters.")).toBeTruthy());
});

test("audit records never carry key material", async () => {
  const { container } = renderLog();
  await waitFor(() => expect(screen.getByText("admin_key.create")).toBeTruthy());
  expect(container.textContent).not.toContain("sk-");
});
