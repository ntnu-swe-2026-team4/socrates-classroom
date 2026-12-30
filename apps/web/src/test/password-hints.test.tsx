import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { contractFetch, fetchPath } from "@/test/helpers";
import { LoginMethods } from "@/components/LoginMethods";
import { PasswordCard } from "@/components/PasswordCard";
import { setLocale } from "@/i18n";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: React.ReactNode }) => children }));

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
}

let stubbed: Record<string, () => Response> = {};

function stubRoutes(routes: Record<string, () => Response>): void {
  stubbed = routes;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const route = stubbed[path];
        if (route) return route();
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
}

function stubStoaObservers() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

beforeEach(() => {
  setLocale("en");
  vi.stubGlobal("scrollTo", vi.fn());
  stubStoaObservers();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function mountRoute(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [url] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return client;
}

function renderCard(component: React.ReactElement, routes: Record<string, () => Response>): void {
  stubRoutes(routes);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{component}</QueryClientProvider>);
}

test("the register form explains the 15-128 rule before any input, and sign-in stays hint-free", async () => {
  stubRoutes({ "/api/me": () => json(null), "/api/auth/providers": () => json({ providers: [] }) });
  await mountRoute("/login?mode=register");

  const hint = await screen.findByText("Password must be 15\u2013128 characters");
  expect(hint).toBeTruthy();
  expect(screen.getByLabelText("Password").getAttribute("aria-describedby")).toBe(hint.id);
});

test("switching the login card to sign-in mode removes the length hint", async () => {
  stubRoutes({ "/api/me": () => json(null), "/api/auth/providers": () => json({ providers: [] }) });
  await mountRoute("/login?mode=register");

  expect(await screen.findByText("Password must be 15\u2013128 characters")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "I already have an account" }));

  expect(screen.queryByText("Password must be 15\u2013128 characters")).toBeNull();
  expect(screen.getByLabelText("Password").getAttribute("aria-describedby")).toBeNull();
});

test("reset-password shows the rule before input and links it to the field", async () => {
  await mountRoute("/reset-password#token=abc.def");

  const hint = await screen.findByText("Password must be 15\u2013128 characters");
  expect(hint).toBeTruthy();
  expect(screen.getByLabelText("New password").getAttribute("aria-describedby")).toBe(hint.id);
});

test("the settings password change card shows the rule on the new-password field only", async () => {
  renderCard(<PasswordCard />, {
    "/api/me/identities": () =>
      json({
        email: { email: "teacher@example.com", verified: true },
        pendingEmail: null,
        oauth: {},
        methods: ["email"],
        reauthExpiresAt: null,
      }),
  });

  expect(await screen.findByLabelText("Old password")).toBeTruthy();
  const hint = screen.getByText("Password must be 15\u2013128 characters");
  expect(hint).toBeTruthy();
  expect(screen.getByLabelText("New password").getAttribute("aria-describedby")).toBe(hint.id);
  expect(screen.getByLabelText("Old password").getAttribute("aria-describedby")).toBeNull();
});

test("the bind-email form explains the rule on the password field", async () => {
  renderCard(<LoginMethods />, {
    "/api/me/identities": () =>
      json({
        email: null,
        pendingEmail: null,
        oauth: { google: { email: null, linkedAt: "2026-11-20T00:00:00.000Z" } },
        methods: ["google"],
        reauthExpiresAt: null,
      }),
    "/api/auth/providers": () => json({ providers: [] }),
  });

  expect(await screen.findByLabelText("Email")).toBeTruthy();
  const hint = screen.getByText("Password must be 15\u2013128 characters");
  expect(hint).toBeTruthy();
  expect(screen.getByLabelText("Password").getAttribute("aria-describedby")).toBe(hint.id);
});

test("a pending bind replaces the bind form with a notice that the address is not linked yet (#942)", async () => {
  renderCard(<LoginMethods />, {
    "/api/me/identities": () =>
      json({
        email: null,
        pendingEmail: "wang@school.tw",
        oauth: { google: { email: "holder@example.com", linkedAt: "2026-12-01T00:00:00.000Z" } },
        methods: ["google"],
        reauthExpiresAt: null,
      }),
    "/api/auth/providers": () => json({ providers: ["google"] }),
  });

  expect(await screen.findByText("Email awaiting verification")).toBeTruthy();
  expect(
    screen.getByText(
      "We sent a verification link to wang@school.tw. Open it within 30 minutes to finish linking; until then the address does not belong to your account.",
    ),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Cancel linking" })).toBeTruthy();
  expect(screen.queryByText("Add email and password")).toBeNull();
  expect(screen.queryByText("Email change pending")).toBeNull();
});

test("admin account creation shows the rule on the initial-password field", async () => {
  stubRoutes({
    "/api/me": () => json({ id: "admin-1", name: "Admin", isAdmin: true, emailVerified: true, isAnonymous: false }),
    "/api/admin/users": () => json([]),
  });
  await mountRoute("/admin?tab=users");

  expect(await screen.findByLabelText("Name")).toBeTruthy();
  const hint = screen.getByText("Password must be 15\u2013128 characters");
  expect(hint).toBeTruthy();
  expect(screen.getByLabelText("Initial password").getAttribute("aria-describedby")).toBe(hint.id);
});

test("the rule copy is localized with the real bounds", async () => {
  setLocale("zh-TW");
  stubRoutes({ "/api/me": () => json(null), "/api/auth/providers": () => json({ providers: [] }) });
  await mountRoute("/login?mode=register");

  expect(await screen.findByText("\u5bc6\u78bc\u9577\u5ea6\u9700 15\u2013128 \u5b57\u5143")).toBeTruthy();

  cleanup();
  setLocale("es");
  await mountRoute("/login?mode=register");

  expect(await screen.findByText("La contrase\u00f1a debe tener entre 15 y 128 caracteres")).toBeTruthy();
});
