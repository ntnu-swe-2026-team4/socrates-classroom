import type { ReactNode } from "react";
import { reportOptions } from "@/api/queries";
import type { ReportStatusResponse, User } from "@socrates/contract";
import { meQueryOptions, preferencesQueryOptions } from "@/api/me";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { AppShell } from "@/components/AppShell";
import { setLocale } from "@/i18n";

const calls = vi.hoisted(() => ({
  logout: vi.fn().mockResolvedValue(undefined),
  navigate: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/api/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/api/client")>();
  const meProxy = new Proxy(real.client.me, {
    get(target, prop) {
      if (prop === "get") return vi.fn().mockResolvedValue({ id: "teacher-1", isAdmin: false, name: "Teacher" });
      return Reflect.get(target, prop);
    },
  });
  const clientProxy = new Proxy(real.client, {
    get(target, prop) {
      if (prop === "me") return meProxy;
      return Reflect.get(target, prop);
    },
  });
  return { ...real, client: clientProxy };
});
vi.mock("@/api/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/session")>()),
  logout: calls.logout,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  useNavigate: () => calls.navigate,
  useRouterState: ({ select }: { select: (state: { location: { pathname: string } }) => unknown }) =>
    select({ location: { pathname: "/report/activity-1" } }),
}));
afterEach(() => {
  cleanup();
  localStorage.clear();
});

test("S01: successful logout removes private reports from the shared client", async () => {
  localStorage.clear();
  setLocale("en");
  calls.navigate.mockClear();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  const teacher: User = { id: "teacher-1", isAdmin: false, name: "Teacher", emailVerified: true, isAnonymous: false };
  client.setQueryData(meQueryOptions.queryKey, teacher);
  client.setQueryData(preferencesQueryOptions(teacher.id).queryKey, { dialogueGuidance: "multiplist" });
  const none = { level: 0 as const, turns: [], evidence: "" };
  const reportSeed: ReportStatusResponse = {
    status: "ready",
    report: {
      role: "student",
      topicTitle: "Topic",
      participantName: "Student",
      pseudonym: "學生1",
      analysis: null,
      indicators: { c1: none, c2: none, s1: none, s2: none, a1: none, a2: none },
      engagement: { visibility: "hidden" },
      violations: [],
      positions: [],
    },
  };
  client.setQueryData(reportOptions("activity-1", "en").queryKey, reportSeed);
  try {
    render(
      <QueryClientProvider client={client}>
        <AppShell>
          <p>Report page</p>
        </AppShell>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Teacher", expanded: false }));
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(calls.navigate).toHaveBeenCalled());
    expect(client.getQueryData(reportOptions("activity-1", "en").queryKey)).toBeUndefined();
  } finally {
    cleanup();
    client.clear();
  }
});
