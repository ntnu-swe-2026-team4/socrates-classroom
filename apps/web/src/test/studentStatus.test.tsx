import type { ActivitySelfStatus } from "@socrates/contract";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { StudentStatusBadge } from "@/components/StudentStatusBadge";
import { setLocale } from "@/i18n";
import { studentStatusBucketOfSelf, studentStatusWithConclusion } from "@/lib/studentStatus";

const statusOf = (over: Partial<ActivitySelfStatus> = {}): ActivitySelfStatus => ({
  participantId: "p1",
  status: "not_started",
  conclusionProposed: false,
  rounds: 0,
  lastActiveAt: null,
  concludedAt: null,
  idleTimeoutMinutes: 5,
  finishedAt: null,
  ...over,
});

beforeEach(() => setLocale("en"));
afterEach(cleanup);

test("renders the system status label inside a polite live region with a legend", () => {
  render(<StudentStatusBadge status={statusOf({ status: "idle", idleTimeoutMinutes: 12 })} />);
  const badge = screen.getByRole("status");
  expect(badge.textContent).toContain("Your status");
  expect(badge.textContent).toContain("Idle");
  expect(badge.getAttribute("aria-live")).toBe("polite");
  expect(badge.getAttribute("title")).toBe("Has spoken, but not in the last 12 minutes.");
});

test("covers every system status and lets proposal, conclusion, and activity finish take priority", () => {
  const { rerender } = render(<StudentStatusBadge status={statusOf()} />);
  expect(screen.getByRole("status").textContent).toContain("Not started");
  rerender(<StudentStatusBadge status={statusOf({ status: "active", rounds: 2 })} />);
  expect(screen.getByRole("status").textContent).toContain("Recently active");
  rerender(<StudentStatusBadge status={statusOf({ status: "active", rounds: 2, conclusionProposed: true })} />);
  expect(screen.getByRole("status").textContent).toContain("Proposed to end");
  rerender(<StudentStatusBadge status={statusOf({ status: "concluded", concludedAt: "2026-01-01T00:00:00.000Z" })} />);
  expect(screen.getByRole("status").textContent).toContain("Ended");
  rerender(<StudentStatusBadge status={statusOf({ status: "unknown", rounds: null })} />);
  expect(screen.getByRole("status").textContent).toContain("Syncing");
  rerender(
    <StudentStatusBadge status={statusOf({ status: "active", rounds: 2, finishedAt: "2026-01-01T01:00:00.000Z" })} />,
  );
  expect(screen.getByRole("status").textContent).toContain("Ended");
});

test("studentStatusWithConclusion shows a local proposal or conclusion before the server poll catches up", () => {
  const active = statusOf({ status: "active", rounds: 1 });
  expect(studentStatusBucketOfSelf(active)).toBe("active");
  expect(studentStatusBucketOfSelf(studentStatusWithConclusion(active, "proposed"))).toBe("proposed");
  expect(studentStatusBucketOfSelf(studentStatusWithConclusion(active, "concluded"))).toBe("concluded");
  expect(studentStatusWithConclusion(statusOf({ finishedAt: "2026-01-01T01:00:00.000Z" }), "proposed")).toMatchObject({
    finishedAt: "2026-01-01T01:00:00.000Z",
    conclusionProposed: false,
  });
});
