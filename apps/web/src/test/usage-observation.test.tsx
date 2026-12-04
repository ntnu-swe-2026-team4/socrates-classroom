import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { UsageObservation } from "@/components/usage/UsageObservation";
import { setLocale } from "@/i18n";
import type { UsageBreakdown, UsageSeries, UsageTotals } from "@socrates/contract";

const calls = vi.hoisted(() => ({
  usageSeries: vi.fn(),
  usageTotals: vi.fn(),
  usageBreakdown: vi.fn(),
  adminUsageSeries: vi.fn(),
  adminUsageTotals: vi.fn(),
  adminUsageBreakdown: vi.fn(),
}));

vi.mock("@/api/queries", () => ({
  usageSeriesOptions: (query: unknown) => ({
    queryKey: ["usage-series", query],
    queryFn: () => calls.usageSeries(query),
  }),
  usageTotalsOptions: (query: unknown) => ({
    queryKey: ["usage-totals", query],
    queryFn: () => calls.usageTotals(query),
  }),
  usageBreakdownOptions: (query: unknown) => ({
    queryKey: ["usage-breakdown", query],
    queryFn: () => calls.usageBreakdown(query),
  }),
  usageDetailOptions: (query: unknown) => ({
    queryKey: ["usage-detail", query],
    queryFn: () => Promise.resolve({ items: [], nextCursor: null }),
    initialPageParam: "",
    getNextPageParam: () => undefined,
  }),
  adminUsageSeriesOptions: (query: unknown) => ({
    queryKey: ["admin-usage-series", query],
    queryFn: () => calls.adminUsageSeries(query),
  }),
  adminUsageTotalsOptions: (query: unknown) => ({
    queryKey: ["admin-usage-totals", query],
    queryFn: () => calls.adminUsageTotals(query),
  }),
  adminUsageBreakdownOptions: (query: unknown) => ({
    queryKey: ["admin-usage-breakdown", query],
    queryFn: () => calls.adminUsageBreakdown(query),
  }),
  adminUsageDetailOptions: (query: unknown) => ({
    queryKey: ["admin-usage-detail", query],
    queryFn: () => Promise.resolve({ items: [], nextCursor: null }),
    initialPageParam: "",
    getNextPageParam: () => undefined,
  }),
}));

// Regression fixture for the week-axis anchor: the server's week buckets are
// Monday-anchored ("2026-02-09T00:00:00.000Z"), which never lands on the
// Thursday-anchored epoch grid a naive floor(Date/size)*size produces.
const weekSeries: UsageSeries = {
  bucket: "week",
  from: "2026-02-01T00:00:00.000Z",
  to: "2026-03-01T00:00:00.000Z",
  points: [
    {
      bucketStart: "2026-02-09T00:00:00.000Z",
      requests: 3,
      inputTokens: 200,
      outputTokens: 100,
      totalTokens: 500,
      costUsd: 0.5,
    },
    {
      bucketStart: "2026-02-16T00:00:00.000Z",
      requests: 1,
      inputTokens: 40,
      outputTokens: 20,
      totalTokens: 60,
      costUsd: 0.125,
    },
  ],
};

const totals: UsageTotals = { requests: 4, inputTokens: 240, outputTokens: 120, totalTokens: 560, costUsd: 0.625 };
const breakdown: UsageBreakdown = {
  dimension: "provider",
  items: [{ key: "openrouter", requests: 4, inputTokens: 240, outputTokens: 120, totalTokens: 560, costUsd: 0.625 }],
};

function renderPanel(variant: "teacher" | "admin" = "teacher") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <UsageObservation variant={variant} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
  calls.usageSeries.mockResolvedValue(weekSeries);
  calls.usageTotals.mockResolvedValue(totals);
  calls.usageBreakdown.mockResolvedValue(breakdown);
  calls.adminUsageSeries.mockResolvedValue(weekSeries);
  calls.adminUsageTotals.mockResolvedValue(totals);
  calls.adminUsageBreakdown.mockResolvedValue(breakdown);
});

afterEach(() => {
  cleanup();
});

test("teacher series bars render with accessible names once loaded", async () => {
  renderPanel();
  const bar = await screen.findByRole("button", { name: "500 tokens, 3 requests" });
  expect(bar).toBeTruthy();
  // Empty buckets are announced too, never silent unnamed buttons.
  expect(screen.getAllByRole("button", { name: "No usage in this bucket" }).length).toBeGreaterThan(0);
  // The UTC range label echoes the server window.
  await waitFor(() => expect(screen.getByText(/· UTC$/u)).toBeTruthy());
});

test("week mode bars match the server's Monday-anchored buckets (not the epoch-Thursday grid)", async () => {
  renderPanel();
  // Default view is daily; the daily grid shares the ISO date keys, so the
  // Monday point is absent — the week point is the regression signal.
  await screen.findByRole("button", { name: "500 tokens, 3 requests" });
  fireEvent.click(screen.getByRole("tab", { name: "Weekly" }));
  // Before the Monday-snap fix this never matched: the axis stepped in
  // Thursday-anchored weeks, so points.get(axisStart) missed every point and
  // every week bar rendered as an unnamed zero bar.
  const weekBar = await screen.findByRole("button", { name: "500 tokens, 3 requests" });
  expect(weekBar.getAttribute("aria-label")).toBe("500 tokens, 3 requests");
  expect(screen.getByRole("button", { name: "60 tokens, 1 requests" })).toBeTruthy();
});

test("admin variant renders totals and the credential dimension option", async () => {
  renderPanel("admin");
  expect(await screen.findByText("4")).toBeTruthy();
  expect(screen.getByRole("tab", { name: "Credential" })).toBeTruthy();
  expect(calls.adminUsageSeries).toHaveBeenCalled();
  expect(calls.usageSeries).not.toHaveBeenCalled();
});
