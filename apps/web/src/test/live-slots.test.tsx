import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { activitySlotsOptions } from "@/api/queries";
import { setLocale } from "@/i18n";

const listActivitySlots = vi.fn();

vi.mock("@/api", () => ({
  ApiError: class ApiError extends Error {},
  api: {
    listActivitySlots: (...args: unknown[]) => listActivitySlots(...args),
  },
}));

setLocale("en");

beforeEach(() => {
  vi.useFakeTimers();
  let calls = 0;
  listActivitySlots.mockReset().mockImplementation(() => {
    calls += 1;
    return Promise.resolve({ maxSlots: 6, slots: [], calls });
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Harness({ poll }: { poll: boolean }) {
  const query = useQuery(activitySlotsOptions("a1", poll));
  return <p data-testid="calls">{query.data ? String(query.data.slots.length) : "loading"}</p>;
}

async function mount(poll: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <Harness poll={poll} />
    </QueryClientProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  return {
    client,
    rerender: (next: boolean) =>
      view.rerender(
        <QueryClientProvider client={client}>
          <Harness poll={next} />
        </QueryClientProvider>,
      ),
  };
}

test("polls the test-dialogue slots while the activity runs", async () => {
  await mount(true);
  expect(listActivitySlots).toHaveBeenCalledTimes(1);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5_000);
  });
  expect(listActivitySlots).toHaveBeenCalledTimes(2);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5_000);
  });
  expect(listActivitySlots).toHaveBeenCalledTimes(3);
});

test("does not poll after the activity finishes", async () => {
  await mount(false);
  expect(listActivitySlots).toHaveBeenCalledTimes(1);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15_000);
  });
  expect(listActivitySlots).toHaveBeenCalledTimes(1);
});

test("stops polling the moment the activity finishes mid-session", async () => {
  const { rerender } = await mount(true);
  expect(listActivitySlots).toHaveBeenCalledTimes(1);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5_000);
  });
  expect(listActivitySlots).toHaveBeenCalledTimes(2);
  rerender(false);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(20_000);
  });
  expect(listActivitySlots).toHaveBeenCalledTimes(2);
});
