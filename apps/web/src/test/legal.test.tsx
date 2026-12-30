import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { meQueryOptions } from "@/api/me";
import { EFFECTIVE_DATE, OPERATOR_EMAIL } from "@/lib/legal";
import { setLocale } from "@/i18n";
import type { JoinInfo } from "@socrates/contract";
import { contractFetch } from "./helpers";

vi.mock("@/lib/socrates/scene", () => ({
  createSocratesScene: () => ({
    setSpeaking: vi.fn(),
    setAmplitude: vi.fn(),
    setExpression: vi.fn(),
    dispose: vi.fn(),
  }),
}));

let apiReply: (path: string) => Response = () => Response.json(null);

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
  Object.defineProperty(window, "ResizeObserver", {
    writable: true,
    configurable: true,
    value: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
}

beforeEach(() => {
  setLocale("en");
  localStorage.clear();
  stubBrowserApis();
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : String(input);
        return apiReply(new URL(url, "http://localhost").pathname);
      }),
    ),
  );
});

afterEach(() => {
  cleanup();
  apiReply = () => Response.json(null);
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function mountRoute(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(meQueryOptions.queryKey, null);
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

const joinInfo: JoinInfo = {
  scope: "classroom",
  code: "ABC123",
  classroomName: "Philosophy 101",
  activities: [
    {
      activityId: "activity-1",
      topic: {
        id: "topic-1",
        title: "The ring of invisibility",
        statement: "Would you act the same if no one could see you?",
        prompts: [],
        axes: [],
        classroomId: "c1",
      },
    },
  ],
};

test("privacy policy opens without an account and carries the data-deletion anchor", async () => {
  await mountRoute("/privacy");

  expect(screen.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Operator and contact" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Retention period, region, recipients and manner of use" })).toBeTruthy();
  expect(screen.getByText("Who can see your data:")).toBeTruthy();
  expect(screen.getByText(`Effective date: ${EFFECTIVE_DATE}`)).toBeTruthy();

  const article = document.querySelector("article");
  expect(article?.textContent).toContain(OPERATOR_EMAIL);
  expect(article?.textContent).toContain("push-to-talk recording");
  expect(article?.textContent).toContain("zero-data-retention");

  expect(document.getElementById("delete-data")).toBeTruthy();
  expect(document.getElementById("delete-data")?.textContent).toContain("/data-deletion");
  expect(document.getElementById("delete-data")?.textContent).toContain("Delete account card");
  expect(document.getElementById("delete-data")?.textContent).not.toContain("in development");
  expect(screen.getByRole("link", { name: "Terms of Service" }).getAttribute("href")).toBe("/terms");
  expect(screen.queryByRole("link", { name: "Privacy Policy" })).toBeNull();
});

test("privacy data-deletion section points to in-app self-service deletion in all three locales", async () => {
  await mountRoute("/privacy");

  expect(document.getElementById("delete-data")?.textContent).toContain("/data-deletion");
  expect(document.getElementById("delete-data")?.textContent).toContain("Delete account card");
  expect(document.getElementById("delete-data")?.textContent).not.toContain("in development");

  fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "es" } });
  expect(document.getElementById("delete-data")?.textContent).toContain("/data-deletion");
  expect(document.getElementById("delete-data")?.textContent).toContain("Eliminar cuenta");
  expect(document.getElementById("delete-data")?.textContent).not.toContain("en desarrollo");

  fireEvent.change(screen.getByRole("combobox", { name: "Idioma" }), { target: { value: "zh-TW" } });
  expect(document.getElementById("delete-data")?.textContent).toContain("/data-deletion");
  expect(document.getElementById("delete-data")?.textContent).toContain("刪除帳號");
  expect(document.getElementById("delete-data")?.textContent).not.toContain("開發中");
});

test("data-deletion page points to in-app deletion and routes contact through the operator email", async () => {
  await mountRoute("/data-deletion");

  expect(screen.getByRole("heading", { level: 1, name: "Data deletion instructions" })).toBeTruthy();
  const text = document.body.textContent ?? "";
  expect(text).toContain("Delete account");
  expect(text).toContain(OPERATOR_EMAIL);
  expect(text).not.toContain("administration channels");
});

test("terms open without an account and state the prohibited uses and AI caveat", async () => {
  await mountRoute("/terms");

  expect(screen.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Prohibited conduct" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Nature of AI replies" })).toBeTruthy();
  const article = document.querySelector("article");
  expect(article?.textContent).toContain("write homework or code");
  expect(article?.textContent).toContain("prompt injection");
  expect(article?.textContent).toContain("Swearing, bullying");
  expect(article?.textContent).toContain("Self-harm is not treated as a disciplinary violation");
  expect(article?.textContent).toContain("not grades");
  expect(screen.getByRole("link", { name: "Privacy Policy" }).getAttribute("href")).toBe("/privacy");
  expect(screen.queryByRole("link", { name: "Terms of Service" })).toBeNull();
});

test("legal pages switch between all three locales in place", async () => {
  await mountRoute("/privacy");

  fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "es" } });
  expect(screen.getByRole("heading", { level: 1, name: "Política de privacidad" })).toBeTruthy();
  expect(document.getElementById("delete-data")).toBeTruthy();

  fireEvent.change(screen.getByRole("combobox", { name: "Idioma" }), { target: { value: "zh-TW" } });
  expect(screen.getByRole("heading", { level: 1, name: "隱私權政策" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "未成年人使用" })).toBeTruthy();
  expect(document.getElementById("delete-data")).toBeTruthy();
});

test("the join page shows the legal links before a guest joins", async () => {
  apiReply = (path) => (path.startsWith("/api/join/") ? Response.json(joinInfo) : Response.json(null));

  await mountRoute("/join/abc123");

  fireEvent.click(await screen.findByRole("button", { name: /Join as a guest/ }));
  const checkbox = await screen.findByRole("checkbox");
  expect(checkbox).toBeTruthy();
  expect(screen.getByText(/philosophical inquiry/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Terms of Service" }).getAttribute("href")).toBe("/terms");
  expect(screen.getByRole("link", { name: "Privacy Policy" }).getAttribute("href")).toBe("/privacy");
});

test.each([
  ["terms", "Terms of Service"],
  ["privacy", "Privacy Policy"],
])("Back on the %s page returns a guest to the join page", async (_doc, link) => {
  apiReply = (path) => (path.startsWith("/api/join/") ? Response.json(joinInfo) : Response.json(null));
  const router = await mountRoute("/join/abc123?draft=hello");
  fireEvent.click(await screen.findByRole("button", { name: /Join as a guest/ }));

  fireEvent.click(await screen.findByRole("link", { name: link }));
  await screen.findByRole("heading", { level: 1, name: link });
  fireEvent.click(screen.getByRole("button", { name: "Back" }));

  expect(await screen.findByRole("button", { name: /Join as a guest/ })).toBeTruthy();
  expect(router.state.location.href).toBe("/join/abc123?draft=hello");
});

test("Back skips the other legal document and returns to where the reader came from", async () => {
  apiReply = (path) => (path.startsWith("/api/join/") ? Response.json(joinInfo) : Response.json(null));
  const router = await mountRoute("/join/abc123");

  fireEvent.click(await screen.findByRole("button", { name: /Join as a guest/ }));
  fireEvent.click(await screen.findByRole("link", { name: "Terms of Service" }));
  await screen.findByRole("heading", { level: 1, name: "Terms of Service" });
  fireEvent.click(screen.getByRole("link", { name: "Privacy Policy" }));
  await screen.findByRole("heading", { level: 1, name: "Privacy Policy" });
  fireEvent.click(screen.getByRole("button", { name: "Back" }));

  await waitFor(() => expect(router.state.location.pathname).toBe("/join/abc123"));
});

test("Back on a directly opened legal page goes home", async () => {
  const router = await mountRoute("/terms");

  fireEvent.click(screen.getByRole("button", { name: "Back" }));

  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
});

test("the login page shows the legal links in both modes, before any sign-in", async () => {
  apiReply = (path) => {
    if (path === "/api/auth/providers") return Response.json({ providers: [] });
    if (path === "/api/notifications") return Response.json({ items: [], unread: 0 });
    return Response.json(null);
  };

  await mountRoute("/login");

  await screen.findByRole("button", { name: "Sign in" });
  const line = screen.getByRole("link", { name: "Terms of Service" }).closest("span");
  expect(line?.textContent).toBe("Read the Terms of Service and the Privacy Policy before continuing.");
  expect(screen.getByRole("link", { name: "Terms of Service" }).getAttribute("href")).toBe("/terms");
  expect(screen.getByRole("link", { name: "Privacy Policy" }).getAttribute("href")).toBe("/privacy");

  fireEvent.click(screen.getByRole("button", { name: "I don't have an account" }));
  const checkbox = await screen.findByRole("checkbox");
  expect(checkbox).toBeTruthy();
  expect(screen.getByRole("link", { name: "Terms of Service" }).getAttribute("href")).toBe("/terms");
  expect(screen.getByRole("link", { name: "Privacy Policy" }).getAttribute("href")).toBe("/privacy");

  fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "zh-TW" } });
  expect(screen.getByRole("link", { name: "服務條款" }).closest("span")?.textContent).toBe(
    "繼續之前，請先閱讀服務條款與隱私權政策。",
  );
  expect(screen.getByRole("link", { name: "服務條款" }).getAttribute("href")).toBe("/terms");
  expect(screen.getByRole("link", { name: "隱私權政策" }).getAttribute("href")).toBe("/privacy");
});

test("the landing page shows the legal links", async () => {
  await mountRoute("/");

  expect(await screen.findByRole("link", { name: "Terms of Service" }).then((link) => link.getAttribute("href"))).toBe(
    "/terms",
  );
  expect(screen.getByRole("link", { name: "Privacy Policy" }).getAttribute("href")).toBe("/privacy");
});

test("the landing footer links to the external user guide in a new tab", async () => {
  await mountRoute("/");

  const guide = await screen.findByRole("link", { name: "User guide" });
  expect(guide.getAttribute("href")).toBe("https://ntnu-swe-2026-team4.github.io/enji-info-site/");
  expect(guide.getAttribute("target")).toBe("_blank");
  expect(guide.getAttribute("rel")).toBe("noopener noreferrer");
});
