import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { JoinCodeModal } from "@/components/JoinCodeModal";
import { setLocale } from "@/i18n";
import { stubElementLayout } from "./layout";

type ShareFn = (data?: ShareData) => Promise<void>;

function stubNavigator(options: { share?: ShareFn; writeText?: (text: string) => Promise<void> } = {}) {
  const writeText = options.writeText ?? vi.fn(async () => {});
  const clipboard = { writeText };
  const overrides: Record<string, unknown> = { clipboard };
  if (options.share) overrides.share = options.share;
  vi.stubGlobal("navigator", Object.assign(Object.create(navigator), overrides));
  return { writeText, share: options.share };
}

function renderModal(overrides: Partial<Parameters<typeof JoinCodeModal>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <JoinCodeModal
        onClose={() => {}}
        label="Class join code"
        title="Class join code"
        code="abc234"
        url="/join/abc234"
        hint="Share this code with students."
        {...overrides}
      />
    </QueryClientProvider>,
  );
}

let restoreLayout: (() => void) | undefined;

beforeEach(() => {
  setLocale("en");
  restoreLayout = stubElementLayout();
});

afterEach(() => {
  cleanup();
  restoreLayout?.();
  restoreLayout = undefined;
  vi.unstubAllGlobals();
});

test("portals the dialog to document.body and hides a duplicate eyebrow", () => {
  const view = renderModal();
  const dialog = screen.getByRole("dialog", { name: "Class join code" });
  expect(view.container.querySelector('[role="dialog"]')).toBeNull();
  expect(document.body.contains(dialog)).toBe(true);
  expect(screen.getAllByText("Class join code")).toHaveLength(1);
});

test("marks the code and join URL as untranslatable and exposes the close touch target", () => {
  renderModal({ label: "Activity invite code", title: "Invite students", subtitle: "Justice" });
  expect(screen.getByText("Activity invite code")).toBeTruthy();
  expect(screen.getByText("abc234").getAttribute("translate")).toBe("no");
  expect(screen.getByText(`${window.location.origin}/join/abc234`).getAttribute("translate")).toBe("no");
  const close = screen.getByRole("button", { name: "Close" });
  expect(close.className).toContain("touch-target");
  expect(close.className).toContain("size-8");
});

test("renders children in the classroom controls slot", () => {
  renderModal({ children: <button type="button">Reset code</button> });
  expect(screen.getByRole("button", { name: "Reset code" })).toBeTruthy();
});

test("announces the copied state to screen readers and copies the join link", async () => {
  const writeText = vi.fn(async () => {});
  stubNavigator({ writeText });
  renderModal();
  expect(screen.getByRole("status").textContent).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "Copy join link" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/join/abc234`));
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Copied"));
});

test("shows the share button only when navigator.share exists", () => {
  stubNavigator();
  const view = renderModal();
  expect(screen.queryByRole("button", { name: "Share join link" })).toBeNull();
  view.unmount();
  stubNavigator({ share: vi.fn(async () => {}) });
  renderModal();
  expect(screen.getByRole("button", { name: "Share join link" })).toBeTruthy();
});

test("shares the join link with the subtitle as title and falls back to the modal title", async () => {
  const share = vi.fn(async () => {});
  stubNavigator({ share });
  const view = renderModal({ label: "Activity invite code", title: "Invite students", subtitle: "Justice" });
  fireEvent.click(screen.getByRole("button", { name: "Share join link" }));
  await waitFor(() =>
    expect(share).toHaveBeenCalledWith({ title: "Justice", url: `${window.location.origin}/join/abc234` }),
  );
  view.unmount();
  share.mockClear();
  renderModal({ label: "Activity invite code", title: "Invite students" });
  fireEvent.click(screen.getByRole("button", { name: "Share join link" }));
  await waitFor(() =>
    expect(share).toHaveBeenCalledWith({ title: "Invite students", url: `${window.location.origin}/join/abc234` }),
  );
});

test("ignores AbortError from native sharing", async () => {
  const writeText = vi.fn(async () => {});
  const share = vi.fn(async () => {
    throw new DOMException("Aborted", "AbortError");
  });
  stubNavigator({ share, writeText });
  renderModal();
  fireEvent.click(screen.getByRole("button", { name: "Share join link" }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  expect(writeText).not.toHaveBeenCalled();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("falls back to copying the link when native sharing fails", async () => {
  const writeText = vi.fn(async () => {});
  const share = vi.fn(async () => {
    throw new Error("share failed");
  });
  stubNavigator({ share, writeText });
  renderModal();
  fireEvent.click(screen.getByRole("button", { name: "Share join link" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/join/abc234`));
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Copied"));
});

test("reports a copy failure when both sharing and clipboard copying fail", async () => {
  const writeText = vi.fn(async () => {
    throw new Error("clipboard denied");
  });
  const share = vi.fn(async () => {
    throw new Error("share failed");
  });
  stubNavigator({ share, writeText });
  renderModal();
  fireEvent.click(screen.getByRole("button", { name: "Share join link" }));
  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Couldn’t copy the link"));
});
