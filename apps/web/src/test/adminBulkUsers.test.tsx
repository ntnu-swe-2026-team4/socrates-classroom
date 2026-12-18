import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AdminBulkUsers } from "@/components/AdminBulkUsers";
import { setLocale } from "@/i18n";

const calls = vi.hoisted(() => ({
  bulkCreateAdminUsers: vi.fn(),
}));

vi.mock("@/api", () => ({
  bulkCreateAdminUsers: calls.bulkCreateAdminUsers,
}));

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminBulkUsers />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test("parses the CSV textarea per line and submits the parsed rows", async () => {
  calls.bulkCreateAdminUsers.mockResolvedValue({
    created: [
      {
        user: {
          id: "u_1",
          name: "王小明",
          email: "ming@example.edu",
          isAdmin: false,
          disabled: false,
          createdAt: "2026-12-10T00:00:00Z",
        },
        temporaryPassword: "Abcdefghjkmnpqr",
      },
    ],
    failed: [],
  });
  renderCard();

  const textarea = screen.getByLabelText("Bulk create accounts");
  fireEvent.change(textarea, {
    target: { value: "王小明, Ming@Example.edu \n陳小華,hua@example.edu,Pw7qx9Kz2Vt!mQe\n" },
  });
  await waitFor(() => expect(screen.getByText("Create 2 accounts")).toBeTruthy());

  fireEvent.click(screen.getByText("Create 2 accounts"));
  await waitFor(() => expect(calls.bulkCreateAdminUsers).toHaveBeenCalled());
  expect(calls.bulkCreateAdminUsers.mock.calls[0]?.[0]).toEqual({
    rows: [
      { name: "王小明", email: "ming@example.edu" },
      { name: "陳小華", email: "hua@example.edu", password: "Pw7qx9Kz2Vt!mQe" },
    ],
  });

  await waitFor(() => expect(screen.getByText("1 created, 0 failed.")).toBeTruthy());
  expect(screen.getByText("Abcdefghjkmnpqr")).toBeTruthy();
  expect(screen.queryByText("Temporary password")).toBeNull();
});

test("shows generated temporary passwords once and per-row conflict failures", async () => {
  setLocale("zh-TW");
  calls.bulkCreateAdminUsers.mockResolvedValue({
    created: [
      {
        user: {
          id: "u_1",
          name: "王小明",
          email: "ming@example.edu",
          isAdmin: false,
          disabled: false,
          createdAt: "2026-12-10T00:00:00Z",
        },
        temporaryPassword: "Abcdefghjkmnpqr",
      },
    ],
    failed: [{ line: 2, name: "陳小華", email: "hua@example.edu", code: "conflict" }],
  });
  renderCard();

  fireEvent.change(screen.getByLabelText("批量建立帳號"), {
    target: { value: "王小明,ming@example.edu\n陳小華,hua@example.edu" },
  });
  fireEvent.click(await screen.findByText("建立 2 筆帳號"));

  await waitFor(() => expect(screen.getByText("已建立 1 個帳號，1 筆失敗。")).toBeTruthy());
  expect(
    screen.getByText(
      (_, element) => element?.tagName === "SPAN" && element.textContent === "臨時密碼：Abcdefghjkmnpqr",
    ),
  ).toBeTruthy();
  expect(
    screen.getByText(
      (_, element) =>
        element?.tagName === "LI" && element.textContent === "第 2 列 陳小華 <hua@example.edu> — 此 Email 已被使用",
    ),
  ).toBeTruthy();
});

test("maps failed row indices to pasted CSV line numbers and shows non-conflict errors", async () => {
  setLocale("zh-TW");
  calls.bulkCreateAdminUsers.mockResolvedValue({
    created: [],
    failed: [{ line: 2, name: "陳小華", email: "hua@example.edu", code: "error" }],
  });
  renderCard();

  fireEvent.change(screen.getByLabelText("批量建立帳號"), {
    target: { value: "\n王小明,ming@example.edu\n陳小華,hua@example.edu" },
  });
  fireEvent.click(await screen.findByText("建立 2 筆帳號"));

  await waitFor(() => expect(screen.getByText("已建立 0 個帳號，1 筆失敗。")).toBeTruthy());
  expect(
    screen.getByText(
      (_, element) =>
        element?.tagName === "LI" && element.textContent === "第 3 列 陳小華 <hua@example.edu> — 建立失敗",
    ),
  ).toBeTruthy();
});

test("renders duplicate failed rows without React key collisions", async () => {
  const errors: unknown[][] = [];
  const spy = vi.spyOn(console, "error").mockImplementation((...args) => errors.push(args));
  calls.bulkCreateAdminUsers.mockResolvedValue({
    created: [],
    failed: [
      { line: 1, name: "陳小華", email: "hua@example.edu", code: "conflict" },
      { line: 2, name: "陳小華", email: "hua@example.edu", code: "conflict" },
    ],
  });
  renderCard();

  fireEvent.change(screen.getByLabelText("Bulk create accounts"), {
    target: { value: "陳小華,hua@example.edu\n陳小華,hua@example.edu" },
  });
  fireEvent.click(await screen.findByText("Create 2 accounts"));

  await waitFor(() => expect(screen.getByText("0 created, 2 failed.")).toBeTruthy());
  spy.mockRestore();
  expect(screen.getAllByText(/This email is already in use/)).toHaveLength(2);
  expect(errors.some((args) => String(args[0]).includes("same key"))).toBe(false);
});

test("blocks submission for malformed lines, empty input, and oversized batches", async () => {
  renderCard();

  const textarea = screen.getByLabelText("Bulk create accounts");
  expect(screen.getByText("No rows to create.")).toBeTruthy();

  fireEvent.change(textarea, { target: { value: "王小明\n" } });
  expect(screen.getByText("Invalid line(s): 1.")).toBeTruthy();
  const submitLabel = () => screen.getByText(/Create \d+ accounts/).closest("button");
  expect(submitLabel()?.disabled).toBe(true);

  const tooMany = Array.from({ length: 201 }, (_, i) => `u${i},u${i}@example.edu`).join("\n");
  fireEvent.change(textarea, { target: { value: tooMany } });
  expect(screen.getByText("Up to 200 rows at a time.")).toBeTruthy();
  expect(screen.getByText("Create 201 accounts")).toBeTruthy();
  expect(submitLabel()?.disabled).toBe(true);
  expect(calls.bulkCreateAdminUsers).not.toHaveBeenCalled();
});

test("shows a generic error when the request fails", async () => {
  calls.bulkCreateAdminUsers.mockRejectedValue(new Error("network"));
  renderCard();

  fireEvent.change(screen.getByLabelText("Bulk create accounts"), {
    target: { value: "王小明,ming@example.edu" },
  });
  fireEvent.click(await screen.findByText("Create 1 accounts"));

  await waitFor(() => expect(screen.getByText(/Something went wrong/)).toBeTruthy());
});
