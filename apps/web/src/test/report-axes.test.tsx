import type { ReactNode } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { setLocale, translate, type Locale } from "@/i18n";
import { contractFetch, fetchPath } from "./helpers";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

const presetAxis = {
  name: "Preset axis",
  low: "Individual",
  high: "Community",
  why: "pre-configured baseline",
  positions: [{ id: "S1", turns: [1], view: "Balances both", end: "middle", at: 50 }],
};

const emergentAxis = {
  name: "Emergent axis",
  low: "Short term",
  high: "Long term",
  why: "surfaced in the dialogue",
  positions: [{ id: "S1", turns: [1], view: "Leans long term", end: "high", at: 80 }],
};

function reportBody(axes: unknown[], emergentAxes: unknown[]) {
  return {
    status: "ready",
    report: {
      role: "teacher",
      topicTitle: "Justice",
      classReport: {
        students: [],
        unstated: [],
        axes,
        emergentAxes,
        overview: ["Overview line"],
      },
      engagementVisibility: { classReport: false, student: false },
      students: [],
    },
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function mountReport(axes: unknown[], emergentAxes: unknown[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL) => {
        const path = fetchPath(input);
        const responses: Record<string, unknown> = {
          "/api/me": { id: "teacher-1", name: "Teacher", isAdmin: false, emailVerified: true },
          "/api/activities/activity-1/report": reportBody(axes, emergentAxes),
        };
        if (!(path in responses)) throw new Error(`Unexpected request: ${path}`);
        return new Response(JSON.stringify(responses[path]), { headers: { "Content-Type": "application/json" } });
      }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/report/activity-1"] }),
    context: { queryClient: client },
  });
  await router.load();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

test.each(["zh-TW", "en", "es", "ja"] as const)(
  "report page separates preset and emergent value axes in %s",
  async (locale: Locale) => {
    setLocale(locale);
    await mountReport([presetAxis], [emergentAxis]);
    const preset = await screen.findByRole("region", { name: translate(locale, "report_preset_axes") });
    const emergent = await screen.findByRole("region", { name: translate(locale, "report_emergent_axes") });
    expect(within(preset).getByText(/Preset axis/)).toBeTruthy();
    expect(within(preset).queryByText(/Emergent axis/)).toBeNull();
    expect(within(emergent).getByText(/Emergent axis/)).toBeTruthy();
    expect(within(emergent).queryByText(/Preset axis/)).toBeNull();
  },
);

test("an open report without preset axes renders only the emergent section", async () => {
  setLocale("en");
  await mountReport([], [emergentAxis]);
  const emergent = await screen.findByRole("region", { name: translate("en", "report_emergent_axes") });
  expect(screen.queryByRole("region", { name: translate("en", "report_preset_axes") })).toBeNull();
  expect(within(emergent).getByText(/Emergent axis/)).toBeTruthy();
});
