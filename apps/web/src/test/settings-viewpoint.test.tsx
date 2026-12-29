import { contractFetch, fetchUrl } from "./helpers";
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { setLocale } from "@/i18n";
import { viewpointKey } from "@/lib/viewpoint";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  setLocale("en");
  localStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchUrl(input).split("?")[0];
        if (path === "/api/me")
          return json({ id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false });
        if (path === "/api/classrooms") return json([]);
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function mountSettings() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/settings"] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return () => {
    cleanup();
    client.clear();
  };
}

test("choosing a viewpoint in Settings persists it for this device", async () => {
  const dispose = await mountSettings();
  try {
    fireEvent.click(await screen.findByRole("tab", { name: "Manage" }));
    expect(localStorage.getItem(viewpointKey("teacher-1"))).toBe("teaching");
    expect(screen.getByRole("tab", { name: "Manage" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "My courses" }).getAttribute("aria-selected")).toBe("false");
  } finally {
    dispose();
  }
});

test("the toggle reflects the stored viewpoint on revisit", async () => {
  localStorage.setItem(viewpointKey("teacher-1"), "teaching");
  const dispose = await mountSettings();
  try {
    expect(await screen.findByRole("tab", { name: "Manage" }).then((tab) => tab.getAttribute("aria-selected"))).toBe(
      "true",
    );
    expect(screen.getByRole("tab", { name: "My courses" }).getAttribute("aria-selected")).toBe("false");
  } finally {
    dispose();
  }
});
