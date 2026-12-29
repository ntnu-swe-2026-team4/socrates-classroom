import { contractFetch, fetchInit, fetchPath } from "./helpers";
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { setLocale } from "@/i18n";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

interface Sent {
  path: string;
  body: unknown;
}

let sent: Sent[] = [];
let answer: (path: string) => Response = () => new Response(null, { status: 204 });

beforeEach(() => {
  sent = [];
  answer = (path) =>
    path === "/api/auth/email/verify/info"
      ? Response.json({ name: "Newbie", email: "newbie@example.com" })
      : new Response(null, { status: 204 });
  setLocale("en");
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        if (path === "/api/me") return Response.json(null);
        const resolved = await fetchInit(input, init);
        sent.push({ path, body: resolved.json ?? null });
        return answer(path);
      }),
    ),
  );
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
  return router;
}

test("verify-email posts the fragment token once, confirms, and drops the token from the URL", async () => {
  const router = await mountRoute("/verify-email#token=abc.def");

  expect(await screen.findByText("This link belongs to the account:")).toBeTruthy();
  expect(screen.getByText("Newbie")).toBeTruthy();
  expect(screen.getByText("newbie@example.com")).toBeTruthy();
  expect(screen.getByText("If you did not register this account, do not verify it.")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Verify this address" }));

  expect(await screen.findByRole("status")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toContain("verified");
  expect(sent.filter(({ path }) => path === "/api/auth/email/verify")).toEqual([
    { path: "/api/auth/email/verify", body: { token: "abc.def" } },
  ]);
  expect(sent).toContainEqual({ path: "/api/auth/email/verify/info", body: { token: "abc.def" } });
  expect(router.state.location.hash).toBe("");
});

test("verify-email still verifies when the account lookup fails", async () => {
  answer = (path) =>
    path === "/api/auth/email/verify/info"
      ? Response.json({ code: "verify_token_invalid", message: "invalid" }, { status: 400 })
      : new Response(null, { status: 204 });
  await mountRoute("/verify-email#token=abc.def");

  expect(screen.queryByText("This link belongs to the account:")).toBeNull();
  fireEvent.click(await screen.findByRole("button", { name: "Verify this address" }));

  expect(await screen.findByRole("status")).toBeTruthy();
});

test("verify-email with a rejected token offers a way back", async () => {
  answer = () => Response.json({ code: "verify_token_invalid", message: "invalid" }, { status: 400 });
  await mountRoute("/verify-email#token=stale.token");

  fireEvent.click(await screen.findByRole("button", { name: "Verify this address" }));

  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("invalid or has expired");
  expect(screen.getByRole("link", { name: "Go to the classroom" }).getAttribute("href")).toBe("/classrooms");
});

test("verify-email with an email_taken conflict shows the dedicated message", async () => {
  answer = () => Response.json({ code: "email_taken", message: "taken" }, { status: 409 });
  await mountRoute("/verify-email#change=taken.token");

  fireEvent.click(await screen.findByRole("button", { name: "Complete the change" }));

  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("already used by another account");
  expect(screen.getByRole("alert").textContent).not.toContain("invalid or has expired");
  expect(sent.filter(({ path }) => path === "/api/auth/email/verify/info")).toEqual([]);
});

test("verify-email with a bind link warns the reader, promotes through the change endpoint, and confirms (#942)", async () => {
  await mountRoute("/verify-email#bind=bind.token");

  expect(await screen.findByRole("heading", { name: "Confirm linking this email" })).toBeTruthy();
  expect(screen.getByText(/If you did not request it, just close this page/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Finish linking" }));

  expect(await screen.findByRole("status")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toContain("This email is linked");
  expect(sent).toEqual([{ path: "/api/auth/email/change/verify", body: { token: "bind.token" } }]);
});

test("verify-email without a token shows the invalid state and sends nothing", async () => {
  await mountRoute("/verify-email");

  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.queryByRole("status")).toBeNull();
  expect(sent).toEqual([]);
});
