import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";

import { routeTree } from "@/routeTree.gen";
import { viewpointKey } from "@/lib/viewpoint";

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(String(input), "http://localhost").pathname;
      if (path === "/api/me") return json({ id: "u1", name: "User", isAdmin: false, emailVerified: true });
      if (path === "/api/classrooms") return json([]);
      if (path === "/api/notifications") return json({ items: [], unread: 0 });
      throw new Error(`Unexpected request: ${path}`);
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function mountClassrooms(): Promise<() => void> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/classrooms"] }),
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

test("an explicitly chosen viewpoint survives revisiting the site", async () => {
  localStorage.setItem(viewpointKey("u1"), "teaching");
  const dispose = await mountClassrooms();
  try {
    expect(await screen.findByRole("heading", { name: "Manage classrooms" })).toBeTruthy();
  } finally {
    dispose();
  }
});

test("without a stored choice the viewpoint follows the membership heuristic", async () => {
  const dispose = await mountClassrooms();
  try {
    expect(await screen.findByRole("heading", { name: "My courses" })).toBeTruthy();
  } finally {
    dispose();
  }
});
