import type { ActivityLive, StudentLive } from "@socrates/contract";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { LiveHiveWall } from "@/components/LiveHiveWall";
import { setLocale, translate } from "@/i18n";

const zh = (key: Parameters<typeof translate>[1]) => translate("zh-TW", key);

const student = (id: string, over: Partial<StudentLive> = {}): StudentLive => ({
  id,
  name: `學生${id}`,
  kind: "member",
  status: "not_started",
  rounds: null,
  lastActiveAt: null,
  concludedAt: null,
  conclusionProposed: false,
  flags: null,
  tone: null,
  mode: null,
  ...over,
});

const snapshot = (students: StudentLive[]): ActivityLive => ({
  activityId: "a1",
  asOf: "2025-01-01T00:00:00Z",
  status: "active",
  finishedAt: null,
  students,
});

function beeOf(id: string): SVGGElement {
  const node = document.querySelector(`[data-wall-bee="${id}"]`);
  if (!(node instanceof SVGGElement)) throw new Error(`wall orb ${id} not rendered`);
  return node;
}

function item(label: string, count: number): HTMLElement {
  return screen.getByRole("listitem", { name: `${label} ${count}` });
}

function toggle(view: "status" | "mode") {
  const name = view === "mode" ? zh("live_wall_view_mode") : zh("live_wall_view_status");
  act(() => {
    fireEvent.click(screen.getByRole("tab", { name }));
  });
}

const STATUS_KEYS = ["silent", "active", "idle", "proposed", "concluded", "unknown"] as const;
const MODE_KEYS = ["probing", "challenging", "confirming", "thinking", "summarizing", "lookup"] as const;

beforeEach(() => setLocale("zh-TW"));
afterEach(cleanup);

test("the wall opens on live status: six cells around the class total", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("s1"),
        student("s2", { status: "active" }),
        student("s3", { status: "active" }),
        student("s4", { status: "idle" }),
        student("s5", { status: "concluded" }),
        student("s6", { status: "unknown" }),
        student("s7", { status: "active", conclusionProposed: true, mode: "probing" }),
      ])}
    />,
  );

  expect(screen.getByRole("heading", { name: zh("live_wall_title") })).toBeTruthy();
  expect(item(zh("live_stat_total"), 7)).toBeTruthy();
  const expected: Record<(typeof STATUS_KEYS)[number], number> = {
    silent: 1,
    active: 2,
    idle: 1,
    proposed: 1,
    concluded: 1,
    unknown: 1,
  };
  for (const key of STATUS_KEYS) {
    expect(item(zh(`live_status_${key}`), expected[key])).toBeTruthy();
  }
  expect(document.querySelectorAll("[data-wall-bee]").length).toBe(7);
});

test("switching the view turns the six cells into Socratic modes and parks undeclared orbs in the centre", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("s1", { mode: "probing", status: "active" }),
        student("s2", { mode: "probing", status: "active" }),
        student("s3", { mode: "challenging", status: "active" }),
        student("s4", { mode: "thinking", status: "active" }),
        student("s5", { mode: "lookup", status: "active" }),
        student("s6"),
        student("s7"),
      ])}
    />,
  );
  expect(screen.queryByRole("listitem", { name: `${zh("live_wall_undeclared")} 2` })).toBeNull();

  toggle("mode");

  expect(screen.getByRole("tab", { name: zh("live_wall_view_mode") })).toHaveProperty("ariaSelected", "true");
  expect(item(zh("live_stat_total"), 7)).toBeTruthy();
  expect(item(zh("live_mode_probing"), 2)).toBeTruthy();
  expect(item(zh("live_mode_challenging"), 1)).toBeTruthy();
  expect(item(zh("live_mode_thinking"), 1)).toBeTruthy();
  expect(item(zh("live_mode_lookup"), 1)).toBeTruthy();
  expect(item(zh("live_mode_confirming"), 0)).toBeTruthy();
  expect(item(zh("live_mode_summarizing"), 0)).toBeTruthy();
  expect(item(zh("live_wall_undeclared"), 2)).toBeTruthy();

  expect(beeOf("s1").dataset.cell).toBe("probing");
  expect(beeOf("s3").dataset.cell).toBe("challenging");
  expect(beeOf("s6").dataset.cell).toBe("undeclared");
  expect(beeOf("s6").dataset.mode).toBe("undeclared");

  toggle("status");
  expect(item(zh("live_status_silent"), 2)).toBeTruthy();
  expect(screen.queryByRole("listitem", { name: `${zh("live_wall_undeclared")} 2` })).toBeNull();
});

test("orbs keep their DOM node and animate to the new cell when the view switches", () => {
  render(<LiveHiveWall snapshot={snapshot([student("s1", { status: "active", mode: "probing" })])} />);
  const orb = beeOf("s1");
  const statusTransform = orb.style.transform;
  expect(orb.dataset.cell).toBe("active");

  toggle("mode");

  const moved = beeOf("s1");
  expect(moved).toBe(orb);
  expect(moved.dataset.cell).toBe("probing");
  expect(moved.style.transform).not.toBe(statusTransform);
});

test("orbs retarget when the snapshot changes their status or mode, keeping DOM identity", () => {
  const { rerender } = render(
    <LiveHiveWall snapshot={snapshot([student("s1", { status: "not_started", mode: "probing" })])} />,
  );
  const orb = beeOf("s1");
  expect(orb.dataset.cell).toBe("silent");

  rerender(
    <LiveHiveWall
      snapshot={snapshot([
        student("s1", {
          status: "concluded",
          concludedAt: "2025-01-01T00:00:05Z",
          conclusionProposed: true,
          mode: "summarizing",
          tone: "confused",
          flags: [{ id: "f1", type: "coding" }],
        }),
      ])}
    />,
  );
  expect(beeOf("s1")).toBe(orb);
  expect(orb.dataset.cell).toBe("concluded");
  expect(orb.dataset.mode).toBe("summarizing");
  expect(orb.dataset.tone).toBe("confused");
  expect(orb.dataset.flagged).toBe("true");

  toggle("mode");
  expect(beeOf("s1")).toBe(orb);
  expect(orb.dataset.cell).toBe("summarizing");
});

test("a proposed conclusion owns a cell of its own unless the student already concluded", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("s1", { status: "active", conclusionProposed: true }),
        student("s2", { status: "concluded", conclusionProposed: true }),
      ])}
    />,
  );
  expect(beeOf("s1").dataset.cell).toBe("proposed");
  expect(beeOf("s2").dataset.cell).toBe("concluded");
});

test("orb skin carries the student's tone and liveness", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("a", { status: "active", tone: "engaged" }),
        student("i", { status: "idle" }),
        student("c", { status: "concluded" }),
        student("n"),
        student("f", { status: "active", flags: [{ id: "f1", type: "coding" }], tone: "dismissive" }),
      ])}
    />,
  );
  expect(beeOf("a").dataset.status).toBe("active");
  expect(beeOf("a").dataset.tone).toBe("engaged");
  expect(beeOf("i").dataset.status).toBe("idle");
  expect(beeOf("c").dataset.status).toBe("concluded");
  expect(beeOf("n").dataset.status).toBe("not_started");
  expect(beeOf("n").dataset.tone).toBe("none");
  expect(beeOf("f").dataset.flagged).toBe("true");
  expect(beeOf("f").dataset.tone).toBe("dismissive");
});

test("guests join the hive, and an empty class renders every count as zero in both views", () => {
  const { rerender } = render(
    <LiveHiveWall snapshot={snapshot([student("g1", { kind: "guest", status: "active" })])} />,
  );
  expect(beeOf("g1").dataset.cell).toBe("active");

  rerender(<LiveHiveWall snapshot={snapshot([])} />);
  expect(item(zh("live_stat_total"), 0)).toBeTruthy();
  for (const key of STATUS_KEYS) {
    expect(item(zh(`live_status_${key}`), 0)).toBeTruthy();
  }
  expect(document.querySelectorAll("[data-wall-bee]").length).toBe(0);

  toggle("mode");
  for (const key of MODE_KEYS) {
    expect(item(zh(`live_mode_${key}`), 0)).toBeTruthy();
  }
  expect(item(zh("live_wall_undeclared"), 0)).toBeTruthy();
});
