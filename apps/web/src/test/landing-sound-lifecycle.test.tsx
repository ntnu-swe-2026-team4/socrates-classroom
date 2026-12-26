import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setLocale } from "@/i18n";
import { PREFERENCE_FLAG_KEYS } from "@/lib/preferences";
import { routeTree } from "@/routeTree.gen";
import { contractFetch, fetchPath, must } from "./helpers";

class StubAudio {
  play = vi.fn().mockResolvedValue(undefined);
  pause = vi.fn();
  loop = false;
  volume = 1;
  currentTime = 0;
  paused = true;
  preload = "auto";

  constructor(public src: string) {
    audioInstances.push(this);
  }

  cloneNode(): StubAudio {
    return new StubAudio(this.src);
  }

  addEventListener(): void {}
  removeEventListener(): void {}
}

const audioInstances: StubAudio[] = [];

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

function setVisibility(state: string): void {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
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

const bgmPlays = (): number =>
  audioInstances
    .filter((audio) => audio.src.endsWith("bgm_story_loop.mp3"))
    .reduce((total, audio) => total + audio.play.mock.calls.length, 0);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(PREFERENCE_FLAG_KEYS.uxSound, "1");
  setLocale("en");
  stubBrowserApis();
  vi.stubGlobal("Audio", StubAudio);
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  cleanup();
  audioInstances.length = 0;
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, "visibilityState");
  localStorage.clear();
});

test("navigating off the landing clears the BGM desire so tab switches do not replay it", async () => {
  const { router } = mount("/");

  const input = await screen.findByRole("textbox", { name: "Enter an invite code to join a classroom" });
  await waitFor(() => expect(bgmPlays()).toBeGreaterThan(0));
  fireEvent.change(input, { target: { value: "abc234" } });
  const go = within(joinCell()).getByRole("button", { name: "Go" });
  fireEvent.click(go);
  await waitFor(() => expect(router.state.location.pathname).toBe("/join/abc234"));
  await waitFor(() =>
    expect(screen.queryByRole("textbox", { name: "Enter an invite code to join a classroom" })).toBeNull(),
  );

  const playsAtUnmount = bgmPlays();

  setVisibility("hidden");
  document.dispatchEvent(new Event("visibilitychange"));
  expect(bgmPlays()).toBe(playsAtUnmount);
  setVisibility("visible");
  document.dispatchEvent(new Event("visibilitychange"));
  await act(async () => {});

  expect(bgmPlays()).toBe(playsAtUnmount);
});
