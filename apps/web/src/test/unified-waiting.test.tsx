import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AppShell } from "@/components/AppShell";
import { PanelState } from "@/components/ClassroomCommunity";
import { Pending } from "@/components/ui";
import { setLocale } from "@/i18n";
import { contractFetch, fetchPath } from "./helpers";

const calls = vi.hoisted(() => ({ pathname: "/home", status: "idle" }));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to?: string }) => <a href={to ?? "#"}>{children}</a>,
  useNavigate: () => async () => undefined,
  useRouterState: ({ select }: { select: (state: unknown) => unknown }) =>
    select({ location: { pathname: calls.pathname }, status: calls.status }),
}));

vi.mock("@/lib/socrates/scene", () => ({
  createSocratesScene: () => ({
    setSpeaking: vi.fn(),
    setAmplitude: vi.fn(),
    setExpression: vi.fn(),
    dispose: vi.fn(),
  }),
}));

function shell() {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AppShell>
        <p>page body</p>
      </AppShell>
    </QueryClientProvider>
  );
}

function mountShell(pathname: string, status: "idle" | "pending" = "idle") {
  calls.pathname = pathname;
  calls.status = status;
  return render(shell());
}

beforeEach(() => {
  setLocale("en");
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL) => {
      const path = fetchPath(input);
      if (path === "/api/me")
        return Response.json({ id: "u1", name: "User", isAdmin: false, emailVerified: true, isAnonymous: false });
      if (path === "/api/me/profile") {
        return Response.json({ name: "User", email: null, lang: "en", avatar: null });
      }
      if (path === "/api/me/preferences") return Response.json({ tourSeen: true, dialogueGuidance: "multiplist" });
      if (path === "/api/background-tasks") return Response.json([]);
      return Response.json({ items: [], unread: 0 });
    }),
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("Pending renders a busy status region whose label is exposed to screen readers", () => {
  render(<Pending label="Loading now" />);
  const region = screen.getByRole("status");
  expect(region.getAttribute("aria-busy")).toBe("true");
  expect(region.textContent).toContain("Loading now");
});

test("Pending page variant fills the route area while the panel variant stays inline", () => {
  const page = render(<Pending label="Loading" page />);
  expect(page.getByRole("status").className).toContain("min-h-dvh");
  cleanup();
  const panel = render(<Pending label="Loading" />);
  expect(panel.getByRole("status").className).not.toContain("min-h-dvh");
});

test("PanelState shows the unified pending region while loading and the alert with retry on failure", async () => {
  const { rerender } = render(<PanelState pending error={false} retry={() => {}} />);
  expect(screen.getByRole("status").textContent).toContain("Loading");
  rerender(<PanelState pending={false} error retry={onRetry} />);
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getByRole("alert").textContent).toContain("Something went wrong");
  screen.getByRole("button", { name: "Try again" }).click();
  expect(retryCount).toBe(1);
});

let retryCount = 0;
function onRetry() {
  retryCount += 1;
}

test("the shell shows the route progress bar only while a navigation is loading", async () => {
  mountShell("/home", "pending");
  await screen.findByText("page body");
  const bar = document.querySelector("[data-route-progress]");
  expect(bar).not.toBeNull();
  expect(bar?.getAttribute("aria-hidden")).toBe("true");
  cleanup();
  mountShell("/home", "idle");
  await screen.findByText("page body");
  expect(document.querySelector("[data-route-progress]")).toBeNull();
});

test("cross-section navigation remounts the route content so the entrance transition replays", async () => {
  const view = mountShell("/home");
  await screen.findByText("page body");
  const before = document.querySelector("[data-route-content]");
  expect(before).not.toBeNull();
  calls.pathname = "/chat";
  view.rerender(shell());
  const after = document.querySelector("[data-route-content]");
  expect(after).not.toBeNull();
  expect(after).not.toBe(before);
});

test("navigation within one section keeps the route content mounted", async () => {
  const view = mountShell("/chat");
  await screen.findByText("page body");
  const before = document.querySelector("[data-route-content]");
  calls.pathname = "/chat/c-1";
  view.rerender(shell());
  expect(document.querySelector("[data-route-content]")).toBe(before);
});

test("bare routes render the page without the route content wrapper", () => {
  mountShell("/login");
  expect(document.querySelector("[data-route-content]")).toBeNull();
  expect(screen.getByText("page body")).toBeTruthy();
});
