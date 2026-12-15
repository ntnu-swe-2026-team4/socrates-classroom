import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LiveBoard } from "@/components/LiveBoard";
import { ClassroomMuteStatus } from "@/components/ClassroomMuteStatus";
import { setLocale } from "@/i18n";

const mocks = vi.hoisted(() => ({
  targets: vi.fn(),
  create: vi.fn(),
  revoke: vi.fn(),
}));

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  client: { mutes: mocks, activity: { selfMute: vi.fn() } },
}));

it("lets a teacher mute a signed-in activity guest through the live roster status", async () => {
  setLocale("en");
  const signedInGuest = { id: "u_guest", name: "Guest speaker", muteId: null, expiresAt: null, reason: null };
  const expiry = new Date("2099-01-01T18:00").toISOString();
  const active = { ...signedInGuest, muteId: "mute_1", expiresAt: expiry, reason: "Repeated interruptions" };
  const { targets, revoke, create } = mocks;
  targets.mockResolvedValue({ items: [signedInGuest] });
  revoke.mockImplementation(async ({ id, muteId }: { id: string; muteId: string }) => {
    targets.mockResolvedValue({ items: [signedInGuest] });
    return {
      id: muteId,
      classroomId: id,
      userId: signedInGuest.id,
      expiresAt: expiry,
      reason: "Repeated interruptions",
      createdBy: "u_teacher",
      createdAt: "2099-01-01T12:00:00Z",
      revokedBy: "u_teacher",
      revokedAt: "2099-01-01T16:00:00Z",
      status: "revoked",
    };
  });
  create.mockImplementation(
    async ({ id, ...input }: { id: string; userId: string; expiresAt: string; reason: string }) => {
      targets.mockResolvedValue({ items: [active] });
      return {
        ...input,
        id: "mute_1",
        classroomId: id,
        createdBy: "u_teacher",
        createdAt: new Date().toISOString(),
        revokedAt: null,
        revokedBy: null,
        status: "active",
      };
    },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  try {
    render(
      <QueryClientProvider client={client}>
        <LiveBoard
          classroomId="c_1"
          classroomName="Debate class"
          sync="current"
          retrying={false}
          onRetry={() => {}}
          teacher
          snapshot={{
            activityId: "a_1",
            status: "active",
            finishedAt: null,
            asOf: "2099-01-01T12:00:00Z",
            students: [
              {
                id: "p_guest",
                muteUserId: "u_guest",
                name: "Guest speaker",
                kind: "guest",
                status: "not_started",
                rounds: 0,
                lastActiveAt: null,
                concludedAt: null,
                conclusionProposed: false,
                flags: [],
                tone: null,
              },
              {
                id: "p_anonymous",
                name: "Anonymous speaker",
                kind: "guest",
                status: "not_started",
                rounds: 0,
                lastActiveAt: null,
                concludedAt: null,
                conclusionProposed: false,
                flags: [],
                tone: null,
              },
            ],
          }}
        />
      </QueryClientProvider>,
    );
    const action = await screen.findByRole("button", { name: "Temporarily mute Guest speaker" });
    expect(screen.getByRole("button", { name: "Ban Guest speaker from this classroom" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ban Anonymous speaker from this classroom" })).toBeNull();
    const anonymousRow = screen.getByRole("rowheader", { name: /Anonymous speaker/ }).closest("tr");
    expect(anonymousRow?.textContent).toContain("—");
    expect(screen.queryByRole("button", { name: "Temporarily mute Anonymous speaker" })).toBeNull();
    fireEvent.click(action);
    expect(within(screen.getByRole("dialog")).getByText(/Debate class/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Mute until"), { target: { value: "2099-01-01T18:00" } });
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Repeated interruptions" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm mute" }));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        id: "c_1",
        userId: "u_guest",
        expiresAt: new Date("2099-01-01T18:00").toISOString(),
        reason: "Repeated interruptions",
      }),
    );
    const state = await screen.findByRole("button", { name: /^Muted until .+ · Manage mute for Guest speaker$/ });
    expect(state.textContent).toContain("Muted until");
    expect(state.getAttribute("aria-label")).toBe(`${state.textContent} · Manage mute for Guest speaker`);
    fireEvent.click(state);
    const dialog = screen.getByRole("alertdialog", { name: "Lift mute for Guest speaker" });
    expect(within(dialog).getByText(/Muted until/)).toBeTruthy();
    expect(within(dialog).getByText("Repeated interruptions")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Lift mute" }));
    await screen.findByRole("button", { name: "Temporarily mute Guest speaker" });
    expect(revoke).toHaveBeenCalledWith({ id: "c_1", muteId: "mute_1" });
  } finally {
    revoke.mockReset();
    targets.mockReset();
    create.mockReset();
    client.clear();
  }
});

it("#572: changing the target account discards a pending ban reason, even when the names match", () => {
  setLocale("en");
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const renderAccount = (id: string) => (
    <QueryClientProvider client={client}>
      <ClassroomMuteStatus
        classroomId="c1"
        classroomName="Seminar"
        name="Jo"
        target={{ id, muteId: null, expiresAt: null, reason: null }}
      />
    </QueryClientProvider>
  );
  try {
    const { rerender } = render(renderAccount("account-1"));
    fireEvent.click(screen.getByRole("button", { name: "Ban Jo from this classroom" }));
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Account-specific reason" } });
    rerender(renderAccount("account-2"));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ban Jo from this classroom" }));
    expect(screen.getByDisplayValue("")).toBeTruthy();
    expect(screen.queryByDisplayValue("Account-specific reason")).toBeNull();
  } finally {
    client.clear();
  }
});
