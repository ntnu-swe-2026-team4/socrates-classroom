import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { TopicCreateInputSchema, TopicUpdateInputSchema, type Topic } from "@socrates/contract";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { setLocale } from "@/i18n";
import { fetchMockOf } from "./helpers";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

const teacher = { id: "u_1", name: "Teacher", isAdmin: false, emailVerified: true };

const initialTopic: Topic = {
  id: "t_lib_1",
  classroomId: null,
  title: "Initial library topic",
  statement: "Initial library statement",
  prompts: [],
  axes: [],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

let personal: Topic[] = [];
let requests: string[] = [];

function stubApi(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      fetchMockOf(async (url, init) => {
        const method = init.method ?? "GET";
        requests.push(`${method} ${url.pathname}${url.search}`);
        if (url.pathname === "/api/me") return jsonResponse(teacher);
        if (url.pathname === "/api/topics" && method === "GET") {
          return jsonResponse(url.searchParams.get("scope") === "personal" ? personal : []);
        }
        if (url.pathname === "/api/topics" && method === "POST") {
          const body = TopicCreateInputSchema.parse(JSON.parse(String(init.body ?? "{}")));
          const created: Topic = {
            id: `t_new_${personal.length + 1}`,
            classroomId: null,
            title: body.title,
            statement: body.statement,
            ...(body.summary ? { summary: body.summary } : {}),
            prompts: body.prompts,
            axes: body.axes,
            sourceLang: body.sourceLang ?? null,
            axesSourceLang: body.axesLang ?? null,
          };
          personal = [...personal, created];
          return jsonResponse(created, 201);
        }
        if (url.pathname.startsWith("/api/topics/") && method === "PATCH") {
          const id = url.pathname.split("/").at(-1) ?? "";
          const body = TopicUpdateInputSchema.parse(JSON.parse(String(init.body ?? "{}")));
          const current = personal.find((topic) => topic.id === id);
          if (!current) return jsonResponse({ message: "missing", code: "not_found" }, 404);
          const updated: Topic = {
            ...current,
            title: body.title,
            statement: body.statement,
            summary: body.summary ?? undefined,
            prompts: body.prompts,
            axes: body.axes,
            sourceLang: body.sourceLang === undefined ? current.sourceLang : body.sourceLang,
            axesSourceLang: body.axesLang === undefined ? current.axesSourceLang : body.axesLang,
          };
          personal = personal.map((topic) => (topic.id === id ? updated : topic));
          return jsonResponse(updated);
        }
        if (url.pathname.startsWith("/api/topics/") && method === "DELETE") {
          const id = url.pathname.split("/").at(-1) ?? "";
          personal = personal.filter((topic) => topic.id !== id);
          return new Response(null, { status: 204 });
        }
        throw new Error(`Unexpected request: ${url.pathname}${url.search}`);
      }),
    ),
  );
}

async function mountLibrary() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/topics"] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  setLocale("en");
  personal = [initialTopic];
  requests = [];
  stubApi();
});

afterEach(cleanup);

test("personal topic library lists, creates, edits, and deletes personal topics", async () => {
  const client = await mountLibrary();
  try {
    expect(await screen.findByRole("heading", { name: "Personal topic library" })).toBeTruthy();
    expect(await screen.findByText("Initial library topic")).toBeTruthy();
    expect(requests).toContain("GET /api/topics?scope=personal");

    fireEvent.click(screen.getByRole("button", { name: "New topic" }));
    const createDialog = screen.getByRole("dialog");
    fireEvent.change(within(createDialog).getByLabelText("Topic title"), { target: { value: "New library topic" } });
    fireEvent.change(within(createDialog).getByLabelText("Statement under discussion"), {
      target: { value: "New library statement" },
    });
    fireEvent.click(within(createDialog).getByRole("button", { name: "Create topic" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("New library topic")).toBeTruthy();
    expect(screen.getByText("Topic saved.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: 'Edit topic "New library topic"' }));
    const editDialog = screen.getByRole("dialog");
    fireEvent.change(within(editDialog).getByLabelText("Topic title"), {
      target: { value: "Edited library topic" },
    });
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save topic" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("Edited library topic")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: 'Delete topic "Edited library topic"' }));
    const confirm = screen.getByRole("alertdialog");
    fireEvent.click(within(confirm).getByRole("button", { name: "Delete topic" }));
    await waitFor(() => expect(screen.queryByText("Edited library topic")).toBeNull());
    expect(screen.getByText("Personal topic deleted.")).toBeTruthy();
    expect(screen.getByText("Initial library topic")).toBeTruthy();
  } finally {
    client.clear();
    vi.unstubAllGlobals();
  }
});
