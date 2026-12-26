import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { activitySlotsOptions } from "@/api/queries";
import { contractFetch } from "./helpers";

function slotsResponse(concludedAt: string | null) {
  return {
    activityId: "activity-1",
    mode: "test",
    maxSlots: 30,
    slots: [{ id: "slot-1", name: "甲", rounds: 2, lastUtterance: "我說完了", concludedAt }],
  };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function mountSlots(poll = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useQuery(activitySlotsOptions("activity-1", poll)), { wrapper });
}

async function settle(check: () => boolean) {
  for (let i = 0; i < 50 && !check(); i++) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
  }
}

async function refetchAfter(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  document.documentElement.lang = "zh-TW";
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("#667: the slot list refetches on its own, so a concluded slot appears without a manual refresh", async () => {
  let calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : String(input);
        const path = new URL(url, "http://localhost").pathname;
        if (path === "/api/activities/activity-1/slots") {
          calls++;
          return jsonResponse(slotsResponse(calls === 1 ? null : "2026-01-01T00:05:00.000Z"));
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const { result } = mountSlots();
  await settle(() => result.current.data !== undefined);
  expect(result.current.data?.slots[0]?.concludedAt).toBeNull();
  expect(calls).toBe(1);

  await refetchAfter(5_000);
  expect(calls).toBe(2);
  expect(result.current.data?.slots[0]?.concludedAt).toBe("2026-01-01T00:05:00.000Z");

  await refetchAfter(5_000);
  expect(calls).toBe(3);
});

test("#667: a transient failure slows polling to 15s and recovers to 5s once a request succeeds", async () => {
  let calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : String(input);
        const path = new URL(url, "http://localhost").pathname;
        if (path === "/api/activities/activity-1/slots") {
          calls++;
          if (calls === 2) return jsonResponse({ message: "bad gateway", code: "internal_error" }, 502);
          return jsonResponse(slotsResponse("2026-01-01T00:05:00.000Z"));
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const { result } = mountSlots();
  await settle(() => result.current.data !== undefined);
  expect(calls).toBe(1);

  await refetchAfter(5_000);
  expect(calls).toBe(2);
  await settle(() => result.current.error !== null);

  await refetchAfter(5_000);
  expect(calls).toBe(2);
  await refetchAfter(10_000);
  expect(calls).toBe(3);
  await settle(() => result.current.data !== undefined);

  await refetchAfter(5_000);
  expect(calls).toBe(4);
});

test("#667: an unavailable slot resource stops polling instead of retrying forever", async () => {
  let calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : String(input);
        const path = new URL(url, "http://localhost").pathname;
        if (path === "/api/activities/activity-1/slots") {
          calls++;
          return jsonResponse({ code: "not_found", message: "gone" }, 404);
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const { result } = mountSlots();
  await settle(() => result.current.error !== null);
  expect(calls).toBe(1);

  await refetchAfter(15_000);
  expect(calls).toBe(1);
  expect(result.current.error).toBeTruthy();
});

test("#667: a finished activity stops slot polling", async () => {
  let calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : String(input);
        const path = new URL(url, "http://localhost").pathname;
        if (path === "/api/activities/activity-1/slots") {
          calls++;
          return jsonResponse(slotsResponse("2026-01-01T00:05:00.000Z"));
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const { result } = mountSlots(false);
  await settle(() => result.current.data !== undefined);
  expect(calls).toBe(1);

  await refetchAfter(15_000);
  expect(calls).toBe(1);
});
