import { contractFetch, fetchUrl } from "./helpers";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";

import { routeTree } from "@/routeTree.gen";
import { setLocale } from "@/i18n";
import { viewpointKey } from "@/lib/viewpoint";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

let classrooms: unknown[] = [];
let createFailure: Response | null = null;

beforeEach(() => {
  setLocale("en");
  localStorage.clear();
  classrooms = [];
  createFailure = null;
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchUrl(input).split("?")[0];
        const method = input instanceof Request ? input.method : (init?.method ?? "GET");
        if (path === "/api/me/preferences") return json({ dialogueGuidance: "multiplist", tourSeen: true });
        if (path === "/api/me")
          return json({ id: "u1", name: "User", isAdmin: false, emailVerified: true, isAnonymous: false });
        if (path === "/api/classrooms" && method === "POST")
          return createFailure ?? json({ classroomId: "c1", code: "abc234", url: "http://localhost/join/abc234" }, 201);
        if (path === "/api/classrooms") return json(classrooms);
        if (path === "/api/notifications") return json({ items: [], unread: 0 });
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

type Mount = { router: ReturnType<typeof createRouter<typeof routeTree>>; dispose: () => void };

async function mountClassrooms(): Promise<Mount> {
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
  return {
    router,
    dispose: () => {
      cleanup();
      client.clear();
    },
  };
}

test("an explicitly chosen viewpoint survives revisiting the site", async () => {
  localStorage.setItem(viewpointKey("u1"), "teaching");
  const { router, dispose } = await mountClassrooms();
  try {
    expect(router.state.location.search).toEqual({ view: "teaching" });
    expect(await screen.findByRole("heading", { name: "Manage classrooms" })).toBeTruthy();
  } finally {
    dispose();
  }
});

test("without a stored choice an empty membership list opens on My courses", async () => {
  const { router, dispose } = await mountClassrooms();
  try {
    expect(router.state.location.search).toEqual({ view: "enrolled" });
    expect(await screen.findByRole("heading", { name: "My courses" })).toBeTruthy();
  } finally {
    dispose();
  }
});

test("a user who only teaches lands on Manage classrooms without a stored choice", async () => {
  classrooms = [
    {
      id: "r1",
      name: "Ethics",
      role: "teacher",
      teacherName: "Me",
      memberCount: 3,
      code: null,
      url: null,
      currentActivities: [],
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];
  const { router, dispose } = await mountClassrooms();
  try {
    expect(router.state.location.search).toEqual({ view: "teaching" });
    expect(await screen.findByRole("heading", { name: "Manage classrooms" })).toBeTruthy();
  } finally {
    dispose();
  }
});

test("a failed classroom creation shows the localized code message instead of the server string", async () => {
  localStorage.setItem(viewpointKey("u1"), "teaching");
  createFailure = new Response(
    JSON.stringify({ code: "validation", message: "Classroom insert constraint violated" }),
    {
      status: 422,
      headers: { "Content-Type": "application/json" },
    },
  );
  const { dispose } = await mountClassrooms();
  try {
    await screen.findByRole("heading", { name: "Manage classrooms" });
    fireEvent.click(screen.getByRole("button", { name: "New class" }));
    fireEvent.change(await screen.findByLabelText("Classroom name"), { target: { value: "Ethics 101" } });
    const form = screen.getByLabelText("Classroom name").closest("form");
    if (!form) throw new Error("missing classroom dialog form");
    fireEvent.submit(form);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The submitted data is invalid");
    expect(alert.textContent).not.toContain("constraint violated");
  } finally {
    dispose();
  }
});
