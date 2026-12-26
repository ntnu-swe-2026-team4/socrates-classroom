import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AdminHealth } from "@socrates/contract";
import { AdminSystemHealth, gigabytesOf, percentOf, usedSizeOf } from "@/components/AdminSystemHealth";
import { setLocale } from "@/i18n";

const calls = vi.hoisted(() => ({
  adminHealth: vi.fn(),
}));

vi.mock("@/api", () => ({
  client: {
    platform: {
      systemHealth: calls.adminHealth,
    },
  },
}));

const healthy: AdminHealth = {
  ledger: {
    degraded: false,
    credentials: [
      {
        provider: "openrouter",
        model: "z-ai/glm-5.3-flash",
        credential: "platform",
        inFlight: 2,
        inFlightProvider: 2,
        cooldown: false,
        failureClass: null,
        failures: 0,
        leases: 2,
        tombstones: 0,
      },
    ],
  },
  storage: { bytes: 4_000_000_000, limitBytes: 10_000_000_000, state: "ok" },
};

function renderHealth() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminSystemHealth />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
  calls.adminHealth.mockResolvedValue(healthy);
});

afterEach(() => {
  cleanup();
});

test("renders provider status and storage usage in readable language", async () => {
  renderHealth();
  expect(await screen.findByText("Platform providers")).toBeDefined();
  expect(screen.getByText("openrouter · z-ai/glm-5.3-flash")).toBeDefined();
  expect(screen.getByText("AI routing is healthy; no provider is cooling down.")).toBeDefined();
  expect(screen.getByText("Serving normally")).toBeDefined();
  expect(screen.getByText("2 in flight")).toBeDefined();
  expect(screen.getByText("4.00 GB of 10.00 GB used (40%)")).toBeDefined();
  expect(screen.getByText("Plenty of headroom.")).toBeDefined();
});

test("does not claim routing is healthy when no provider has reported status", async () => {
  calls.adminHealth.mockResolvedValue({ ...healthy, ledger: { degraded: false, credentials: [] } });
  renderHealth();
  expect(await screen.findByText("No provider status yet.")).toBeDefined();
  expect(screen.queryByText("AI routing is healthy; no provider is cooling down.")).toBeNull();
});

test("renders a cooling provider with the failure class spelled out, never as a raw code", async () => {
  calls.adminHealth.mockResolvedValue({
    ...healthy,
    ledger: {
      degraded: false,
      credentials: [
        {
          provider: "openrouter",
          model: "z-ai/glm-5.3-flash",
          credential: "platform",
          inFlight: 0,
          inFlightProvider: 0,
          cooldown: true,
          failureClass: "rate_limit",
          failures: 5,
          leases: 0,
          tombstones: 1,
        },
        {
          provider: "workers-ai",
          model: "@cf/zai-org/glm-5.3",
          credential: "platform",
          inFlight: 0,
          inFlightProvider: 0,
          cooldown: false,
          failureClass: null,
          failures: 0,
          leases: 0,
          tombstones: 0,
        },
      ],
    },
  });
  const view = renderHealth();
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("The AI service is temporarily busy; it will recover on its own.");
  expect(screen.getByText(/Provider is rate limiting requests/)).toBeDefined();
  expect(screen.getByText(/5 consecutive failures/)).toBeDefined();
  expect(screen.getByText("Serving normally")).toBeDefined();
  expect(screen.queryByText("AI routing is healthy; no provider is cooling down.")).toBeNull();
  expect(view.container.textContent ?? "").not.toContain("rate_limit");
});

test("labels admin key shards and maps every failure class to its readable copy", async () => {
  const classes = ["rate_limit", "quota", "credit", "general"] as const;
  const expected: Record<(typeof classes)[number], string> = {
    rate_limit: "Provider is rate limiting requests",
    quota: "Provider quota exhausted",
    credit: "Provider credits exhausted",
    general: "Provider reported an error",
  };
  for (const failureClass of classes) {
    calls.adminHealth.mockResolvedValue({
      ...healthy,
      ledger: {
        degraded: false,
        credentials: [
          {
            provider: "openrouter",
            model: "z-ai/glm-5.3-flash",
            credential: "admin:ak_1",
            inFlight: 0,
            inFlightProvider: 0,
            cooldown: true,
            failureClass,
            failures: 5,
            leases: 0,
            tombstones: 0,
          },
        ],
      },
    });
    const view = renderHealth();
    expect(await screen.findByText("Platform BYOK key")).toBeDefined();
    expect(screen.getByText(new RegExp(expected[failureClass]))).toBeDefined();
    expect(view.container.textContent ?? "").not.toContain("admin:ak_1");
    view.unmount();
  }
});

test("warns when the ledger is degraded even if some shards answered", async () => {
  calls.adminHealth.mockResolvedValue({
    ...healthy,
    ledger: {
      degraded: true,
      credentials: [
        {
          provider: "openrouter",
          model: "z-ai/glm-5.3-flash",
          credential: "platform",
          inFlight: 2,
          inFlightProvider: 2,
          cooldown: false,
          failureClass: null,
          failures: 0,
          leases: 2,
          tombstones: 0,
        },
      ],
    },
  });
  renderHealth();
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("AI routing status is temporarily incomplete");
  expect(screen.getByText("openrouter · z-ai/glm-5.3-flash")).toBeDefined();
  expect(screen.queryByText("AI routing is healthy; no provider is cooling down.")).toBeNull();
});

test("escalates storage copy through warning and critical bands", async () => {
  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 6_000_000_000, limitBytes: 10_000_000_000, state: "warning" },
  });
  const view = renderHealth();
  const warning = await screen.findByText("Storage is filling up; start planning data cleanup or sharding.");
  expect(warning.getAttribute("role")).toBe("alert");
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 9_000_000_000, limitBytes: 10_000_000_000, state: "critical" },
  });
  renderHealth();
  const alerts = await screen.findAllByRole("alert");
  expect(
    alerts.some((alert) => alert.textContent.includes("Storage is near the D1 limit; writes will soon fail.")),
  ).toBe(true);
});

test("formats a small non-empty database without rendering a fake zero size", async () => {
  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 163_840, limitBytes: 10_000_000_000, state: "ok" },
  });
  renderHealth();
  expect(await screen.findByText("163.8 KB of 10.00 GB used (<0.01%)")).toBeDefined();
  expect(screen.queryByText(/\(0\.00%\)/)).toBeNull();
});

test("keeps displayed storage size and percentage inside the measured band", async () => {
  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 5_950_000_000, limitBytes: 10_000_000_000, state: "ok" },
  });
  let view = renderHealth();
  expect(await screen.findByText("5.95 GB of 10.00 GB used (59%)")).toBeDefined();
  expect(screen.getByText("Plenty of headroom.")).toBeDefined();
  expect(screen.queryByText(/\(60%\)/)).toBeNull();
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 9_990_000_000, limitBytes: 10_000_000_000, state: "critical" },
  });
  view = renderHealth();
  expect(await screen.findByText("9.99 GB of 10.00 GB used (99%)")).toBeDefined();
  expect(screen.queryByText(/\(100%\)/)).toBeNull();
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 999_950_000, limitBytes: 10_000_000_000, state: "ok" },
  });
  view = renderHealth();
  expect(await screen.findByText("999.9 MB of 10.00 GB used (9%)")).toBeDefined();
  expect(screen.queryByText(/1000\.0 MB/)).toBeNull();
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 999_950, limitBytes: 10_000_000_000, state: "ok" },
  });
  view = renderHealth();
  expect(await screen.findByText("999.9 KB of 10.00 GB used (<0.01%)")).toBeDefined();
  expect(screen.queryByText(/1000\.0 KB/)).toBeNull();
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 1_000_000, limitBytes: 10_000_000_000, state: "ok" },
  });
  renderHealth();
  expect(await screen.findByText("1.0 MB of 10.00 GB used (0.01%)")).toBeDefined();
  expect(screen.queryByText(/\(0%\)/)).toBeNull();
});

test("truncates exact decimal values without binary floating point drifting a unit or percent down", async () => {
  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 1_130_000_000, limitBytes: 10_000_000_000, state: "ok" },
  });
  let view = renderHealth();
  expect(await screen.findByText("1.13 GB of 10.00 GB used (11%)")).toBeDefined();
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 7_000_000, limitBytes: 10_000_000_000, state: "ok" },
  });
  view = renderHealth();
  expect(await screen.findByText("7.0 MB of 10.00 GB used (0.07%)")).toBeDefined();
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 2_900_000_000, limitBytes: 10_000_000_000, state: "ok" },
  });
  renderHealth();
  expect(await screen.findByText("2.90 GB of 10.00 GB used (29%)")).toBeDefined();
});

test("floors neighbors just below a decimal boundary instead of rounding up", async () => {
  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 1_129_999_999, limitBytes: 10_000_000_000, state: "ok" },
  });
  let view = renderHealth();
  expect(await screen.findByText("1.12 GB of 10.00 GB used (11%)")).toBeDefined();
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 6_999_999, limitBytes: 10_000_000_000, state: "ok" },
  });
  view = renderHealth();
  expect(await screen.findByText("6.9 MB of 10.00 GB used (0.06%)")).toBeDefined();
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 2_899_999_999, limitBytes: 10_000_000_000, state: "ok" },
  });
  view = renderHealth();
  expect(await screen.findByText("2.89 GB of 10.00 GB used (28%)")).toBeDefined();
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 999_999_999, limitBytes: 10_000_000_000, state: "ok" },
  });
  view = renderHealth();
  expect(await screen.findByText("999.9 MB of 10.00 GB used (9%)")).toBeDefined();
  view.unmount();

  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 5_999_999_999, limitBytes: 10_000_000_000, state: "ok" },
  });
  renderHealth();
  expect(await screen.findByText("5.99 GB of 10.00 GB used (59%)")).toBeDefined();
  expect(screen.getByText("Plenty of headroom.")).toBeDefined();
  expect(screen.queryByText(/\(60%\)/)).toBeNull();
});

test("shows only the unreadable notice when the storage probe is unknown", async () => {
  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 0, limitBytes: 10_000_000_000, state: "unknown" },
  });
  renderHealth();
  expect(await screen.findByText("Database size is temporarily unreadable.")).toBeDefined();
  expect(screen.queryByText(/GB/)).toBeNull();
});

test("offers a retry when the health read fails", async () => {
  calls.adminHealth.mockRejectedValue(new Error("down"));
  renderHealth();
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("Health status is temporarily unreadable.");
  calls.adminHealth.mockResolvedValue(healthy);
  alert.querySelector("button")?.click();
  await waitFor(() => expect(screen.getByText("Plenty of headroom.")).toBeDefined());
});

const D1_LIMIT_BYTES = 10_000_000_000;
const LIMIT_BYTES = BigInt(D1_LIMIT_BYTES);
const LIMIT_TENTHS = LIMIT_BYTES * 10n;

const scaledDecimal = (numerator: bigint, denominator: bigint, digits: number): string => {
  const scale = 10n ** BigInt(digits);
  const floored = numerator / denominator;
  return `${floored / scale}.${(floored % scale).toString().padStart(digits, "0")}`;
};

const referenceUsedSizeOf = (tenths: bigint): string => {
  if (tenths >= 10_000_000_000n) return `${scaledDecimal(tenths * 10n, 1_000_000_000n, 2)} GB`;
  if (tenths >= 10_000_000n) return `${scaledDecimal(tenths, 1_000_000n, 1)} MB`;
  if (tenths >= 10_000n) return `${scaledDecimal(tenths, 1_000n, 1)} KB`;
  const whole = tenths / 10n;
  const remainder = tenths % 10n;
  return remainder === 0n ? `${whole} B` : `${whole}.${remainder} B`;
};

const referenceGigabytesOf = (bytes: bigint): string => `${scaledDecimal(bytes * 100n, 1_000_000_000n, 2)} GB`;

const referencePercentOf = (tenths: bigint): string => {
  const numerator = tenths * 10n;
  if (numerator <= 0n) return "0%";
  if (numerator * 100n < LIMIT_BYTES) return "<0.01%";
  if (numerator < LIMIT_BYTES) return `${scaledDecimal(numerator * 100n, LIMIT_BYTES, 2)}%`;
  return `${numerator / LIMIT_BYTES}%`;
};

const displayedPercentValue = (text: string): number => (text === "<0.01%" ? 0 : Number(text.slice(0, -1)));

test("property: storage usage formatting matches exact decimal truncation across the byte domain", () => {
  const failures: string[] = [];
  const inspect = (tenths: bigint): void => {
    if (failures.length >= 8) return;
    const bytes = Number(tenths) / 10;
    const used = usedSizeOf(bytes);
    const percent = percentOf(bytes, D1_LIMIT_BYTES);
    const expectedUsed = referenceUsedSizeOf(tenths);
    const expectedPercent = referencePercentOf(tenths);
    if (used !== expectedUsed) failures.push(`used ${tenths}: got ${used}, want ${expectedUsed}`);
    if (percent !== expectedPercent) failures.push(`percent ${tenths}: got ${percent}, want ${expectedPercent}`);
    const usage = `${used} of ${gigabytesOf(D1_LIMIT_BYTES)} used (${percent})`;
    const expectedUsage = `${expectedUsed} of ${referenceGigabytesOf(LIMIT_BYTES)} used (${expectedPercent})`;
    if (usage !== expectedUsage) failures.push(`usage ${tenths}: got ${usage}, want ${expectedUsage}`);
    const shown = displayedPercentValue(percent);
    if (tenths * 100n < LIMIT_TENTHS * 60n && shown >= 60) failures.push(`ok band showed ${percent} at ${tenths}`);
    if (tenths * 100n < LIMIT_TENTHS * 80n && shown >= 80) failures.push(`warning band showed ${percent} at ${tenths}`);
    const [mantissa, unit] = used.split(" ");
    if ((unit === "KB" || unit === "MB") && Number(mantissa) > 999.9)
      failures.push(`mantissa promoted at ${tenths}: ${used}`);
  };
  const stride = 999_983;
  for (let bytes = 0; bytes <= D1_LIMIT_BYTES; bytes += stride) {
    const base = BigInt(bytes) * 10n;
    for (const digit of [0n, 1n, 4n, 5n, 9n]) inspect(base + digit);
  }
  const boundaries: bigint[] = [];
  for (let basisPoint = 1; basisPoint <= 100; basisPoint += 1) {
    boundaries.push(BigInt(basisPoint) * 1_000_000n);
  }
  for (let wholePercent = 1; wholePercent <= 100; wholePercent += 1) {
    boundaries.push(BigInt(wholePercent) * 100_000_000n);
  }
  for (const unitThresholdBytes of [1_000n, 1_000_000n, 1_000_000_000n]) {
    boundaries.push(unitThresholdBytes);
  }
  for (const boundary of boundaries) {
    const base = boundary * 10n;
    for (const offset of [-10n, -5n, -4n, -1n, 0n, 1n, 4n, 5n, 9n]) {
      const tenths = base + offset;
      if (tenths >= 0n && tenths <= LIMIT_TENTHS) inspect(tenths);
    }
  }
  expect(failures).toEqual([]);
});
