import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { api } from "@/api";
import { LiveBoard } from "@/components/LiveBoard";
import { setLocale } from "@/i18n";

it("lets a teacher mute a signed-in activity guest through the live roster status", async () => {
  setLocale("en");
  const signedInGuest = { id: "u_guest", name: "Guest speaker", muteId: null, expiresAt: null, reason: null };
  const expiry = new Date("2099-01-01T18:00").toISOString();
  const active = { ...signedInGuest, muteId: "mute_1", expiresAt: expiry, reason: "Repeated interruptions" };
  const targets = vi.spyOn(api.classroom, "muteTargets").mockResolvedValue({ items: [signedInGuest] });
  const revoke = vi.spyOn(api.classroom, "revokeMute").mockImplementation(async (classroomId, id) => {
    targets.mockResolvedValue({ items: [signedInGuest] });
    return {
      id,
      classroomId,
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
  const create = vi.spyOn(api.classroom, "createMute").mockImplementation(async (classroomId, input) => {
    targets.mockResolvedValue({ items: [active] });
    return {
      ...input,
      id: "mute_1",
      classroomId,
      createdBy: "u_teacher",
      createdAt: new Date().toISOString(),
      revokedAt: null,
      revokedBy: null,
      status: "active",
    };
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  try {
    render(
      <QueryClientProvider client={client}>
        <LiveBoard
          classroomId="c_1"
          classroomName="Debate class"
          stale={false}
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
    const anonymousRow = screen.getByRole("rowheader", { name: /Anonymous speaker/ }).closest("tr");
    expect(anonymousRow?.textContent).toContain("—");
    expect(screen.queryByRole("button", { name: "Temporarily mute Anonymous speaker" })).toBeNull();
    fireEvent.click(action);
    expect(within(screen.getByRole("dialog")).getByText(/Debate class/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Mute until"), { target: { value: "2099-01-01T18:00" } });
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Repeated interruptions" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm mute" }));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith("c_1", {
        userId: "u_guest",
        expiresAt: new Date("2099-01-01T18:00").toISOString(),
        reason: "Repeated interruptions",
      }),
    );
    const state = await screen.findByRole("button", { name: "Manage mute for Guest speaker" });
    expect(state.textContent).toContain("Muted until");
    fireEvent.click(state);
    const dialog = screen.getByRole("alertdialog", { name: "Lift mute for Guest speaker" });
    expect(within(dialog).getByText(/Muted until/)).toBeTruthy();
    expect(within(dialog).getByText("Repeated interruptions")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Lift mute" }));
    await screen.findByRole("button", { name: "Temporarily mute Guest speaker" });
    expect(revoke).toHaveBeenCalledWith("c_1", "mute_1");
  } finally {
    revoke.mockRestore();
    targets.mockRestore();
    create.mockRestore();
    client.clear();
  }
});
