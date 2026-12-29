import type { ActivityLive } from "@socrates/contract";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api";
import {
  ActivityIdleTimeoutSettings,
  IdleTimeoutField,
  parseIdleTimeoutMinutes,
} from "@/components/ActivityIdleTimeout";
import { LiveBoard } from "@/components/LiveBoard";
import { setLocale } from "@/i18n";

const setIdleTimeout = vi.fn();

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  client: {
    activity: {
      setIdleTimeout: (...args: unknown[]) => setIdleTimeout(...args),
    },
  },
}));

beforeEach(() => {
  setLocale("en");
  setIdleTimeout.mockReset();
});

afterEach(cleanup);

describe("parseIdleTimeoutMinutes", () => {
  it("accepts whole minutes from 1 to 120", () => {
    expect(parseIdleTimeoutMinutes("1")).toBe(1);
    expect(parseIdleTimeoutMinutes("5")).toBe(5);
    expect(parseIdleTimeoutMinutes(" 120 ")).toBe(120);
  });

  it("rejects non-integers, empty input and out-of-range values", () => {
    expect(parseIdleTimeoutMinutes("")).toBeNull();
    expect(parseIdleTimeoutMinutes("0")).toBeNull();
    expect(parseIdleTimeoutMinutes("121")).toBeNull();
    expect(parseIdleTimeoutMinutes("5.5")).toBeNull();
    expect(parseIdleTimeoutMinutes("-3")).toBeNull();
    expect(parseIdleTimeoutMinutes("abc")).toBeNull();
  });
});

describe("IdleTimeoutField", () => {
  it("shows the limit error instead of the hint when invalid", () => {
    render(<IdleTimeoutField value="121" onChange={() => {}} invalid />);
    expect(screen.getByText("Enter a whole number from 1 to 120.")).toBeTruthy();
    expect(
      screen.getByRole("spinbutton", { name: "Student idle threshold (minutes)" }).getAttribute("aria-invalid"),
    ).toBe("true");
  });
});

describe("ActivityIdleTimeoutSettings", () => {
  it("saves an adjusted threshold and confirms the update", async () => {
    setIdleTimeout.mockResolvedValue({ idleTimeoutMinutes: 15 });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ActivityIdleTimeoutSettings activityId="a1" current={5} />
      </QueryClientProvider>,
    );
    const field = screen.getByRole("spinbutton", { name: "Student idle threshold (minutes)" });
    expect(field).toHaveProperty("value", "5");
    expect(screen.getByRole("button", { name: "Save threshold" })).toHaveProperty("disabled", true);
    fireEvent.change(field, { target: { value: "15" } });
    const save = screen.getByRole("button", { name: "Save threshold" });
    expect(save).toHaveProperty("disabled", false);
    fireEvent.click(save);
    await waitFor(() => expect(setIdleTimeout).toHaveBeenCalledWith({ id: "a1", idleTimeoutMinutes: 15 }));
    expect((await screen.findByRole("status")).textContent).toBe("Idle threshold saved");
  });

  it("keeps the save disabled for invalid input and maps save failures to localized copy", async () => {
    setIdleTimeout.mockRejectedValue(new ApiError("validation", "invalid"));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ActivityIdleTimeoutSettings activityId="a1" current={5} />
      </QueryClientProvider>,
    );
    const field = screen.getByRole("spinbutton", { name: "Student idle threshold (minutes)" });
    fireEvent.change(field, { target: { value: "121" } });
    expect(screen.getByRole("button", { name: "Save threshold" })).toHaveProperty("disabled", true);
    expect(screen.getByText("Enter a whole number from 1 to 120.")).toBeTruthy();
    fireEvent.change(field, { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Save threshold" }));
    expect((await screen.findByRole("alert")).textContent).toBe("The submitted data is invalid.");
  });
});

describe("LiveBoard idle threshold legend", () => {
  it("renders the activity's configured threshold instead of a fixed window", () => {
    const snapshot = {
      activityId: "a1",
      idleTimeoutMinutes: 12,
      asOf: "2026-01-01T01:00:00.000Z",
      joinCode: null,
      joinUrl: null,
      systemHealth: { kind: "healthy" },
      byokQuota: { kind: "unused" },
      status: "active",
      finishedAt: null,
      students: [],
    } satisfies ActivityLive;
    render(<LiveBoard snapshot={snapshot} sync="current" retrying={false} onRetry={() => {}} />);
    expect(screen.getAllByText(/12 minutes/)).toHaveLength(2);
  });
});
