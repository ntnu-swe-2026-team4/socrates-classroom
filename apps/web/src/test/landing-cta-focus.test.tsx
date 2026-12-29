import { cleanup, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setLocale } from "@/i18n";
import { routeTree } from "@/routeTree.gen";
import { contractFetch, fetchPath, must } from "./helpers";

function mount(path: string) {
  const fetchMock = vi.fn(
    contractFetch(async (input: RequestInfo | URL) => {
      const pathname = fetchPath(input);
      if (pathname === "/api/me") return Response.json(null);
      return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  setLocale("en");
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeEventListener: vi.fn(),
      addEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

test("the trial action stays distinct from the landing end surface", async () => {
  mount("/");
  const input = await screen.findByRole("textbox", { name: "Enter your invite code" });
  const section = must(input.closest("section"), "CTA section");
  const trial = within(section).getByRole("link", { name: /Try now — no sign-up/ });
  expect(section.classList.contains("bg-vermilion")).toBe(false);
  expect(trial.classList.contains("bg-vermilion")).toBe(true);
  expect(trial.classList.contains("text-comic-paper")).toBe(true);
});

test("every control in the landing end section carries a surface-visible focus ring", async () => {
  mount("/");
  const input = await screen.findByRole("textbox", { name: "Enter your invite code" });
  const section = must(input.closest("section"), "CTA section");
  const controls = [...section.querySelectorAll<HTMLElement>("a, button, input")];
  expect(controls.length).toBe(7);
  expect(controls.map((control) => control.textContent || control.tagName)).toEqual([
    "Try now — no sign-up →",
    "Sign in to start →",
    "INPUT",
    "Go",
    "Terms of Service",
    "Privacy Policy",
    "User guide",
  ]);

  for (const control of controls) {
    expect(control.className).toContain("focus-visible:outline-2");
    expect(control.className).toContain("focus-visible:outline-offset-2");
    expect(control.className).not.toContain("outline-none");
  }

  for (const control of controls.slice(0, 4)) {
    expect(control.className).toContain("focus-visible:outline-comic-paper");
  }

  for (const control of controls.slice(4)) {
    expect(control.className).toContain("focus-visible:outline-comic-paper");
    expect(control.className).toContain("focus-visible:ring-2");
    expect(control.className).toContain("focus-visible:ring-comic-ink");
  }
});

test("the join-code input keeps its label and invite-code semantics in the CTA section", async () => {
  mount("/");
  const input = await screen.findByRole("textbox", { name: "Enter your invite code" });
  const section = must(input.closest("section"), "CTA section");
  expect(within(section).getByRole("button", { name: "Go" })).toBeTruthy();
  expect(within(section).getByRole("button", { name: /Sign in to start/ })).toBeTruthy();
});

test("the landing page never suppresses the native focus indicator", async () => {
  mount("/");
  await screen.findByRole("textbox", { name: "Enter your invite code" });
  const suppressed = [...document.body.querySelectorAll<HTMLElement>("*")].filter((element) =>
    (element.getAttribute("class") ?? "").includes("outline-none"),
  );
  expect(suppressed.map((element) => element.getAttribute("class"))).toEqual([]);
});
