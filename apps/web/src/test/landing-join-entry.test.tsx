import { cleanup, fireEvent, render, screen, waitFor, within, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setLocale } from "@/i18n";
import { routeTree } from "@/routeTree.gen";
import { contractFetch, fetchPath, must } from "./helpers";

type VisibilityTrigger = (entries: Array<{ isIntersecting: boolean }>) => void;

const observers: Array<{ callback: VisibilityTrigger; elements: Element[] }> = [];

class FakeIntersectionObserver {
  private readonly callback: VisibilityTrigger;
  readonly elements: Element[] = [];

  constructor(callback: VisibilityTrigger) {
    this.callback = callback;
    observers.push({ callback, elements: this.elements });
  }

  observe(element: Element) {
    this.elements.push(element);
    this.callback([{ isIntersecting: true }]);
  }

  unobserve(element: Element) {
    const index = this.elements.indexOf(element);
    if (index >= 0) this.elements.splice(index, 1);
  }

  disconnect() {
    this.elements.length = 0;
  }
}

function emit(element: Element, isIntersecting: boolean) {
  const observer = observers.find((entry) => entry.elements.includes(element));
  act(() => must(observer, "observer").callback([{ isIntersecting }]));
}

function stubBrowserApis() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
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
}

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
  return { router };
}

const joinCell = () => must(document.querySelector<HTMLElement>("[data-header-join]"), "header join cell");

beforeEach(() => {
  localStorage.clear();
  setLocale("en");
  stubBrowserApis();
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  cleanup();
  observers.length = 0;
  vi.unstubAllGlobals();
  localStorage.clear();
});

test("the landing header exposes a join-code entry inside the first screen", async () => {
  mount("/");

  const input = await screen.findByRole("textbox", { name: "Enter an invite code to join a classroom" });
  const cell = joinCell();
  expect(cell.getAttribute("data-header-join")).toBe("shown");
  expect(cell.getAttribute("aria-hidden")).toBe("false");
  expect(input.closest("header")).toBeTruthy();
  expect(input.getAttribute("placeholder")).toBe("Invite code");
  expect(input.getAttribute("tabindex")).toBeNull();

  const go = within(cell).getByRole("button", { name: "Go" });
  expect(go.hasAttribute("disabled")).toBe(true);

  fireEvent.change(input, { target: { value: " " } });
  expect(within(joinCell()).getByRole("button", { name: "Go" }).hasAttribute("disabled")).toBe(true);
});

test("typing an invite code in the header navigates straight to the join page", async () => {
  const { router } = mount("/");

  const input = await screen.findByRole("textbox", { name: "Enter an invite code to join a classroom" });
  fireEvent.change(input, { target: { value: "  AB C 234 " } });
  const go = within(joinCell()).getByRole("button", { name: "Go" });
  expect(go.hasAttribute("disabled")).toBe(false);

  fireEvent.click(go);
  await waitFor(() => expect(router.state.location.pathname).toBe("/join/abc234"));
});

test("pasting a full invite link into the header resolves the join target", async () => {
  const token = "1234567890abcdef1234567890abcdef";
  const { router } = mount("/");

  const input = await screen.findByRole("textbox", { name: "Enter an invite code to join a classroom" });
  fireEvent.change(input, { target: { value: `https://example.com/join/i/${token}` } });
  fireEvent.click(within(joinCell()).getByRole("button", { name: "Go" }));

  await waitFor(() => expect(router.state.location.pathname).toBe(`/join/i/${token}`));
});

test("text that is not a join target leaves the landing in place", async () => {
  const { router } = mount("/");

  const input = await screen.findByRole("textbox", { name: "Enter an invite code to join a classroom" });
  fireEvent.change(input, { target: { value: "join/x/abc" } });
  fireEvent.click(within(joinCell()).getByRole("button", { name: "Go" }));
  await act(async () => {});

  expect(router.state.location.pathname).toBe("/");
  expect(joinCell()).toBeTruthy();
  expect(screen.getByRole("textbox", { name: "Enter an invite code to join a classroom" })).toBeTruthy();
});

test("the header entry hands over to the login and trial links once the hero scrolls away", async () => {
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  mount("/");

  await screen.findByRole("textbox", { name: "Enter an invite code to join a classroom" });
  const heroCta = must(document.querySelector("[data-hero-cta]"), "hero CTA");
  fireEvent.change(within(joinCell()).getByRole("textbox"), { target: { value: "demo-phil" } });
  emit(heroCta, false);

  const cell = joinCell();
  expect(cell.getAttribute("data-header-join")).toBe("hidden");
  expect(cell.getAttribute("aria-hidden")).toBe("true");
  expect(cell.hasAttribute("inert")).toBe(true);
  expect(within(cell).getByRole("textbox", { hidden: true }).getAttribute("tabindex")).toBe("-1");

  const tryLink = screen.getByRole("link", { name: "Try" });
  expect(tryLink.closest("[data-header-cta]")?.getAttribute("data-header-cta")).toBe("shown");
  expect(tryLink.closest("[data-header-cta]")?.getAttribute("aria-hidden")).toBe("false");
  expect(tryLink.getAttribute("tabindex")).toBeNull();
  expect(tryLink.getAttribute("href")).toBe("/try");

  emit(heroCta, true);
  expect(tryLink.closest("[data-header-cta]")?.hasAttribute("inert")).toBe(true);
  expect(joinCell().hasAttribute("inert")).toBe(false);
  expect(within(joinCell()).getByRole("textbox")).toHaveProperty("value", "demo-phil");
  expect(joinCell().getAttribute("data-header-join")).toBe("shown");
  expect(within(joinCell()).getByRole("textbox").getAttribute("tabindex")).toBeNull();
});
