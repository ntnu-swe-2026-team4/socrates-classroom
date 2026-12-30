import { contractFetch, fetchInit, fetchMockOf, fetchPath } from "./helpers";
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { LoginMethods } from "@/components/LoginMethods";
import { setLocale } from "@/i18n";
import { companion, getCompanion } from "@/lib/companion";
import { playFeedback } from "@/lib/sound";

vi.mock("@/lib/sound", () => ({ playFeedback: vi.fn(), playSound: vi.fn() }));
vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/ProviderKeys", () => ({
  ProviderKeys: () => (
    <div data-testid="provider-keys">
      <h2>API keys (bring your own)</h2>
    </div>
  ),
}));

beforeEach(() => {
  setLocale("en");
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        if (path === "/api/me") {
          return new Response(
            JSON.stringify({
              id: "teacher-1",
              name: "Teacher",
              canManageClasses: true,
              isAdmin: false,
              emailVerified: true,
              isAnonymous: false,
            }),
            {
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  vi.clearAllMocks();
  companion.setVisible(true);
  companion.setMuted(false);
  companion.setVolume(0.8);
  companion.setVoiceStyle("elder");
});

function createAppRouter(client: QueryClient, url: string) {
  return createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [url] }),
    context: { queryClient: client },
  });
}

type AppRouter = ReturnType<typeof createAppRouter>;

interface RouteDispose {
  (): void;
  router: AppRouter;
}

async function mountRoute(url: string): Promise<RouteDispose> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createAppRouter(client, url);
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  const dispose: RouteDispose = () => {
    cleanup();
    client.clear();
  };
  dispose.router = router;
  return dispose;
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
}

function stubRoutes(routes: Record<string, () => Response>): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const route = routes[path];
        if (route) return route();
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
}

const teacher = () =>
  json({ id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: false, isAnonymous: false });
const teacherProfile = () => json({ name: "Teacher", email: "teacher@example.com", lang: "en", avatar: null });
const providers = () => json({ providers: ["google"] });

test("settings shows the three section tabs and defaults to the general language card", async () => {
  const dispose = await mountRoute("/settings");
  try {
    expect(await screen.findByRole("button", { name: "General" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Dialogue" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "API keys" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "General" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("Language")).toBeTruthy();
    expect(screen.queryByTestId("provider-keys")).toBeNull();
    expect(screen.queryByText("Socrates 3D model")).toBeNull();
  } finally {
    dispose();
  }
});

test("section nav buttons carry the design-system focus ring", async () => {
  const dispose = await mountRoute("/settings");
  try {
    for (const name of ["General", "Dialogue", "API keys"]) {
      expect(screen.getByRole("button", { name }).className).toContain("focus-visible:outline-ember");
    }
  } finally {
    dispose();
  }
});

test("switching to the dialogue tab swaps the panel and marks the tab current", async () => {
  const dispose = await mountRoute("/settings");
  try {
    fireEvent.click(await screen.findByRole("button", { name: "Dialogue" }));
    expect(await screen.findByText("Socrates 3D model")).toBeTruthy();
    expect(screen.getByText("Voice playback")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Dialogue" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("button", { name: "General" }).getAttribute("aria-current")).toBeNull();
    expect(screen.queryByText("Language")).toBeNull();
  } finally {
    dispose();
  }
});

test("the dialogue panel wires the model and voice controls to the companion store", async () => {
  const dispose = await mountRoute("/settings?section=dialogue");
  try {
    const modelSwitch = await screen.findByRole("switch", { name: "Use the 3D model" });
    expect(modelSwitch.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(modelSwitch);
    expect(getCompanion().visible).toBe(false);
    expect(screen.getByRole("switch", { name: "Use the 3D model" }).getAttribute("aria-checked")).toBe("false");

    const voiceSwitch = screen.getByRole("switch", { name: "Read Socrates’ replies aloud" });
    expect(voiceSwitch.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(voiceSwitch);
    expect(getCompanion().muted).toBe(true);
    expect(screen.getByRole("switch", { name: "Read Socrates’ replies aloud" }).getAttribute("aria-checked")).toBe(
      "false",
    );

    const volume = screen.getByRole("slider", { name: "Volume" });
    expect(volume).toHaveProperty("value", "80");
    fireEvent.change(volume, { target: { value: "30" } });
    expect(getCompanion().volume).toBeCloseTo(0.3);

    fireEvent.click(screen.getByRole("tab", { name: "Original" }));
    expect(getCompanion().voiceStyle).toBe("natural");
  } finally {
    dispose();
  }
});

test("the general panel wires the sound toggle and volume to the preference store", async () => {
  const dispose = await mountRoute("/settings");
  try {
    expect(await screen.findByText("Interface sounds")).toBeTruthy();
    const soundSwitch = () => screen.getByRole("switch", { name: "Play interface sounds" });
    expect(soundSwitch().getAttribute("aria-checked")).toBe("false");
    const volume = screen.getByRole("slider", { name: "Volume" });
    expect(volume).toHaveProperty("value", "100");
    expect(volume.hasAttribute("disabled")).toBe(true);

    fireEvent.click(soundSwitch());
    expect(localStorage.getItem("socrates:ux-sound")).toBe("1");
    expect(soundSwitch().getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("slider", { name: "Volume" }).hasAttribute("disabled")).toBe(false);

    const track = () => soundSwitch().firstElementChild?.className ?? "";
    expect(track()).toContain("bg-ember");
    expect(track()).not.toContain("bg-paper-shade");
    fireEvent.click(soundSwitch());
    expect(track()).toContain("bg-paper-shade");
    expect(track()).not.toContain("bg-ember");

    fireEvent.change(screen.getByRole("slider", { name: "Volume" }), { target: { value: "35" } });
    expect(localStorage.getItem("socrates:ux-sound-volume")).toBe("0.35");
  } finally {
    dispose();
  }
});

test("the account notice plays a feedback sound for each distinct notice, including consecutive same-kind ones", async () => {
  const dispose = await mountRoute("/settings?section=account&reauth=ok");
  try {
    await screen.findByRole("status");
    expect(playFeedback).toHaveBeenCalledWith("success");
    expect(playFeedback).toHaveBeenCalledTimes(1);

    await dispose.router.navigate({ to: "/settings", search: { section: "account" } });
    expect(screen.queryByRole("status")).toBeNull();
    expect(playFeedback).toHaveBeenCalledTimes(1);

    await dispose.router.navigate({ to: "/settings", search: { section: "account", reauth: "ok" } });
    await screen.findByRole("status");
    expect(playFeedback).toHaveBeenCalledWith("success");
    expect(playFeedback).toHaveBeenCalledTimes(2);

    await dispose.router.navigate({ to: "/settings", search: { section: "account" } });
    expect(screen.queryByRole("status")).toBeNull();
    expect(playFeedback).toHaveBeenCalledTimes(2);

    await dispose.router.navigate({ to: "/settings", search: { section: "account", error: "oauth_failed" } });
    await screen.findByText("Third-party sign-in failed. Please try again.");
    expect(playFeedback).toHaveBeenCalledWith("error");
    expect(playFeedback).toHaveBeenCalledTimes(3);
  } finally {
    dispose();
  }
});

test("switching to the keys tab mounts the provider keys panel", async () => {
  const dispose = await mountRoute("/settings");
  try {
    fireEvent.click(await screen.findByRole("button", { name: "API keys" }));
    expect(await screen.findByTestId("provider-keys")).toBeTruthy();
    expect(screen.getByRole("button", { name: "API keys" }).getAttribute("aria-current")).toBe("page");
  } finally {
    dispose();
  }
});

test("the keys panel does not duplicate the provider keys heading", async () => {
  const dispose = await mountRoute("/settings?section=keys");
  try {
    await screen.findByTestId("provider-keys");
    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual(["API keys (bring your own)"]);
  } finally {
    dispose();
  }
});

test("account section lists sign-in methods and gates changes behind re-auth", async () => {
  stubRoutes({
    "/api/me": teacher,
    "/api/me/profile": teacherProfile,
    "/api/auth/providers": providers,
    "/api/me/identities": () =>
      json({
        email: { email: "teacher@example.com", verified: false },
        pendingEmail: null,
        oauth: { google: { email: "teacher@gmail.com", linkedAt: "2026-11-20T00:00:00.000Z" } },
        methods: ["email", "google"],
        reauthExpiresAt: null,
      }),
  });
  const dispose = await mountRoute("/settings?section=account");
  try {
    expect(await screen.findByText("Email and password")).toBeTruthy();
    expect(screen.getByText("teacher@example.com")).toBeTruthy();
    expect(screen.getByText("teacher@gmail.com")).toBeTruthy();
    expect(screen.getByText("Confirm your identity")).toBeTruthy();
    expect(screen.getByLabelText("Current password")).toBeTruthy();
    for (const button of screen.getAllByRole("button", { name: "Remove" })) {
      expect(button.hasAttribute("disabled")).toBe(true);
    }
  } finally {
    dispose();
  }
});

test("an unverified email offers a resend and protects the last verified method", async () => {
  stubRoutes({
    "/api/me": teacher,
    "/api/me/profile": teacherProfile,
    "/api/auth/providers": providers,
    "/api/me/identities": () =>
      json({
        email: { email: "teacher@example.com", verified: false },
        pendingEmail: null,
        oauth: { google: { email: "teacher@gmail.com", linkedAt: "2026-11-20T00:00:00.000Z" } },
        methods: ["email", "google"],
        reauthExpiresAt: "2026-11-25T12:00:00.000Z",
      }),
    "/api/auth/email/verify/resend": () => new Response(null, { status: 204 }),
  });
  const dispose = await mountRoute("/settings?section=account");
  try {
    const buttons = await screen.findAllByRole("button", { name: "Remove" });
    expect(buttons).toHaveLength(2);
    const [emailRemove, googleRemove] = buttons;
    expect(emailRemove?.hasAttribute("disabled")).toBe(false);
    expect(googleRemove?.hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Resend verification email" }));
    expect(await screen.findByRole("button", { name: "Resent" })).toBeTruthy();
  } finally {
    dispose();
  }
});

test("a verified email leaves every provider removable", async () => {
  stubRoutes({
    "/api/me": teacher,
    "/api/me/profile": teacherProfile,
    "/api/auth/providers": providers,
    "/api/me/identities": () =>
      json({
        email: { email: "teacher@example.com", verified: true },
        pendingEmail: null,
        oauth: { google: { email: "teacher@gmail.com", linkedAt: "2026-11-20T00:00:00.000Z" } },
        methods: ["email", "google"],
        reauthExpiresAt: "2026-11-25T12:00:00.000Z",
      }),
  });
  const dispose = await mountRoute("/settings?section=account");
  try {
    for (const button of await screen.findAllByRole("button", { name: "Remove" })) {
      expect(button.hasAttribute("disabled")).toBe(false);
    }
    expect(screen.queryByRole("button", { name: "Resend verification email" })).toBeNull();
  } finally {
    dispose();
  }
});

test("account section disables the one unconfigured provider and notes the last method", async () => {
  stubRoutes({
    "/api/me": teacher,
    "/api/me/profile": teacherProfile,
    "/api/auth/providers": providers,
    "/api/me/identities": () =>
      json({
        email: { email: "teacher@example.com", verified: true },
        pendingEmail: null,
        oauth: {},
        methods: ["email"],
        reauthExpiresAt: null,
      }),
  });
  const dispose = await mountRoute("/settings?section=account");
  try {
    const linkButtons = await screen.findAllByRole("button", { name: "Link" });
    expect(linkButtons).toHaveLength(2);
    expect(linkButtons.every((button) => button.hasAttribute("disabled"))).toBe(true);
    expect(screen.getAllByText(/at least one must remain/).length).toBeGreaterThan(0);
  } finally {
    dispose();
  }
});

test("password card explains guessable and breached rejections separately (#617)", async () => {
  let code = "weak_password";
  stubRoutes({
    "/api/me": teacher,
    "/api/me/profile": teacherProfile,
    "/api/auth/providers": providers,
    "/api/me/identities": () =>
      json({
        email: { email: "teacher@example.com", verified: true },
        pendingEmail: null,
        oauth: {},
        methods: ["email"],
        reauthExpiresAt: null,
      }),
    "/api/me/password": () => Response.json({ code, message: code }, { status: 422 }),
  });
  const dispose = await mountRoute("/settings?section=account");
  try {
    const form = (await screen.findByLabelText("New password")).closest("form");
    if (!form) throw new Error("password form missing");
    const save = within(form).getByRole("button", { name: "Save" });
    fireEvent.change(within(form).getByLabelText("Old password"), { target: { value: "current-pass-1" } });
    fireEvent.change(within(form).getByLabelText("New password"), { target: { value: "aaaaaaaaaaaaaaa" } });
    fireEvent.click(save);
    expect(await within(form).findByRole("alert")).toHaveProperty(
      "textContent",
      "This password is too easy to guess (a common password, keyboard pattern, or repetition). Choose another one.",
    );
    code = "common_password";
    fireEvent.change(within(form).getByLabelText("New password"), { target: { value: "Pw7qx9Kz2Vt!mQe" } });
    fireEvent.click(save);
    await waitFor(() =>
      expect(within(form).getByRole("alert")).toHaveProperty(
        "textContent",
        "This password has appeared in large data breaches. Choose another one.",
      ),
    );
  } finally {
    dispose();
  }
});

test("a reauth redirect notice is announced once and dropped from the URL", async () => {
  stubRoutes({
    "/api/me": teacher,
    "/api/me/profile": teacherProfile,
    "/api/auth/providers": providers,
    "/api/me/identities": () =>
      json({
        email: { email: "teacher@example.com", verified: true },
        pendingEmail: null,
        oauth: {},
        methods: ["email"],
        reauthExpiresAt: null,
      }),
  });
  const dispose = await mountRoute("/settings?section=account&reauth=ok");
  try {
    expect(await screen.findByRole("status")).toHaveProperty(
      "textContent",
      "Identity confirmed. You can change sign-in methods now.",
    );
    expect(dispose.router.state.location.href).toBe("/settings?section=account");
    await dispose.router.navigate({ to: "/settings", search: {} });
    await dispose.router.navigate({ to: "/settings", search: { section: "account" } });
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
  } finally {
    dispose();
  }
});

test("an OAuth error notice routes the visitor to the account section", async () => {
  stubRoutes({
    "/api/me": teacher,
    "/api/me/profile": teacherProfile,
    "/api/auth/providers": providers,
    "/api/me/identities": () =>
      json({
        email: { email: "teacher@example.com", verified: true },
        pendingEmail: null,
        oauth: {},
        methods: ["email"],
        reauthExpiresAt: null,
      }),
  });
  const dispose = await mountRoute("/settings?section=dialogue&error=identity_taken");
  try {
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(dispose.router.state.location.href).toBe("/settings?section=account");
    expect(screen.getByRole("button", { name: "Account" }).getAttribute("aria-current")).toBe("page");
  } finally {
    dispose();
  }
});

test("#677: choosing a language in settings saves it to the account", async () => {
  const patches: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const resolved = await fetchInit(input, init);
        if (path === "/api/me" && resolved.method === "PATCH") {
          const body: { lang: string } = { lang: "" };
          if (typeof resolved.json === "object" && resolved.json !== null && "lang" in resolved.json) {
            body.lang = String(Reflect.get(resolved.json, "lang"));
          }
          patches.push(body);
          return json({ name: "Teacher", email: "teacher@example.com", lang: body.lang, avatar: null });
        }
        if (path === "/api/me") return teacher();
        if (path === "/api/me/profile") return teacherProfile();
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
  const dispose = await mountRoute("/settings");
  try {
    fireEvent.change(await screen.findByRole("combobox", { name: "Language" }), { target: { value: "es" } });
    await waitFor(() => expect(patches).toEqual([{ lang: "es" }]));
    expect(await screen.findByText("Idioma")).toBeTruthy();
  } finally {
    dispose();
    setLocale("en");
  }
});

test("an anonymous account can cancel a pending email bind and submit a corrected address", async () => {
  let identitiesBody: {
    email: string | null;
    pendingEmail: string | null;
    oauth: Record<string, { email: string | null; linkedAt: string }>;
    methods: string[];
    reauthExpiresAt: string | null;
  } = {
    email: null,
    pendingEmail: "typo@example.com",
    oauth: {},
    methods: [],
    reauthExpiresAt: null,
  };
  const postings: Array<{ path: string; body: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const method = init.method ?? "GET";
        if (url.pathname === "/api/me") {
          return Response.json({
            id: "u_anon",
            name: "Guest",
            isAdmin: false,
            emailVerified: true,
            isAnonymous: true,
          });
        }
        if (url.pathname === "/api/me/identities" && method === "GET") return Response.json(identitiesBody);
        if (url.pathname === "/api/auth/providers") return Response.json({ providers: [] });
        if (url.pathname === "/api/me/email/change/cancel" && method === "POST") {
          postings.push({ path: url.pathname, body: JSON.parse(String(init.body ?? "{}")) });
          identitiesBody = { ...identitiesBody, pendingEmail: null };
          return new Response(null, { status: 204 });
        }
        if (url.pathname === "/api/me/identities/email" && method === "POST") {
          const body = JSON.parse(String(init.body ?? "{}"));
          postings.push({ path: url.pathname, body });
          identitiesBody = { ...identitiesBody, pendingEmail: body.email };
          return Response.json({ email: body.email, verified: false });
        }
        throw new Error(`Unexpected request: ${method} ${url.pathname}`);
      }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <LoginMethods />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("Email awaiting verification")).toBeTruthy();
  expect(screen.getByText(/typo@example.com/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancel linking" }));
  expect(await screen.findByRole("form", { name: "Add email and password" })).toBeTruthy();
  expect(postings).toContainEqual({ path: "/api/me/email/change/cancel", body: {} });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "fixed@example.com" } });
  fireEvent.change(screen.getByLabelText("Password", { exact: true }), { target: { value: "Pw7qx9Kz2Vt!mQe" } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "Pw7qx9Kz2Vt!mQe" } });
  fireEvent.click(screen.getByRole("button", { name: "Link email" }));
  await waitFor(() =>
    expect(postings).toContainEqual({
      path: "/api/me/identities/email",
      body: { email: "fixed@example.com", password: "Pw7qx9Kz2Vt!mQe" },
    }),
  );
  expect(await screen.findByText(/fixed@example.com/)).toBeTruthy();
});
