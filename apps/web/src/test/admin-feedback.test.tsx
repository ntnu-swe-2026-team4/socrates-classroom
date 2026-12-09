import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { FeedbackPage } from "@socrates/contract";
import { AdminFeedbackInbox } from "@/components/AdminFeedbackInbox";
import { setLocale } from "@/i18n";

const calls = vi.hoisted(() => ({
  adminFeedback: vi.fn(),
}));

vi.mock("@/api", () => ({
  api: {
    adminFeedback: calls.adminFeedback,
  },
}));

function pageOf(
  entries: Partial<FeedbackPage["items"][number]>[],
  nextCursor: string | null,
  total: number,
): FeedbackPage {
  return {
    total,
    nextCursor,
    items: entries.map((entry, index) => ({
      id: `fb_${index}`,
      rating: "ok",
      message: "hello",
      email: null,
      route: null,
      mode: "guest",
      userAgent: null,
      userId: null,
      createdAt: "2026-12-10T08:00:00.000Z",
      ...entry,
    })),
  };
}

function renderInbox() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminFeedbackInbox />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
  calls.adminFeedback.mockReset().mockImplementation((cursor?: string) => {
    if (!cursor) return Promise.resolve(pageOf([{ message: "first", rating: "great" }], "cursor-2", 3));
    return Promise.resolve(pageOf([{ message: "second", mode: "user", route: "/dialogue" }], null, 3));
  });
});

afterEach(() => {
  cleanup();
});

test("renders entries with rating tone, mode, route, and total; paginates by cursor", async () => {
  renderInbox();
  await waitFor(() => expect(screen.getByText("first")).toBeTruthy());
  expect(screen.getByText("guest")).toBeTruthy();
  expect(screen.getByText("3 entries")).toBeTruthy();
  expect(calls.adminFeedback.mock.calls[0]?.[0]).toBeUndefined();

  fireEvent.click(screen.getByText("Load more"));
  await waitFor(() => expect(screen.getByText("second")).toBeTruthy());
  expect(calls.adminFeedback.mock.calls[1]).toEqual(["cursor-2"]);
  expect(screen.getByText("member")).toBeTruthy();
  expect(screen.getByText("/dialogue")).toBeTruthy();
  expect(screen.queryByText("Load more")).toBeNull();
});

test("renders the empty state when no feedback has arrived", async () => {
  calls.adminFeedback.mockResolvedValue(pageOf([], null, 0));
  renderInbox();
  await waitFor(() => expect(screen.getByText("No feedback received yet.")).toBeTruthy());
  expect(screen.getByText("0 entries")).toBeTruthy();
});
