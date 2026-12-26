import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MonthlyUsageCard, utcMonthLabel, utcMonthStart } from "@/components/usage/MonthlyUsageCard";
import { setLocale } from "@/i18n";
import type { UsageTotals } from "@socrates/contract";

const calls = vi.hoisted(() => ({
  usageTotals: vi.fn(),
  teacherKeys: vi.fn(),
}));

vi.mock("@/api/queries", () => ({
  teacherKeysOptions: { queryKey: ["teacherKeys"], queryFn: () => calls.teacherKeys() },
  usageTotalsOptions: (query: unknown) => ({
    queryKey: ["usage-totals", query],
    queryFn: () => calls.usageTotals(query),
  }),
}));

const totals: UsageTotals = { requests: 12, inputTokens: 800, outputTokens: 400, totalTokens: 1200, costUsd: 1.25 };

function renderCard(now = new Date("2026-12-13T08:30:00.000Z")) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MonthlyUsageCard now={now} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
  calls.teacherKeys.mockResolvedValue([{ provider: "openrouter" }]);
  calls.usageTotals.mockResolvedValue(totals);
});

afterEach(() => {
  cleanup();
});

test("utcMonthStart floors any instant to the first day of its UTC month", () => {
  expect(utcMonthStart(new Date("2026-12-13T08:30:00.000Z"))).toBe("2026-12-01T00:00:00.000Z");
  expect(utcMonthStart(new Date("2026-12-31T23:59:59.999Z"))).toBe("2026-12-01T00:00:00.000Z");
  expect(utcMonthStart(new Date("2027-01-01T00:00:00.000Z"))).toBe("2027-01-01T00:00:00.000Z");
  expect(utcMonthStart(new Date("2026-02-28T12:00:00.000Z"))).toBe("2026-02-01T00:00:00.000Z");
  expect(utcMonthStart(new Date("2028-02-29T00:00:00.000Z"))).toBe("2028-02-01T00:00:00.000Z");
  expect(utcMonthStart(new Date("2026-06-15T00:00:00+08:00"))).toBe("2026-06-01T00:00:00.000Z");
});

test("utcMonthLabel formats the UTC calendar month with a padded month number", () => {
  expect(utcMonthLabel(new Date("2026-12-13T08:30:00.000Z"))).toBe("2026-12");
  expect(utcMonthLabel(new Date("2026-03-01T00:00:00.000Z"))).toBe("2026-03");
  expect(utcMonthLabel(new Date("2027-01-01T00:00:00.000Z"))).toBe("2027-01");
});

test("renders the month statement for the current UTC month and the attributed totals", async () => {
  renderCard();
  expect(await screen.findByText("This month's spend")).toBeTruthy();
  expect(screen.getByText("2026-12 (UTC)")).toBeTruthy();
  await waitFor(() => expect(calls.usageTotals).toHaveBeenCalledWith({ from: "2026-12-01T00:00:00.000Z" }));
  expect(await screen.findByText("$1.25")).toBeTruthy();
  expect(screen.getByText("12")).toBeTruthy();
  expect(screen.getByText("1,200")).toBeTruthy();
});

test("sub-dollar costs keep four decimals so small spends stay readable", async () => {
  calls.usageTotals.mockResolvedValue({ ...totals, costUsd: 0.125 });
  renderCard();
  expect(await screen.findByText("$0.1250")).toBeTruthy();
});

test("a month with no recorded requests shows the empty copy instead of zero tiles", async () => {
  calls.usageTotals.mockResolvedValue({ requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0, costUsd: 0 });
  renderCard();
  expect(await screen.findByText("No usage this month yet.")).toBeTruthy();
  expect(screen.queryByText("$0.0000")).toBeNull();
});

test("a failed load shows an error with retry that refetches", async () => {
  calls.usageTotals.mockRejectedValueOnce(new Error("boom"));
  renderCard();
  expect(await screen.findByText("Couldn't load usage data.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("$1.25")).toBeTruthy();
});

test("the card stays hidden for a teacher without any key", async () => {
  calls.teacherKeys.mockResolvedValue([]);
  renderCard();
  await waitFor(() => expect(calls.teacherKeys).toHaveBeenCalled());
  expect(screen.queryByText("This month's spend")).toBeNull();
  expect(calls.usageTotals).not.toHaveBeenCalled();
});
test("the card waits for the key list instead of flashing the empty state", async () => {
  calls.teacherKeys.mockReturnValue(new Promise(() => {}));
  renderCard();
  await waitFor(() => expect(calls.teacherKeys).toHaveBeenCalled());
  expect(screen.queryByText("This month's spend")).toBeNull();
  expect(calls.usageTotals).not.toHaveBeenCalled();
});
