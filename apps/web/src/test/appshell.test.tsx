import type { ReactNode } from "react";
import { contractFetch, fetchInit, fetchPath, fetchUrl, must } from "./helpers";
import { ME_VERIFY_POLL_MS, mePollInterval, meQueryOptions, preferencesQueryOptions } from "@/api/me";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AppShell } from "@/components/AppShell";
import { HoldToTalkButton } from "@/components/DialogueView";
import type { VoiceInput } from "@/hooks/useVoiceInput";
import { SESSION_SIGNAL_KEY } from "@/api/session";
import { COMPANION_DOCK_ATTR } from "@/components/SocratesCompanion";
import { openAccountSheet, useAccountSheetRequest } from "@/lib/accountSheet";
import { startTour } from "@/lib/tour";
import { viewpointKey } from "@/lib/viewpoint";
import { resetAccountLocaleAdoption } from "@/lib/profile";
import { UX_SOUND_STORAGE_KEY } from "@/lib/sound";
import { setLocale } from "@/i18n";
import type { User } from "@socrates/contract";

const soundCalls = vi.hoisted(() => ({
  playSound: vi.fn(),
  resumeDesiredBgm: vi.fn(),
  stopAllSounds: vi.fn(),
}));

vi.mock("@/lib/sound", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/sound")>()),
  playSound: soundCalls.playSound,
  resumeDesiredBgm: soundCalls.resumeDesiredBgm,
  stopAllSounds: soundCalls.stopAllSounds,
}));

const calls = vi.hoisted(() => {
  const search: { view: string | undefined } = { view: undefined };
  return {
    me: vi.fn(),
    resend: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    navigate: vi.fn().mockResolvedValue(undefined),
    search,
    pathname: "/report/activity-1",
  };
});
vi.mock("@/api/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/api/client")>();
  const overrides: Record<string, Record<string | symbol, unknown>> = {
    me: { get: calls.me },
    auth: { emailVerifyResend: calls.resend },
  };
  const clientProxy = new Proxy(real.client, {
    get(target, prop) {
      const override = typeof prop === "string" ? overrides[prop] : undefined;
      if (override === undefined) return Reflect.get(target, prop);
      return new Proxy(Reflect.get(target, prop), {
        get(sub, subProp) {
          if (subProp in override) return override[subProp];
          return Reflect.get(sub, subProp);
        },
      });
    },
  });
  return { ...real, client: clientProxy };
});
vi.mock("@/api/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/session")>()),
  logout: calls.logout,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, onClick }: { children: ReactNode; to?: string; onClick?: () => void }) => (
    <a href={to ?? "#"} onClick={onClick}>
      {children}
    </a>
  ),
  useNavigate: () => calls.navigate,
  useRouterState: ({ select }: { select: (state: unknown) => unknown }) =>
    select({ location: { pathname: calls.pathname, search: calls.search } }),
}));

vi.mock("@/lib/socrates/scene", () => ({
  createSocratesScene: () => ({
    setSpeaking: vi.fn(),
    setAmplitude: vi.fn(),
    setExpression: vi.fn(),
    dispose: vi.fn(),
  }),
}));

const profileIn = (lang: string) => ({ name: "Teacher", email: "t@example.com", lang, avatar: null });

const teacher: User = { id: "u1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false };

function mountShell(
  user: User | null = teacher,
  pathname = calls.pathname,
  page: ReactNode = <p>page</p>,
  fetchPreferences = false,
) {
  calls.pathname = pathname;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(meQueryOptions.queryKey, user);
  if (user && !fetchPreferences)
    client.setQueryData(preferencesQueryOptions(user.id).queryKey, { dialogueGuidance: "multiplist" });
  render(
    <QueryClientProvider client={client}>
      <AppShell>{page}</AppShell>
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  resetAccountLocaleAdoption();
  setLocale("en");
  localStorage.clear();
  soundCalls.playSound.mockClear();
  soundCalls.resumeDesiredBgm.mockClear();
  soundCalls.stopAllSounds.mockClear();
  for (const id of ["u1", "u2", "u9"]) localStorage.setItem(`tour-seen:${id}`, "1");
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL) => {
      const path = fetchPath(input);
      if (path === "/api/background-tasks") return Response.json([]);
      if (path.endsWith("/api/me/profile")) return Response.json(profileIn("en"));
      if (path.endsWith("/api/auth/email/verify/target")) return Response.json({ email: "teacher@example.com" });
      return Response.json({ items: [], unread: 0 });
    }),
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("opening notifications from the popup shows notices and clears the unread count through the server", async () => {
  const user = userEvent.setup();
  const notice = { id: "n1", title: "Maintenance", body: "On Friday", createdAt: "2026-11-20T00:00:00Z" };
  let unread = 1;
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = fetchUrl(input);
      const resolved = await fetchInit(input, init);
      if (path === "/api/background-tasks") return Response.json([]);
      if (path === "/api/me/profile") return Response.json(profileIn("en"));
      if (path === "/api/notifications") return Response.json({ items: [notice], unread });
      if (path === "/api/notifications/seen" && resolved.method === "POST") {
        unread = 0;
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected request: ${path}`);
    }),
  );
  const client = mountShell(teacher, "/classrooms");
  try {
    await waitFor(() => expect(document.querySelector("[data-notice-dot]")).not.toBeNull());
    await user.click(screen.getByRole("button", { name: /Teacher/, expanded: false }));
    await user.click(await screen.findByRole("button", { name: "Notifications, 1 unread" }));
    const panel = await screen.findByRole("dialog", { name: "System notices" });
    expect(within(panel).getByText("Maintenance")).toBeTruthy();
    expect(within(panel).getByText("On Friday")).toBeTruthy();
    await waitFor(() => expect(unread).toBe(0));
    fireEvent.keyDown(panel, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "System notices" })).toBeNull();
    await waitFor(() => expect(document.querySelector("[data-notice-dot]")).toBeNull());
  } finally {
    client.clear();
  }
});

test("switching role in the rail persists the classrooms viewpoint and navigates to that role's default page", async () => {
  const user = userEvent.setup();
  const client = mountShell(teacher, "/classrooms");
  try {
    const roleGroup = screen.getByRole("group", { name: "Switch navigation role" });
    await user.click(within(roleGroup).getByRole("button", { name: "Manage" }));
    expect(localStorage.getItem(viewpointKey("u1"))).toBe("teaching");
    expect(calls.navigate).toHaveBeenLastCalledWith({ to: "/classrooms", search: { view: "teaching" } });
    await user.click(within(roleGroup).getByRole("button", { name: "Learn" }));
    expect(localStorage.getItem(viewpointKey("u1"))).toBe("enrolled");
    expect(calls.navigate).toHaveBeenLastCalledWith({ to: "/classrooms", search: { view: "enrolled" } });
  } finally {
    client.clear();
  }
});

test("a public feed with a null unread count opens without sending a read request", async () => {
  const user = userEvent.setup();
  const fetch = vi.fn(
    contractFetch(async (input: RequestInfo | URL) => {
      const path = fetchPath(input);
      if (path === "/api/background-tasks") return Response.json([]);
      return path.endsWith("/api/me/profile")
        ? Response.json(profileIn("en"))
        : Response.json({ items: [], unread: null });
    }),
  );
  vi.stubGlobal("fetch", fetch);
  const client = mountShell(teacher, "/classrooms");
  try {
    await user.click(screen.getByRole("button", { name: "Teacher", expanded: false }));
    await user.click(await screen.findByRole("button", { name: "Notifications" }));
    const panel = await screen.findByRole("dialog", { name: "System notices" });
    expect(await within(panel).findByText("No notices yet.")).toBeTruthy();
    const noticeCalls = fetch.mock.calls.filter((args) => fetchUrl(args[0]) === "/api/notifications");
    expect(noticeCalls.length).toBe(1);
    expect((await fetchInit(must(noticeCalls[0], "notice call")[0], noticeCalls[0]?.[1])).method).toBe("GET");
  } finally {
    client.clear();
  }
});

test("openAccountSheet bumps the external store request", () => {
  const { result } = renderHook(() => useAccountSheetRequest());
  const before = result.current;
  act(() => {
    openAccountSheet();
  });
  expect(result.current).toBe(before + 1);
});

test("a session signal from another tab re-queries me", async () => {
  calls.me.mockResolvedValue({ ...teacher });
  const client = mountShell();
  try {
    window.dispatchEvent(new StorageEvent("storage", { key: SESSION_SIGNAL_KEY }));
    await waitFor(() => expect(calls.me).toHaveBeenCalledTimes(1));
  } finally {
    client.clear();
  }
});

function stubWindowLocation(location: unknown): void {
  Object.defineProperty(window, "location", {
    value: location,
    writable: true,
    configurable: true,
  });
}

test("a re-check that changes identity reloads the page", async () => {
  const original = window.location;
  const reload = vi.fn();
  Reflect.deleteProperty(window, "location");
  stubWindowLocation({ ...original, reload });
  try {
    calls.me.mockResolvedValue({
      id: "u2",
      name: "Someone Else",
      isAdmin: false,
      emailVerified: true,
      isAnonymous: false,
    });
    const client = mountShell();
    window.dispatchEvent(new StorageEvent("storage", { key: SESSION_SIGNAL_KEY }));
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    client.clear();
  } finally {
    Reflect.deleteProperty(window, "location");
    stubWindowLocation(original);
  }
});

test("a re-check that only changes admin rights updates the cache without reloading", async () => {
  calls.me.mockResolvedValue({ id: "u1", name: "Teacher", isAdmin: true, emailVerified: true, isAnonymous: false });
  const client = mountShell();
  try {
    window.dispatchEvent(new StorageEvent("storage", { key: SESSION_SIGNAL_KEY }));
    await waitFor(() => expect(client.getQueryData<User>(["me"])?.isAdmin).toBe(true));
  } finally {
    client.clear();
  }
});

test("the rail derives the role from the route, lists section links, and keeps topics with the teacher menu", () => {
  calls.pathname = "/classrooms";
  const admin: User = { id: "u1", name: "Admin", isAdmin: true, emailVerified: true, isAnonymous: false };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(meQueryOptions.queryKey, admin);
  client.setQueryData(preferencesQueryOptions(admin.id).queryKey, { dialogueGuidance: "multiplist" });
  const shell = (page: string) => (
    <QueryClientProvider client={client}>
      <AppShell>
        <p>{page}</p>
      </AppShell>
    </QueryClientProvider>
  );
  const view = render(shell("classrooms"));
  try {
    const roleGroup = screen.getByRole("group", { name: "Switch navigation role" });
    expect(within(roleGroup).getByRole("button", { name: "Learn" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("link", { name: "My courses" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "My reports" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ask" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Manage" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Overview" })).toBeNull();

    calls.pathname = "/t/live/activity-1";
    view.rerender(shell("live"));
    expect(within(roleGroup).getByRole("button", { name: "Manage" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("link", { name: "Manage" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Topic library" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "My reports" })).toBeNull();

    calls.pathname = "/topics";
    view.rerender(shell("topics"));
    expect(within(roleGroup).getByRole("button", { name: "Manage" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("link", { name: "Topic library" })).toBeTruthy();

    calls.pathname = "/admin";
    view.rerender(shell("admin"));
    expect(within(roleGroup).getByRole("button", { name: "System" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("link", { name: "Overview" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Users" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "System topics" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "My courses" })).toBeNull();
  } finally {
    client.clear();
  }
});

test("directly opening /admin as an admin selects the System role without a prior route change", () => {
  const client = mountShell(
    { id: "u1", name: "Admin", isAdmin: true, emailVerified: true, isAnonymous: false },
    "/admin",
  );
  try {
    const roleGroup = screen.getByRole("group", { name: "Switch navigation role" });
    expect(within(roleGroup).getByRole("button", { name: "System" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("link", { name: "Overview" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "My courses" })).toBeNull();
  } finally {
    client.clear();
  }
});

test("the rail role toggle navigates to each role's default panel", () => {
  calls.navigate.mockClear();
  const client = mountShell(
    { id: "u1", name: "Admin", isAdmin: true, emailVerified: true, isAnonymous: false },
    "/classrooms",
  );
  try {
    const roleGroup = screen.getByRole("group", { name: "Switch navigation role" });
    expect(within(roleGroup).getByRole("button", { name: "Learn" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(within(roleGroup).getByRole("button", { name: "Manage" }));
    expect(calls.navigate).toHaveBeenLastCalledWith({ to: "/classrooms", search: { view: "teaching" } });

    fireEvent.click(within(roleGroup).getByRole("button", { name: "System" }));
    expect(calls.navigate).toHaveBeenLastCalledWith({ to: "/admin", search: {} });

    fireEvent.click(within(roleGroup).getByRole("button", { name: "Learn" }));
    expect(calls.navigate).toHaveBeenLastCalledWith({ to: "/classrooms", search: { view: "enrolled" } });
  } finally {
    client.clear();
  }
});

test("non-admins do not see the system role option", () => {
  const client = mountShell(teacher, "/classrooms");
  try {
    const roleGroup = screen.getByRole("group", { name: "Switch navigation role" });
    expect(within(roleGroup).queryByRole("button", { name: "System" })).toBeNull();
    expect(within(roleGroup).getByRole("button", { name: "Learn" })).toBeTruthy();
    expect(within(roleGroup).getByRole("button", { name: "Manage" })).toBeTruthy();
  } finally {
    client.clear();
  }
});

test("the rail links to the external user guide in a new tab", () => {
  const client = mountShell(teacher, "/classrooms");
  try {
    const guide = screen.getByRole("link", { name: "User guide" });
    expect(guide.getAttribute("href")).toBe("https://ntnu-swe-2026-team4.github.io/enji-info-site/");
    expect(guide.getAttribute("target")).toBe("_blank");
    expect(guide.getAttribute("rel")).toBe("noopener noreferrer");
    expect(guide.className).toContain("touch-target");
  } finally {
    client.clear();
  }
});

test("rail clicks play the shared click sound", () => {
  const client = mountShell(teacher, "/classrooms");
  try {
    fireEvent.click(screen.getByRole("link", { name: "My courses" }));
    expect(soundCalls.playSound).toHaveBeenCalledWith("click");

    soundCalls.playSound.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Manage" }));
    expect(soundCalls.playSound).toHaveBeenCalledWith("click");
  } finally {
    client.clear();
  }
});

test("click sounds survive stopPropagation and respect data-no-click-sound", () => {
  const client = mountShell(
    teacher,
    "/home",
    <>
      <button type="button" onClick={(event) => event.stopPropagation()}>
        blocked
      </button>
      <button type="button" data-no-click-sound="true">
        quiet
      </button>
    </>,
  );
  try {
    fireEvent.click(screen.getByRole("button", { name: "blocked" }));
    expect(soundCalls.playSound).toHaveBeenCalledWith("click");

    soundCalls.playSound.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "quiet" }));
    expect(soundCalls.playSound).not.toHaveBeenCalled();
  } finally {
    client.clear();
  }
});

test("clicks on SVG icons inside buttons still play the click sound", () => {
  const client = mountShell(
    teacher,
    "/home",
    <button type="button" aria-label="icon">
      <svg aria-hidden="true">
        <path />
      </svg>
    </button>,
  );
  try {
    const button = screen.getByRole("button", { name: "icon" });
    const svg = button.querySelector("svg");
    const path = button.querySelector("path");
    if (!svg || !path) throw new Error("missing svg");
    fireEvent.click(svg);
    expect(soundCalls.playSound).toHaveBeenCalledWith("click");
    soundCalls.playSound.mockClear();
    fireEvent.click(path);
    expect(soundCalls.playSound).toHaveBeenCalledWith("click");
  } finally {
    client.clear();
  }
});

test("data-click-sound selects a named sound and unknown names fall back to click", () => {
  const client = mountShell(
    teacher,
    "/home",
    <>
      <button type="button" data-click-sound="select">
        named
      </button>
      <button type="button" data-click-sound="bogus">
        bogus
      </button>
    </>,
  );
  try {
    fireEvent.click(screen.getByRole("button", { name: "named" }));
    expect(soundCalls.playSound).toHaveBeenCalledWith("select");
    soundCalls.playSound.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "bogus" }));
    expect(soundCalls.playSound).toHaveBeenCalledWith("click");
  } finally {
    client.clear();
  }
});

test("an ancestor data-no-click-sound suppresses the click sound for inner buttons", () => {
  const client = mountShell(
    teacher,
    "/home",
    <div data-no-click-sound>
      <button type="button">nested</button>
    </div>,
  );
  try {
    fireEvent.click(screen.getByRole("button", { name: "nested" }));
    expect(soundCalls.playSound).not.toHaveBeenCalled();
  } finally {
    client.clear();
  }
});

test("hold-to-talk clicks inside AppShell do not play the global click sound", () => {
  const voice: VoiceInput = {
    state: "idle",
    error: null,
    preview: "",
    prepare: vi.fn(),
    start: vi.fn(async () => {}),
    stop: vi.fn(),
  };
  const client = mountShell(teacher, "/home", <HoldToTalkButton voice={voice} />);
  try {
    const button = screen.getByRole("button", { name: "Hold to talk" });
    expect(button.hasAttribute("data-no-click-sound")).toBe(true);
    fireEvent.click(button);
    expect(soundCalls.playSound).not.toHaveBeenCalledWith("click");
  } finally {
    client.clear();
  }
});

test("the account button opens the popup with full-row settings link, notifications, release notes, sound, theme, and sign out", async () => {
  const client = mountShell(teacher, "/classrooms");
  try {
    fireEvent.click(screen.getByRole("button", { name: "Teacher", expanded: false }));
    const dialog = await screen.findByRole("dialog");
    const settingsLink = within(dialog).getByRole("link", { name: /Teacher.*Settings/ });
    expect(settingsLink.getAttribute("href")).toBe("/settings");
    expect(within(dialog).getByRole("button", { name: "Notifications" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: /Release notes/ })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Unmute interface sounds" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Toggle dark / light" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Sign out" })).toBeTruthy();
    expect(screen.queryByRole("radiogroup")).toBeNull();
  } finally {
    client.clear();
  }
});

test("a guest opens the more options popup for sound and theme only", async () => {
  calls.me.mockResolvedValue(null);
  const client = mountShell(null, "/report/activity-1");
  try {
    fireEvent.click(await screen.findByRole("button", { name: "More options" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Unmute interface sounds" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Toggle dark / light" })).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: "Notifications" })).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Sign out" })).toBeNull();
  } finally {
    client.clear();
  }
});

test("inner routes render inside the halftone theme wrapper", () => {
  const client = mountShell(teacher, "/settings");
  try {
    expect(document.querySelector("main")?.className).toContain("ht-theme");
  } finally {
    client.clear();
  }
});

test("the dev accounts page renders inside the halftone theme wrapper", () => {
  const client = mountShell(teacher, "/dev/accounts");
  try {
    expect(document.querySelector("main")?.className).toContain("ht-theme");
  } finally {
    client.clear();
  }
});

test("the background tasks page renders inside the halftone theme wrapper", () => {
  const client = mountShell(teacher, "/background-tasks");
  try {
    expect(document.querySelector("main")?.className).toContain("ht-theme");
  } finally {
    client.clear();
  }
});

test("a route nobody registered still renders inside the halftone theme wrapper", () => {
  const client = mountShell(teacher, "/a-page-added-later");
  try {
    expect(document.querySelector("main")?.className).toContain("ht-theme");
  } finally {
    client.clear();
  }
});

test("#941: the public data deletion page renders while the session is loading", () => {
  calls.pathname = "/data-deletion";
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <AppShell>
        <p>Deletion instructions</p>
      </AppShell>
    </QueryClientProvider>,
  );
  expect(client.getQueryState(meQueryOptions.queryKey)?.status).toBe("pending");
  expect(screen.getByText("Deletion instructions")).toBeTruthy();
  client.clear();
});

test.each([
  ["/classrooms", "returning", { tourSeen: true }],
  ["/settings", "u1", {}],
  ["/data-deletion", "new", {}],
] as const)("#941: %s remains available before and after preferences load for %s", async (path, id, prefs) => {
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL) => {
      const url = fetchPath(input);
      if (url === "/api/me/preferences") return Response.json(prefs);
      if (url === "/api/background-tasks") return Response.json([]);
      if (url === "/api/me/profile") return Response.json(profileIn("en"));
      return Response.json({ items: [], unread: 0 });
    }),
  );
  const client = mountShell({ ...teacher, id }, path, undefined, true);
  const key = preferencesQueryOptions(id).queryKey;
  expect(client.getQueryState(key)?.status).toBe("pending");
  const page = screen.getByText("page");
  await waitFor(() => expect(client.getQueryState(key)?.status).toBe("success"));
  expect(screen.getByText("page")).toBe(page);
  expect(screen.queryByRole("group", { name: "Dialogue guidance" })).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  client.clear();
});

test("the data deletion page stays on the base theme", () => {
  const client = mountShell(teacher, "/data-deletion");
  try {
    expect(document.querySelector("main")?.className).not.toContain("ht-theme");
  } finally {
    client.clear();
  }
});

function stubCompactViewport({ phone = false } = {}) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(max-width: 1023px)" || (phone && query === "(max-width: 767px)"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

test("#1052: below 1024px one main menu replaces the rail and shows the pages of the current role", () => {
  stubCompactViewport();
  const client = mountShell(teacher, "/reports");
  try {
    const bar = screen.getByRole("navigation", { name: "Main menu" });
    for (const [name, href] of [
      ["My courses", "/classrooms"],
      ["My reports", "/reports"],
      ["Ask", "/chat"],
    ] as const) {
      expect(within(bar).getByRole("link", { name }).getAttribute("href")).toBe(href);
    }
    expect(document.querySelectorAll("[data-tour-rail]")).toHaveLength(1);
    expect(within(bar).getAllByRole("button", { pressed: true })).toHaveLength(1);
    expect(within(bar).queryByRole("button", { name: "System" })).toBeNull();
  } finally {
    client.clear();
  }
});

test("#1052: on a phone the role switch sits above top-level pages only and changes the role", () => {
  stubCompactViewport({ phone: true });
  const client = mountShell(teacher, "/reports");
  try {
    const bar = screen.getByRole("navigation", { name: "Main menu" });
    const roles = screen.getByRole("group", { name: /./ });
    expect(bar.contains(roles)).toBe(false);
    fireEvent.click(must(within(roles).getAllByRole("button")[1], "teacher role"));
    expect(calls.navigate).toHaveBeenCalledWith(
      expect.objectContaining({ to: "/classrooms", search: { view: "teaching" } }),
    );
    expect(localStorage.getItem(viewpointKey("u1"))).toBe("teaching");
    cleanup();
    mountShell(teacher, "/settings").clear();
    expect(document.querySelector("[data-rail-role]")).toBeNull();
  } finally {
    client.clear();
  }
});

test("#1052: admin sections that do not fit the bar move into More", async () => {
  stubCompactViewport({ phone: true });
  const client = mountShell({ ...teacher, isAdmin: true }, "/admin");
  try {
    const bar = screen.getByRole("navigation", { name: "Main menu" });
    const sections = (root: HTMLElement) =>
      within(root)
        .getAllByRole("link")
        .filter((link) => link.getAttribute("href") === "/admin");
    expect(sections(bar)).toHaveLength(3);
    fireEvent.click(within(bar).getByRole("button", { name: /^More/ }));
    const menu = await screen.findByRole("dialog", { name: "More" });
    expect(sections(menu)).toHaveLength(4);
  } finally {
    client.clear();
  }
});

test("#1052: More opens a dialog with the remaining tools and account actions, and closes three ways", async () => {
  stubCompactViewport();
  const user = userEvent.setup();
  const client = mountShell(teacher, "/classrooms");
  try {
    const more = screen.getByRole("button", { name: /^More/ });
    await user.click(more);
    const menu = await screen.findByRole("dialog", { name: "More" });
    expect(within(menu).getByRole("link", { name: /background/i })).toBeTruthy();
    expect(within(menu).getByRole("link", { name: /Settings/ })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: "Notifications" })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: "Sign out" })).toBeTruthy();
    await user.click(within(menu).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(more);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(more);
    await user.click(within(screen.getByRole("dialog")).getByRole("link", { name: /Settings/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
  } finally {
    client.clear();
  }
});

test("#1052: swiping sideways switches the classroom viewpoint, and vertical, edge or mouse drags do not", async () => {
  stubCompactViewport();
  Element.prototype.animate = vi.fn().mockReturnValue({ finished: Promise.resolve() });
  Element.prototype.getAnimations = () => [];
  calls.search.view = "enrolled";
  const client = mountShell(teacher, "/classrooms");
  const drag = (from: [number, number], to: [number, number], pointerType = "touch") => {
    const main = must(document.querySelector("main"), "main");
    const at = ([clientX, clientY]: [number, number]) => ({
      pointerId: 1,
      isPrimary: true,
      pointerType,
      clientX,
      clientY,
    });
    fireEvent.pointerDown(main, at(from));
    fireEvent.pointerMove(main, at(to));
    fireEvent.pointerUp(main, at(to));
  };
  try {
    drag([300, 200], [280, 400]);
    drag([5, 200], [205, 200]);
    drag([300, 200], [100, 200], "mouse");
    drag([100, 200], [300, 200]);
    expect(calls.navigate).not.toHaveBeenCalled();
    drag([300, 200], [100, 200]);
    await waitFor(() =>
      expect(calls.navigate).toHaveBeenCalledWith({ to: "/classrooms", search: { view: "teaching" } }),
    );
    expect(localStorage.getItem(viewpointKey("u1"))).toBe("teaching");
  } finally {
    calls.search.view = undefined;
    client.clear();
  }
});

test("#1052: a guest on a small screen can sign in from the main menu", async () => {
  stubCompactViewport();
  calls.me.mockResolvedValue(null);
  const client = mountShell(null, "/report/activity-1");
  try {
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Ask" })).toBeNull();
  } finally {
    client.clear();
  }
});

test("a logged-out user on an inner route sees the login link instead of the avatar", async () => {
  calls.me.mockResolvedValue(null);
  const client = mountShell(null, "/report/activity-1");
  try {
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Teacher" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Notifications" })).toBeNull();
  } finally {
    client.clear();
  }
});

test("the landing and login routes render bare without the rail", () => {
  calls.me.mockResolvedValue(null);
  const client = mountShell(null, "/login");
  try {
    expect(screen.getByText("page")).toBeTruthy();
    expect(document.querySelector("main")).toBeNull();
  } finally {
    client.clear();
  }
});

test("#747: the landing starts muted with a one-click sound toggle", () => {
  calls.me.mockResolvedValue(null);
  const client = mountShell(null, "/");
  try {
    const toggle = screen.getByRole("button", { name: "Unmute interface sounds" });
    expect(toggle.getAttribute("title")).toBe("Unmute interface sounds");
    expect(localStorage.getItem(UX_SOUND_STORAGE_KEY)).toBeNull();
    expect(soundCalls.playSound).not.toHaveBeenCalled();
    expect(soundCalls.resumeDesiredBgm).not.toHaveBeenCalled();
  } finally {
    client.clear();
  }
});

test("#747: enabling the landing toggle persists the preference and resumes desired bgm", async () => {
  calls.me.mockResolvedValue(null);
  const user = userEvent.setup();
  const client = mountShell(null, "/");
  try {
    await user.click(screen.getByRole("button", { name: "Unmute interface sounds" }));

    expect(localStorage.getItem(UX_SOUND_STORAGE_KEY)).toBe("1");
    expect(screen.getByRole("button", { name: "Mute interface sounds" })).toBeTruthy();
    expect(soundCalls.playSound).toHaveBeenCalledWith("toggleOn");
    expect(soundCalls.resumeDesiredBgm).toHaveBeenCalledTimes(1);
  } finally {
    client.clear();
  }
});

test("#747: disabling the toggle stops every sound and persists the muted preference", async () => {
  localStorage.setItem(UX_SOUND_STORAGE_KEY, "1");
  calls.me.mockResolvedValue(null);
  const user = userEvent.setup();
  const client = mountShell(null, "/");
  try {
    expect(screen.getByRole("button", { name: "Mute interface sounds" })).toBeTruthy();
    expect(soundCalls.stopAllSounds).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Mute interface sounds" }));

    expect(localStorage.getItem(UX_SOUND_STORAGE_KEY)).toBe("0");
    expect(screen.getByRole("button", { name: "Unmute interface sounds" })).toBeTruthy();
    expect(soundCalls.playSound).toHaveBeenCalledWith("toggleOff", 0.5, { survivesStopAll: true });
    expect(soundCalls.stopAllSounds).toHaveBeenCalledTimes(1);
    expect(soundCalls.resumeDesiredBgm).not.toHaveBeenCalled();
  } finally {
    client.clear();
  }
});

test("#747: the sound preference survives a fresh session", async () => {
  localStorage.setItem(UX_SOUND_STORAGE_KEY, "1");
  calls.me.mockResolvedValue(null);
  const client = mountShell(null, "/");
  try {
    expect(screen.getByRole("button", { name: "Mute interface sounds" })).toBeTruthy();
  } finally {
    client.clear();
    cleanup();
  }

  vi.resetModules();
  const sound = await import("../lib/sound");
  expect(sound.isUxSoundEnabled()).toBe(true);

  const remounted = mountShell(null, "/");
  try {
    expect(screen.getByRole("button", { name: "Mute interface sounds" })).toBeTruthy();
  } finally {
    remounted.clear();
  }
});

test("a page that offers a companion dock gets the Socrates model drawn into it", async () => {
  const measure = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return this.hasAttribute(COMPANION_DOCK_ATTR) ? new DOMRect(40, 60, 196, 196) : new DOMRect();
  });
  const client = mountShell(teacher, "/dialogue/activity-1", <div {...{ [COMPANION_DOCK_ATTR]: "" }} />);
  try {
    expect(await screen.findByRole("img", { name: "Socrates" })).toBeTruthy();
  } finally {
    measure.mockRestore();
    client.clear();
  }
});

test("a page without a companion dock shows no Socrates model", async () => {
  const client = mountShell(teacher, "/classrooms");
  try {
    await screen.findByRole("link", { name: "My courses" });
    expect(screen.queryByRole("img", { name: "Socrates" })).toBeNull();
  } finally {
    client.clear();
  }
});

test("#437: an unverified account is gated out of the shell with resend and logout", async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL) => {
      const url = fetchUrl(input);
      if (url.endsWith("/api/background-tasks")) return Response.json([]);
      return url.endsWith("/api/auth/email/verify/target")
        ? Response.json({ email: "newbie@example.com" })
        : Response.json(url.endsWith("/api/me/profile") ? profileIn("en") : { items: [], unread: 0 });
    }),
  );
  const client = mountShell(
    { id: "u9", name: "Newbie", isAdmin: false, emailVerified: false, isAnonymous: false },
    "/home",
  );
  try {
    expect(await screen.findByRole("heading", { name: "Verify your email first" })).toBeTruthy();
    expect(screen.queryByText("page")).toBeNull();
    expect(await screen.findByText("We sent a verification email to")).toBeTruthy();
    expect(screen.getByText("newbie@example.com")).toBeTruthy();
    expect(screen.getByText("Wrong address? Log out and register again with the correct email.")).toBeTruthy();
    expect(screen.getByText("Enji")).toBeTruthy();

    const resend = calls.resend;
    await user.click(screen.getByRole("button", { name: "Resend verification email" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Resent" })).toBeTruthy());
    expect(resend).toHaveBeenCalledTimes(1);

    calls.resend.mockRejectedValue(new Error("rate limited"));
    await user.click(screen.getByRole("button", { name: "Resent" }));
    expect(await screen.findByRole("alert")).toBeTruthy();

    calls.navigate.mockClear();
    await user.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(calls.logout).toHaveBeenCalledTimes(1));
    expect(client.getQueryData(meQueryOptions.queryKey)).toBeNull();
  } finally {
    vi.restoreAllMocks();
  }
});

test("#779: the gate hides the email block when the account has no sign-in email", async () => {
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL) => {
      const url = fetchUrl(input);
      if (url.endsWith("/api/background-tasks")) return Response.json([]);
      return url.endsWith("/api/auth/email/verify/target")
        ? Response.json({ email: null })
        : Response.json(url.endsWith("/api/me/profile") ? profileIn("en") : { items: [], unread: 0 });
    }),
  );
  const client = mountShell(
    { id: "u9", name: "Newbie", isAdmin: false, emailVerified: false, isAnonymous: false },
    "/home",
  );
  try {
    expect(await screen.findByRole("heading", { name: "Verify your email first" })).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Open the link in the email to finish verifying/)).toBeTruthy());
    expect(screen.queryByText("We sent a verification email to")).toBeNull();
    expect(screen.queryByText("Wrong address? Log out and register again with the correct email.")).toBeNull();
  } finally {
    client.clear();
  }
});

test("#779: a re-check that only flips emailVerified lifts the gate without reloading", async () => {
  calls.me.mockResolvedValue({
    id: "u9",
    name: "Newbie",
    isAdmin: false,
    email: "newbie@example.com",
    emailVerified: true,
    isAnonymous: false,
  });
  const client = mountShell(
    { id: "u9", name: "Newbie", isAdmin: false, emailVerified: false, isAnonymous: false },
    "/home",
  );
  try {
    expect(await screen.findByRole("heading", { name: "Verify your email first" })).toBeTruthy();
    window.dispatchEvent(new StorageEvent("storage", { key: SESSION_SIGNAL_KEY }));
    await waitFor(() => expect(screen.getByText("page")).toBeTruthy());
    expect(screen.queryByRole("heading", { name: "Verify your email first" })).toBeNull();
    expect(client.getQueryData<User>(meQueryOptions.queryKey)?.emailVerified).toBe(true);
  } finally {
    client.clear();
  }
});

test("#779: me polls every five seconds only while the account is unverified", () => {
  const unverified: User = { id: "u9", name: "Newbie", isAdmin: false, emailVerified: false, isAnonymous: false };
  const verified: User = { ...unverified, emailVerified: true, isAnonymous: false };
  expect(meQueryOptions.refetchInterval).toBe(mePollInterval);
  expect(mePollInterval({ state: { data: unverified } })).toBe(ME_VERIFY_POLL_MS);
  expect(mePollInterval({ state: { data: verified } })).toBe(false);
  expect(mePollInterval({ state: { data: null } })).toBe(false);
  expect(mePollInterval({ state: {} })).toBe(false);
});

test("#779: a re-check that only changes the display name updates the cache without reloading", async () => {
  calls.me.mockResolvedValue({
    id: "u1",
    name: "Teacher Two",
    isAdmin: false,
    emailVerified: true,
    isAnonymous: false,
  });
  const client = mountShell(teacher, "/home");
  try {
    window.dispatchEvent(new StorageEvent("storage", { key: SESSION_SIGNAL_KEY }));
    await waitFor(() => expect(client.getQueryData<User>(meQueryOptions.queryKey)?.name).toBe("Teacher Two"));
  } finally {
    client.clear();
  }
});

test.each(["/verify-email", "/forgot-password", "/reset-password"])(
  "#779: %s stays bare for an unverified session — no rail, no tour",
  (pathname) => {
    const client = mountShell(
      { id: "u9", name: "Newbie", isAdmin: false, emailVerified: false, isAnonymous: false },
      pathname,
    );
    try {
      expect(screen.getByText("page")).toBeTruthy();
      expect(screen.queryByRole("navigation")).toBeNull();
      expect(screen.queryByRole("button", { name: "Toggle sidebar" })).toBeNull();
      expect(document.querySelector("[data-tour-spot]")).toBeNull();
    } finally {
      client.clear();
    }
  },
);

test("#779: the tour never starts while the account is unverified", async () => {
  mountShell({ id: "gated", name: "Newcomer", isAdmin: false, emailVerified: false, isAnonymous: false }, "/home");
  expect(await screen.findByRole("heading", { name: "Verify your email first" })).toBeTruthy();
  expect(document.querySelector("[data-tour-spot]")).toBeNull();
  expect(localStorage.getItem("tour-seen:gated")).toBeNull();
});

test("#664: a tour already finished on another browser is not shown again on this one", async () => {
  const requested: string[] = [];
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL) => {
      const path = fetchPath(input);
      requested.push(path);
      if (path === "/api/background-tasks") return Response.json([]);
      if (path === "/api/me/preferences")
        return Response.json({ tourSeen: true, theme: "dark", dialogueGuidance: "multiplist" });
      if (path === "/api/me/profile") return Response.json(profileIn("en"));
      return Response.json({ items: [], unread: 0 });
    }),
  );
  mountShell(
    { id: "elsewhere", name: "Returning", isAdmin: false, emailVerified: true, isAnonymous: false },
    "/classrooms",
    undefined,
    true,
  );
  await waitFor(() => expect(localStorage.getItem("tour-seen:elsewhere")).toBe("1"));
  expect(requested).toContain("/api/me/preferences");
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(screen.queryByRole("dialog", { name: "My courses" })).toBeNull();
});

test("#678: when the account has no tour record yet, the tour follows this browser", async () => {
  const requested: string[] = [];
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL) => {
      const path = fetchPath(input);
      requested.push(path);
      if (path === "/api/background-tasks") return Response.json([]);
      if (path === "/api/me/preferences") return Response.json({ dialogueGuidance: "multiplist" });
      if (path === "/api/me/profile") return Response.json(profileIn("en"));
      return Response.json({ items: [], unread: 0 });
    }),
  );
  mountShell(
    { id: "unsynced", name: "Newcomer", isAdmin: false, emailVerified: true, isAnonymous: false },
    "/classrooms",
    undefined,
    true,
  );
  expect(await screen.findByRole("dialog", { name: "My courses" })).toBeTruthy();
  expect(requested).toContain("/api/me/preferences");
});

test("#664: replaying the tour from settings works even when the account has already seen it", async () => {
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL) => {
      const path = fetchPath(input);
      if (path === "/api/background-tasks") return Response.json([]);
      if (path === "/api/me/preferences") return Response.json({ tourSeen: true, dialogueGuidance: "multiplist" });
      if (path === "/api/me/profile") return Response.json(profileIn("en"));
      return Response.json({ items: [], unread: 0 });
    }),
  );
  mountShell(
    { id: "replayer", name: "Replayer", isAdmin: false, emailVerified: true, isAnonymous: false },
    "/classrooms",
    undefined,
    true,
  );
  await waitFor(() => expect(localStorage.getItem("tour-seen:replayer")).toBe("1"));
  expect(screen.queryByRole("dialog", { name: "My courses" })).toBeNull();
  act(() => {
    startTour();
  });
  expect(await screen.findByRole("dialog", { name: "My courses" })).toBeTruthy();
});

test("#487: a first-time account gets the rail tour", async () => {
  const user = userEvent.setup();
  mountShell({ id: "fresh", name: "Newcomer", isAdmin: false, emailVerified: true, isAnonymous: false }, "/classrooms");
  expect(await screen.findByRole("dialog", { name: "My courses" })).toBeTruthy();
  const rail = document.querySelector("[data-tour-rail]");
  expect(rail?.querySelector('[data-tour="account"]')).not.toBeNull();

  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByRole("dialog", { name: "My reports" })).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Skip" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(localStorage.getItem("tour-seen:fresh")).toBe("1");
});

test("#677: after sign-in the interface switches to the account's language, once", async () => {
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL) => {
      const url = fetchUrl(input);
      if (url.endsWith("/api/background-tasks")) return Response.json([]);
      return Response.json(url.endsWith("/api/me/profile") ? profileIn("es") : { items: [], unread: 0 });
    }),
  );
  mountShell(teacher, "/classrooms");
  expect(await screen.findByRole("link", { name: "Mis cursos" })).toBeTruthy();

  act(() => setLocale("en"));
  expect(await screen.findByRole("link", { name: "My courses" })).toBeTruthy();
});
