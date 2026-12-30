import type { ActivityLive, StudentLive } from "@socrates/contract";
import { cleanup, render, screen } from "@testing-library/react";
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
  idleTimeoutMinutes: 5,
  asOf: "2025-01-01T00:00:00Z",
  joinCode: null,
  joinUrl: null,
  status: "active",
  finishedAt: null,
  systemHealth: { kind: "healthy" },
  byokQuota: { kind: "unused" },
  students,
});

function beeOf(pass: "status" | "mode", id: string): SVGGElement {
  const node = document.querySelector(`[data-wall-dial="${pass}"] [data-wall-bee="${id}"]`);
  if (!(node instanceof SVGGElement)) throw new Error(`wall orb ${pass}/${id} not rendered`);
  return node;
}

function item(label: string, count: number): HTMLElement {
  return screen.getByRole("listitem", { name: `${label} ${count}` });
}

function summaryItem(heading: string): HTMLElement {
  const li = screen.getAllByRole("listitem").find((node) => node.getAttribute("aria-label") === heading);
  if (!li) throw new Error(`summary listitem ${heading} not rendered`);
  return li;
}

function expectCount(list: HTMLElement, label: string, count: number) {
  expect(list.textContent).toContain(`${label} ${count}`);
}

const STATUS_KEYS = ["silent", "active", "idle", "proposed", "concluded", "unknown"] as const;
const MODE_KEYS = ["probing", "challenging", "confirming", "thinking", "summarizing", "lookup"] as const;

beforeEach(() => setLocale("zh-TW"));
afterEach(cleanup);

test("the wall renders the status dial and the mode dial side by side around the class total", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("s1"),
        student("s2", { status: "active", mode: "probing" }),
        student("s3", { status: "active", mode: "probing" }),
        student("s4", { status: "idle", mode: "challenging" }),
        student("s5", { status: "concluded", mode: "summarizing" }),
        student("s6", { status: "unknown" }),
        student("s7", { status: "active", conclusionProposed: true, mode: "confirming" }),
      ])}
    />,
  );

  expect(screen.getByRole("heading", { name: zh("live_wall_title") })).toBeTruthy();
  expect(screen.getByRole("heading", { name: zh("live_wall_status_heading") })).toBeTruthy();
  expect(screen.getByRole("heading", { name: zh("live_wall_mode_heading") })).toBeTruthy();
  expect(item(zh("live_stat_total"), 7)).toBeTruthy();
  expect(
    screen
      .getAllByRole("listitem")
      .some((node) => node.getAttribute("aria-label")?.startsWith(zh("live_wall_undeclared")) ?? false),
  ).toBe(true);
  const statusList = summaryItem(zh("live_wall_status_heading"));
  const modeList = summaryItem(zh("live_wall_mode_heading"));
  const statusExpected: [string, number][] = [
    [zh("live_status_silent"), 1],
    [zh("live_status_active"), 2],
    [zh("live_status_idle"), 1],
    [zh("live_status_proposed"), 1],
    [zh("live_status_concluded"), 1],
    [zh("live_status_unknown"), 1],
  ];
  for (const [label, count] of statusExpected) {
    expectCount(statusList, label, count);
  }
  expectCount(modeList, zh("live_mode_probing"), 2);
  expectCount(modeList, zh("live_mode_challenging"), 1);
  expectCount(modeList, zh("live_mode_confirming"), 1);
  expectCount(modeList, zh("live_mode_summarizing"), 1);
  expectCount(modeList, zh("live_mode_thinking"), 0);
  expectCount(modeList, zh("live_mode_lookup"), 0);
  expect(document.querySelectorAll('[data-wall-dial="status"] [data-wall-bee]').length).toBe(7);
  expect(document.querySelectorAll('[data-wall-dial="mode"] [data-wall-bee]').length).toBe(7);
  expect(document.querySelectorAll('[data-wall-dial="status"]').length).toBe(1);
  expect(document.querySelectorAll('[data-wall-dial="mode"]').length).toBe(1);
});

test("each dial stages the same student at its own slot: status in the left comb, mode in the right comb", () => {
  render(<LiveHiveWall snapshot={snapshot([student("s1", { status: "active", mode: "probing" })])} />);
  const statusOrb = beeOf("status", "s1");
  const modeOrb = beeOf("mode", "s1");
  const statusSlot = statusOrb.style.getPropertyValue("--slot");
  const modeSlot = modeOrb.style.getPropertyValue("--slot");
  expect(statusSlot).toBeTruthy();
  expect(modeSlot).toBeTruthy();
  expect(statusSlot).not.toBe(modeSlot);
  expect(statusOrb.style.transform).toBe("var(--slot)");
  expect(modeOrb.style.transform).toBe("var(--slot)");
  expect(statusOrb.dataset.cell).toBe("active");
  expect(modeOrb.dataset.cell).toBe("probing");
  expect(modeOrb.dataset.mode).toBe("probing");
});

test("orbs retarget when the snapshot changes their status or mode, keeping DOM identity per dial", () => {
  const { rerender } = render(
    <LiveHiveWall snapshot={snapshot([student("s1", { status: "not_started", mode: "probing" })])} />,
  );
  const statusOrb = beeOf("status", "s1");
  const modeOrb = beeOf("mode", "s1");
  expect(statusOrb.dataset.cell).toBe("silent");
  expect(modeOrb.dataset.cell).toBe("probing");
  const beforeStatus = statusOrb.style.getPropertyValue("--slot");
  const beforeMode = modeOrb.style.getPropertyValue("--slot");

  rerender(
    <LiveHiveWall
      snapshot={snapshot([
        student("s1", {
          status: "concluded",
          concludedAt: "2025-01-01T00:00:05Z",
          conclusionProposed: true,
          mode: "summarizing",
          tone: "confused",
          flags: [{ id: "f1", type: "off_topic" }],
        }),
      ])}
    />,
  );
  expect(beeOf("status", "s1")).toBe(statusOrb);
  expect(beeOf("mode", "s1")).toBe(modeOrb);
  expect(statusOrb.dataset.cell).toBe("concluded");
  expect(modeOrb.dataset.cell).toBe("summarizing");
  expect(statusOrb.dataset.tone).toBe("confused");
  expect(statusOrb.dataset.flagged).toBe("true");
  expect(statusOrb.style.getPropertyValue("--slot")).not.toBe(beforeStatus);
  expect(modeOrb.style.getPropertyValue("--slot")).not.toBe(beforeMode);
});

test("a proposed conclusion owns a status cell of its own unless the student already concluded", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("s1", { status: "active", conclusionProposed: true }),
        student("s2", { status: "concluded", conclusionProposed: true }),
      ])}
    />,
  );
  expect(beeOf("status", "s1").dataset.cell).toBe("proposed");
  expect(beeOf("status", "s2").dataset.cell).toBe("concluded");
});

test("orb skin carries the student's tone and liveness", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("a", { status: "active", tone: "engaged" }),
        student("i", { status: "idle" }),
        student("c", { status: "concluded" }),
        student("n"),
        student("f", { status: "active", flags: [{ id: "f1", type: "off_topic" }], tone: "dismissive" }),
      ])}
    />,
  );
  expect(beeOf("status", "a").dataset.status).toBe("active");
  expect(beeOf("status", "a").dataset.tone).toBe("engaged");
  expect(beeOf("status", "i").dataset.status).toBe("idle");
  expect(beeOf("status", "c").dataset.status).toBe("concluded");
  expect(beeOf("status", "n").dataset.status).toBe("not_started");
  expect(beeOf("status", "n").dataset.tone).toBe("none");
  expect(beeOf("status", "f").dataset.flagged).toBe("true");
  expect(beeOf("status", "f").dataset.tone).toBe("dismissive");
});

test("orb flag severity carries severe and care emphasis across categories", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("off", { status: "active", flags: [{ id: "f1", type: "off_topic" }] }),
        student("prof", { status: "active", flags: [{ id: "f2", type: "profanity" }] }),
        student("severe", { status: "active", flags: [{ id: "f3", type: "harassment_hate" }] }),
        student("unsafe", { status: "active", flags: [{ id: "f4", type: "unsafe_content" }] }),
        student("care", { status: "active", flags: [{ id: "f5", type: "self_harm" }] }),
        student("mixed", {
          status: "active",
          flags: [
            { id: "f6", type: "off_topic" },
            { id: "f7", type: "self_harm" },
            { id: "f8", type: "harassment_hate" },
          ],
        }),
      ])}
    />,
  );
  expect(beeOf("status", "off").dataset.flagSeverity).toBe("standard");
  expect(beeOf("status", "prof").dataset.flagSeverity).toBe("standard");
  expect(beeOf("status", "severe").dataset.flagSeverity).toBe("severe");
  expect(beeOf("status", "unsafe").dataset.flagSeverity).toBe("severe");
  expect(beeOf("status", "care").dataset.flagSeverity).toBe("care");
  expect(beeOf("status", "mixed").dataset.flagSeverity).toBe("severe");
});

test("guests join both dials, and an empty class renders every count as zero", () => {
  const { rerender } = render(
    <LiveHiveWall snapshot={snapshot([student("g1", { kind: "guest", status: "active", mode: "probing" })])} />,
  );
  expect(beeOf("status", "g1").dataset.cell).toBe("active");
  expect(beeOf("mode", "g1").dataset.cell).toBe("probing");

  rerender(<LiveHiveWall snapshot={snapshot([])} />);
  expect(item(zh("live_stat_total"), 0)).toBeTruthy();
  const statusList = summaryItem(zh("live_wall_status_heading"));
  const modeList = summaryItem(zh("live_wall_mode_heading"));
  for (const key of STATUS_KEYS) {
    expectCount(statusList, zh(`live_status_${key}`), 0);
  }
  for (const key of MODE_KEYS) {
    expectCount(modeList, zh(`live_mode_${key}`), 0);
  }
  expect(item(zh("live_wall_undeclared"), 0)).toBeTruthy();
  expect(document.querySelectorAll("[data-wall-bee]").length).toBe(0);
});

test("every hex cell renders an inline lucide sigil icon", () => {
  render(<LiveHiveWall snapshot={snapshot([student("s1")])} />);
  const cells = [...document.querySelectorAll("[data-wall-cell]")];
  expect(cells.length).toBe(14);
  for (const cell of cells) {
    expect(cell.querySelector("svg.wall-sigil")).toBeTruthy();
  }
});
