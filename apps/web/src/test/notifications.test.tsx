import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "@/api/client";
import { NotificationComposer } from "@/components/Notifications";
import { setLocale } from "@/i18n";

const calls = vi.hoisted(() => ({
  postAdminNotification: vi.fn(),
}));

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  client: {
    notifications: {
      adminCreate: calls.postAdminNotification,
    },
  },
}));

function renderComposer() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NotificationComposer />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
  calls.postAdminNotification.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
});

test("a delivered notification post shows no error", async () => {
  renderComposer();
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Hello" } });
  fireEvent.click(screen.getByRole("button", { name: "Send notice" }));
  await waitFor(() => expect(calls.postAdminNotification).toHaveBeenCalledOnce());
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(calls.postAdminNotification).toHaveBeenCalledWith({ title: "Hello", body: "" });
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a failed notification post maps the ApiError code to localized copy", async () => {
  calls.postAdminNotification.mockRejectedValueOnce(new ApiError("forbidden", "internal: policy denied"));
  renderComposer();
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Hello" } });
  fireEvent.click(screen.getByRole("button", { name: "Send notice" }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("You are not allowed to do that");
  expect(alert.textContent).not.toContain("internal: policy denied");
});

test("a failed notification post with an unexpected failure shows the generic fallback", async () => {
  calls.postAdminNotification.mockRejectedValueOnce(new Error("socket hang up"));
  renderComposer();
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Hello" } });
  fireEvent.click(screen.getByRole("button", { name: "Send notice" }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("Something went wrong");
});
