import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AdminHealth } from "@socrates/contract";
import { AdminSystemHealth } from "@/components/AdminSystemHealth";
import { setLocale } from "@/i18n";

const calls = vi.hoisted(() => ({
  adminHealth: vi.fn(),
}));

vi.mock("@/api", () => ({
  client: {
    platform: {
      health: calls.adminHealth,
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
  expect(screen.getByText("Serving normally")).toBeDefined();
  expect(screen.getByText("2 in flight")).toBeDefined();
  expect(screen.getByText("4.00 GB of 10.00 GB used (40%)")).toBeDefined();
  expect(screen.getByText("Plenty of headroom.")).toBeDefined();
});

test("summarizes an empty healthy fleet", async () => {
  calls.adminHealth.mockResolvedValue({ ...healthy, ledger: { degraded: false, credentials: [] } });
  renderHealth();
  expect(await screen.findByText("AI routing is healthy; no provider is cooling down.")).toBeDefined();
  expect(screen.getByText("No provider status yet.")).toBeDefined();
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
      ],
    },
  });
  renderHealth();
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("The AI service is temporarily busy; it will recover on its own.");
  expect(screen.getByText(/Provider is rate limiting requests/)).toBeDefined();
  expect(screen.getByText(/5 consecutive failures/)).toBeDefined();
  expect(screen.queryByText("rate_limit")).toBeNull();
});

test("warns when the ledger is degraded even if some shards answered", async () => {
  calls.adminHealth.mockResolvedValue({ ...healthy, ledger: { degraded: true, credentials: [] } });
  renderHealth();
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("AI routing status is temporarily incomplete");
  expect(screen.getByText("No provider status yet.")).toBeDefined();
});

test("escalates storage copy through warning and critical bands", async () => {
  calls.adminHealth.mockResolvedValue({
    ...healthy,
    storage: { bytes: 6_000_000_000, limitBytes: 10_000_000_000, state: "warning" },
  });
  const view = renderHealth();
  expect(await screen.findByText("Storage is growing fast; start planning data cleanup or sharding.")).toBeDefined();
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

test("offers a retry when the health read fails", async () => {
  calls.adminHealth.mockRejectedValue(new Error("down"));
  renderHealth();
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("Health status is temporarily unreadable.");
  calls.adminHealth.mockResolvedValue(healthy);
  alert.querySelector("button")?.click();
  await waitFor(() => expect(screen.getByText("Plenty of headroom.")).toBeDefined());
});
