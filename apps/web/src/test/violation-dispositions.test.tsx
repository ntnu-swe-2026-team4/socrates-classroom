import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ActivityLive, ClassroomDispositionRecord } from "@socrates/contract";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClassroomDispositionPanel } from "@/components/ClassroomDispositionPanel";
import { DispositionControl } from "@/components/DispositionControl";
import { DispositionRecordList } from "@/components/DispositionHistory";
import { LiveBoard } from "@/components/LiveBoard";
import { setLocale } from "@/i18n";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  revoke: vi.fn(),
  targets: vi.fn(),
  list: vi.fn(),
}));

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  client: { dispositions: mocks },
}));

const EXPIRY = "2099-01-01T18:00:00.000Z";
const CREATED = "2099-01-01T12:00:00.000Z";

function renderWithClient(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { client, ...render(<QueryClientProvider client={client}>{node}</QueryClientProvider>) };
}

function disposition(overrides: Partial<ClassroomDispositionRecord> = {}): ClassroomDispositionRecord {
  return {
    id: "m1",
    classroomId: "c1",
    userId: "u1",
    actorId: "t1",
    action: "mute",
    reason: "Repeated interruptions",
    createdAt: CREATED,
    expiresAt: EXPIRY,
    revokedAt: null,
    revokedBy: null,
    status: "active",
    userName: "Learner",
    actorName: "Teacher",
    revokedByName: null,
    ...overrides,
  };
}

function liveSnapshot(students: ActivityLive["students"]): ActivityLive {
  return {
    activityId: "a1",
    asOf: "2099-01-01T12:05:00.000Z",
    status: "active",
    finishedAt: null,
    systemHealth: { kind: "healthy" },
    byokQuota: { kind: "unused" },
    students,
  };
}

beforeEach(() => {
  setLocale("en");
  mocks.create.mockReset();
  mocks.revoke.mockReset();
  mocks.targets.mockReset();
  mocks.list.mockReset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("DispositionControl", () => {
  it("creates a temporary classroom mute with a reason and expiry", async () => {
    mocks.create.mockResolvedValue({ ...disposition(), classroomId: "c1" });
    const onChanged = vi.fn();
    renderWithClient(
      <DispositionControl
        classroomId="c1"
        classroomName="Debate class"
        name="Learner"
        userId="u1"
        restriction={null}
        onChanged={onChanged}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Temporarily mute Learner" }));
    expect(within(screen.getByRole("dialog")).getByText(/Debate class/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Mute until"), { target: { value: "2099-01-01T18:00" } });
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Repeated interruptions" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm mute" }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith({
        id: "c1",
        userId: "u1",
        action: "mute",
        reason: "Repeated interruptions",
        expiresAt: new Date("2099-01-01T18:00").toISOString(),
      }),
    );
    expect(onChanged).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("creates a classroom ban without an expiry and lifts an active restriction", async () => {
    mocks.create.mockResolvedValue(disposition({ action: "ban", expiresAt: null }));
    mocks.revoke.mockResolvedValue(
      disposition({ status: "revoked", revokedAt: "2099-01-01T17:00:00.000Z", revokedBy: "t1" }),
    );
    const { rerender } = renderWithClient(
      <DispositionControl
        classroomId="c1"
        classroomName="Debate class"
        name="Learner"
        userId="u1"
        restriction={null}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ban Learner from this classroom" }));
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Repeated abuse" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm ban" }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith({
        id: "c1",
        userId: "u1",
        action: "ban",
        reason: "Repeated abuse",
      }),
    );
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <DispositionControl
          classroomId="c1"
          classroomName="Debate class"
          name="Learner"
          userId="u1"
          restriction={{
            id: "b1",
            action: "ban",
            reason: "Repeated abuse",
            createdAt: CREATED,
            expiresAt: null,
          }}
        />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Banned · Manage restriction for Learner/ }));
    const dialog = screen.getByRole("alertdialog", { name: "Lift restriction for Learner" });
    expect(within(dialog).getByText("Repeated abuse")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Lift restriction" }));
    await waitFor(() => expect(mocks.revoke).toHaveBeenCalledWith({ id: "c1", dispositionId: "b1" }));
  });

  it("surfaces an active-restriction conflict from the server", async () => {
    const { ApiError } = await import("@/api");
    mocks.create.mockRejectedValue(new ApiError("conflict", "conflict"));
    renderWithClient(
      <DispositionControl
        classroomId="c1"
        classroomName="Debate class"
        name="Learner"
        userId="u1"
        restriction={null}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ban Learner from this classroom" }));
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Second restriction" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm ban" }));
    expect((await screen.findByRole("alert")).textContent).toBe("This account already has an active restriction.");
  });
});

describe("disposition visibility", () => {
  it("shows a live restriction status in the teacher roster and only offers controls for accounts", () => {
    renderWithClient(
      <LiveBoard
        snapshot={liveSnapshot([
          {
            id: "p1",
            userId: "u1",
            name: "Learner",
            kind: "member",
            status: "active",
            rounds: 2,
            lastActiveAt: "2099-01-01T12:04:00.000Z",
            concludedAt: null,
            conclusionProposed: false,
            flags: [],
            tone: null,
            mode: null,
            restriction: {
              id: "m1",
              action: "mute",
              reason: "Repeated interruptions",
              createdAt: CREATED,
              expiresAt: EXPIRY,
            },
          },
          {
            id: "p2",
            name: "Anonymous speaker",
            kind: "guest",
            status: "not_started",
            rounds: 0,
            lastActiveAt: null,
            concludedAt: null,
            conclusionProposed: false,
            flags: [],
            tone: null,
            mode: null,
          },
        ])}
        sync="current"
        retrying={false}
        onRetry={() => undefined}
        activityId="a1"
        classroomId="c1"
        classroomName="Debate class"
      />,
    );
    expect(screen.getByRole("button", { name: /Muted until .+ · Manage restriction for Learner/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Manage restriction for Anonymous speaker/ })).toBeNull();
    const anonymousRow = screen.getByRole("rowheader", { name: /Anonymous speaker/ }).closest("tr");
    expect(anonymousRow?.textContent).toContain("—");
  });

  it("renders disposition audit entries with actor, expiry, status, and reason", () => {
    render(
      <DispositionRecordList
        records={[
          disposition(),
          disposition({
            id: "b1",
            action: "ban",
            reason: "Repeated abuse",
            expiresAt: null,
            status: "revoked",
            revokedAt: "2099-01-01T17:00:00.000Z",
            revokedBy: "t2",
            revokedByName: "Admin",
          }),
        ]}
      />,
    );
    expect(screen.getByText(/Learner · Mute · Active/)).toBeTruthy();
    expect(screen.getByText("Repeated interruptions")).toBeTruthy();
    expect(screen.getByText(/Learner · Ban · Revoked/)).toBeTruthy();
    expect(screen.getByText("Repeated abuse")).toBeTruthy();
    expect(screen.getByText(/Lifted by Admin/)).toBeTruthy();
  });
});

describe("ClassroomDispositionPanel", () => {
  it("lists classroom targets with controls and shows the audit log", async () => {
    mocks.targets.mockResolvedValue({
      classroomName: "Debate class",
      items: [{ userId: "u1", name: "Learner", restriction: null }],
    });
    mocks.list.mockResolvedValue({ items: [disposition()], nextCursor: null });
    renderWithClient(<ClassroomDispositionPanel classroomId="c1" />);
    expect(await screen.findByRole("button", { name: "Temporarily mute Learner" })).toBeTruthy();
    expect(await screen.findByText("Repeated interruptions")).toBeTruthy();
    expect(screen.getByText(/Learner · Mute · Active/)).toBeTruthy();
  });
});
