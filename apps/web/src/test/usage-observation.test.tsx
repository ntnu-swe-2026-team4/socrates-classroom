import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { UsageObservation } from "@/components/usage/UsageObservation";
import { setLocale } from "@/i18n";
import type { UsageBreakdown, UsageDetailPage, UsageSeries, UsageTotals } from "@socrates/contract";

const calls = vi.hoisted(() => ({
  usageSeries: vi.fn(),
  usageTotals: vi.fn(),
  usageBreakdown: vi.fn(),
  adminUsageSeries: vi.fn(),
  adminUsageTotals: vi.fn(),
  adminUsageBreakdown: vi.fn(),
  usageDetail: vi.fn(),
  adminUsageDetail: vi.fn(),
  teacherKeys: vi.fn(),
}));

vi.mock("@/api/queries", () => ({
  teacherKeysOptions: { queryKey: ["teacherKeys"], queryFn: () => calls.teacherKeys() },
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
    queryFn: () => calls.usageDetail(query),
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
    queryFn: () => calls.adminUsageDetail(query),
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

const emptyPage: UsageDetailPage = { items: [], nextCursor: null };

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
  calls.usageDetail.mockResolvedValue(emptyPage);
  calls.adminUsageDetail.mockResolvedValue(emptyPage);
  calls.teacherKeys.mockResolvedValue([{ provider: "openrouter" }]);
});

afterEach(() => {
  cleanup();
});

test("teacher series bars render with accessible names once loaded", async () => {
  renderPanel();
  const bar = await screen.findByRole("button", { name: /UTC: 500 tokens, 3 requests,/ });
  expect(bar).toBeTruthy();
  // Empty buckets are announced too, never silent unnamed buttons.
  expect(screen.getAllByRole("button", { name: /^No usage at .+ UTC$/ }).length).toBeGreaterThan(0);
  // The UTC range label echoes the server window.
  await waitFor(() => expect(screen.getByText(/· UTC$/u)).toBeTruthy());
});

test("week mode bars match the server's Monday-anchored buckets (not the epoch-Thursday grid)", async () => {
  renderPanel();
  // Default view is daily; the daily grid shares the ISO date keys, so the
  // Monday point is absent — the week point is the regression signal.
  await screen.findByRole("button", { name: /UTC: 500 tokens, 3 requests,/ });
  fireEvent.click(screen.getByRole("tab", { name: "Weekly" }));
  // Before the Monday-snap fix this never matched: the axis stepped in
  // Thursday-anchored weeks, so points.get(axisStart) missed every point and
  // every week bar rendered as an unnamed zero bar.
  const weekBar = await screen.findByRole("button", { name: /UTC: 500 tokens, 3 requests,/ });
  expect(weekBar.getAttribute("aria-label")).toBe("2026-02-09 UTC: 500 tokens, 3 requests, $0.5000");
  expect(screen.getByRole("button", { name: /UTC: 60 tokens, 1 requests,/ })).toBeTruthy();
});

test("admin variant renders totals and the credential dimension option", async () => {
  renderPanel("admin");
  expect(await screen.findByText("4")).toBeTruthy();
  expect(screen.getByRole("tab", { name: "Owner" })).toBeTruthy();
  expect(calls.adminUsageSeries).toHaveBeenCalled();
  expect(calls.usageSeries).not.toHaveBeenCalled();
});

test("totals lead with cost, and the cost metric re-ranks the breakdown (#625)", async () => {
  calls.usageBreakdown.mockResolvedValue({
    dimension: "provider",
    items: [
      { key: "cheap-bulk", requests: 3, inputTokens: 400, outputTokens: 100, totalTokens: 500, costUsd: 0.01 },
      { key: "pricey", requests: 1, inputTokens: 40, outputTokens: 20, totalTokens: 60, costUsd: 0.615 },
    ],
  } satisfies UsageBreakdown);
  renderPanel();
  expect(await screen.findByText("$0.6250")).toBeTruthy();
  const rankedNames = () =>
    screen
      .getAllByRole("listitem")
      .map((item) => item.textContent ?? "")
      .map((text) => (text.startsWith("pricey") ? "pricey" : text.startsWith("cheap-bulk") ? "cheap-bulk" : "?"));
  await screen.findByText("cheap-bulk");
  expect(rankedNames()).toEqual(["cheap-bulk", "pricey"]);
  fireEvent.click(screen.getByRole("tab", { name: "Cost (USD)" }));
  expect(rankedNames()).toEqual(["pricey", "cheap-bulk"]);
});

test("bucket detail shows input and output tokens and can be cleared (#625)", async () => {
  calls.usageDetail.mockResolvedValue({
    items: [
      {
        id: 1,
        createdAt: "2026-02-09T09:30:00.000Z",
        source: "teacher",
        provider: "openrouter",
        model: "z-ai/glm-5.3-flash",
        inputTokens: 200,
        outputTokens: 100,
        totalTokens: 300,
        costUsd: 0.3,
      },
    ],
    nextCursor: null,
  } satisfies UsageDetailPage);
  renderPanel();
  fireEvent.click(await screen.findByRole("button", { name: /UTC: 500 tokens, 3 requests,/ }));
  expect(await screen.findByText("200 in · 100 out · 300 tokens")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
  await waitFor(() => expect(screen.queryByText("200 in · 100 out · 300 tokens")).toBeNull());
});

test("a failed load shows an error with retry instead of an empty state (#625)", async () => {
  calls.usageSeries.mockRejectedValueOnce(new Error("boom"));
  renderPanel();
  expect(await screen.findByText("Couldn't load usage data.")).toBeTruthy();
  expect(screen.queryByText("No usage in this range yet.")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("button", { name: /UTC: 500 tokens, 3 requests,/ })).toBeTruthy();
});

test("a teacher with no keys and no usage is pointed at the key form (#625)", async () => {
  calls.teacherKeys.mockResolvedValue([]);
  calls.usageTotals.mockResolvedValue({ requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0, costUsd: 0 });
  renderPanel();
  const link = await screen.findByRole("link", { name: "Add an API key" });
  expect(link.getAttribute("href")).toBe("#provider-keys");
  expect(screen.queryByRole("tab", { name: "Daily" })).toBeNull();
});

test("a teacher who removed every key still sees past usage", async () => {
  calls.teacherKeys.mockResolvedValue([]);
  renderPanel();
  expect(await screen.findByRole("button", { name: /UTC: 500 tokens, 3 requests,/ })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Add an API key" })).toBeNull();
});

test("admin sees the platform and teacher split and owner names (#626)", async () => {
  calls.adminUsageTotals.mockImplementation((query: { source?: string }) =>
    Promise.resolve(
      query.source === "platform"
        ? { requests: 1, inputTokens: 30, outputTokens: 10, totalTokens: 140, costUsd: 0.125 }
        : query.source === "teacher"
          ? { requests: 3, inputTokens: 210, outputTokens: 110, totalTokens: 420, costUsd: 0.5 }
          : totals,
    ),
  );
  calls.adminUsageBreakdown.mockImplementation((query: { dimension?: string }) =>
    Promise.resolve(
      query.dimension === "credential"
        ? {
            dimension: "credential",
            items: [
              {
                key: "teacher:u_1",
                ownerName: "林老師",
                requests: 3,
                inputTokens: 210,
                outputTokens: 110,
                totalTokens: 420,
                costUsd: 0.5,
              },
              {
                key: "admin:ak_1",
                ownerName: "openrouter ····adm1",
                requests: 1,
                inputTokens: 30,
                outputTokens: 10,
                totalTokens: 140,
                costUsd: 0.125,
              },
            ],
          }
        : breakdown,
    ),
  );
  renderPanel("admin");
  expect(await screen.findByText("Platform keys 140 tok (25%) · Teacher keys 420 tok (75%)")).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "Owner" }));
  expect(await screen.findByText("林老師")).toBeTruthy();
  expect(screen.getByText("Platform key · openrouter ····adm1")).toBeTruthy();
});

test("totals and ranking follow the chart's window when the bucket size changes", async () => {
  const hourSeries: UsageSeries = {
    bucket: "hour",
    from: "2026-02-27T00:00:00.000Z",
    to: "2026-03-01T00:00:00.000Z",
    points: [],
  };
  calls.usageSeries.mockImplementation((query: { bucket: string }) =>
    Promise.resolve(query.bucket === "hour" ? hourSeries : weekSeries),
  );
  renderPanel();
  await waitFor(() => expect(calls.usageTotals).toHaveBeenLastCalledWith({ from: weekSeries.from, to: weekSeries.to }));
  expect(calls.usageBreakdown).toHaveBeenLastCalledWith({
    dimension: "provider",
    from: weekSeries.from,
    to: weekSeries.to,
  });
  fireEvent.click(screen.getByRole("tab", { name: "Hourly" }));
  await waitFor(() => expect(calls.usageTotals).toHaveBeenLastCalledWith({ from: hourSeries.from, to: hourSeries.to }));
  expect(calls.usageBreakdown).toHaveBeenLastCalledWith({
    dimension: "provider",
    from: hourSeries.from,
    to: hourSeries.to,
  });
});
