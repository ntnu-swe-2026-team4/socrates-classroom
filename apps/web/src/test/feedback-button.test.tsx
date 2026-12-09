import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { FeedbackButton } from "@/components/FeedbackButton";
import { setLocale } from "@/i18n";

const calls = vi.hoisted(() => ({
  submitFeedback: vi.fn(),
}));

vi.mock("@/api", () => ({
  api: {
    submitFeedback: calls.submitFeedback,
  },
}));

function renderButton() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FeedbackButton />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
  calls.submitFeedback.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
});

test("opens from the fixed entry, submits rating + message + email + route, then thanks", async () => {
  renderButton();
  fireEvent.click(screen.getByText("Feedback"));

  const dialog = screen.getByRole("dialog");
  expect(dialog.getAttribute("aria-modal")).toBe("true");

  fireEvent.click(screen.getByRole("button", { name: "Great" }));
  fireEvent.change(screen.getByLabelText("Your message"), { target: { value: "註冊好麻煩" } });
  fireEvent.change(screen.getByLabelText("Email (optional, for follow-ups)"), {
    target: { value: "visitor@example.com" },
  });
  fireEvent.click(screen.getByText("Send feedback"));

  await waitFor(() => expect(screen.getByText("Got it — thank you!")).toBeTruthy());
  expect(calls.submitFeedback).toHaveBeenCalledTimes(1);
  expect(calls.submitFeedback).toHaveBeenCalledWith({
    rating: "great",
    message: "註冊好麻煩",
    email: "visitor@example.com",
    route: "/",
  });

  fireEvent.click(screen.getByText("Close"));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("submit stays disabled until a rating and a message are present", () => {
  renderButton();
  fireEvent.click(screen.getByText("Feedback"));

  const submit = screen.getByRole<HTMLButtonElement>("button", { name: "Send feedback" });
  expect(submit.disabled).toBe(true);

  fireEvent.click(screen.getByRole("button", { name: "Poor" }));
  expect(submit.disabled).toBe(true);

  fireEvent.change(screen.getByLabelText("Your message"), { target: { value: "   " } });
  expect(submit.disabled).toBe(true);

  fireEvent.change(screen.getByLabelText("Your message"), { target: { value: "ok" } });
  expect(submit.disabled).toBe(false);
  expect(calls.submitFeedback).not.toHaveBeenCalled();
});

test("guests can submit without an email — the field is optional", async () => {
  renderButton();
  fireEvent.click(screen.getByText("Feedback"));
  fireEvent.click(screen.getByRole("button", { name: "Okay" }));
  fireEvent.change(screen.getByLabelText("Your message"), { target: { value: "no email here" } });
  fireEvent.click(screen.getByText("Send feedback"));

  await waitFor(() => expect(screen.getByText("Got it — thank you!")).toBeTruthy());
  expect(calls.submitFeedback).toHaveBeenCalledWith({
    rating: "ok",
    message: "no email here",
    route: "/",
  });
});
