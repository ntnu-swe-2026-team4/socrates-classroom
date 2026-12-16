import type { ActivityLive, StudentLive } from "@socrates/contract";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { LiveHive } from "@/components/LiveHive";
import { dictionaries, setLocale } from "@/i18n";

const zh = dictionaries["zh-TW"];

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
  const node = document.querySelector(`[data-hive-bee="${id}"]`);
  if (!(node instanceof SVGGElement)) throw new Error(`hive bee ${id} not rendered`);
  return node;
}

const CELL_KEYS = ["silent", "active", "idle", "proposed", "concluded", "unknown"] as const;
const cellLabel = (key: (typeof CELL_KEYS)[number]) => zh[`live_status_${key}`];

beforeEach(() => setLocale("zh-TW"));
afterEach(cleanup);

test("renders one honeycomb cell per status plus the class total in the centre", () => {
  render(
    <LiveHive
      snapshot={snapshot([
        student("s1"),
        student("s2", { status: "active" }),
        student("s3", { status: "active" }),
        student("s4", { status: "idle" }),
        student("s5", { status: "concluded" }),
        student("s6", { status: "unknown" }),
        student("s7", { status: "active", conclusionProposed: true }),
      ])}
    />,
  );

  expect(screen.getByRole("heading", { name: zh.live_hive_title })).toBeTruthy();
  expect(screen.getByRole("listitem", { name: `${zh.live_stat_total} 7` })).toBeTruthy();
  const expected: Record<(typeof CELL_KEYS)[number], number> = {
    silent: 1,
    active: 2,
    idle: 1,
    proposed: 1,
    concluded: 1,
    unknown: 1,
  };
  for (const key of CELL_KEYS) {
    expect(screen.getByRole("listitem", { name: `${cellLabel(key)} ${expected[key]}` })).toBeTruthy();
  }
});

test("keeps each bee as the same DOM node and retargets it when its status changes", () => {
  const { rerender } = render(<LiveHive snapshot={snapshot([student("s1"), student("s2")])} />);
  const s1 = beeOf("s1");
  const before = s1.style.transform;
  expect(s1.dataset.cell).toBe("silent");

  rerender(
    <LiveHive
      snapshot={snapshot([
        student("s1", { status: "active", tone: "confused", flags: [{ id: "f1", type: "coding" }] }),
        student("s2", { status: "active", conclusionProposed: true }),
      ])}
    />,
  );

  const moved = beeOf("s1");
  expect(moved).toBe(s1);
  expect(moved.dataset.cell).toBe("active");
  expect(moved.dataset.tone).toBe("confused");
  expect(moved.dataset.flagged).toBe("true");
  expect(moved.style.transform).not.toBe(before);
  expect(beeOf("s2").dataset.cell).toBe("proposed");
});

test("a concluded student lands in the concluded cell even if a proposal is still outstanding", () => {
  render(<LiveHive snapshot={snapshot([student("s1", { status: "concluded", conclusionProposed: true })])} />);
  expect(beeOf("s1").dataset.cell).toBe("concluded");
});

test("guests are bees too, and an empty class renders all zero counts", () => {
  const { rerender } = render(<LiveHive snapshot={snapshot([student("g1", { kind: "guest", status: "active" })])} />);
  expect(beeOf("g1").dataset.cell).toBe("active");

  rerender(<LiveHive snapshot={snapshot([])} />);
  expect(screen.getByRole("listitem", { name: `${zh.live_stat_total} 0` })).toBeTruthy();
  for (const key of CELL_KEYS) {
    expect(screen.getByRole("listitem", { name: `${cellLabel(key)} 0` })).toBeTruthy();
  }
  expect(document.querySelectorAll("[data-hive-bee]").length).toBe(0);
});

test("each student keeps a separate hover target even when a cell fills or students are flagged", () => {
  function bounds(id: string) {
    const bee = beeOf(id);
    const [x, y] = bee.style.transform.match(/-?[\d.]+(?=px)/g) ?? [];
    const outer = bee.querySelector("circle");
    if (!outer || !x || !y) throw new Error(`Missing bee geometry for ${id}`);
    return {
      x: Number(x),
      y: Number(y),
      radius: Number(outer.getAttribute("r")) + Number(outer.getAttribute("stroke-width")) / 2,
    };
  }
  const { rerender } = render(<LiveHive snapshot={snapshot([])} />);
  for (const count of [8, 218]) {
    const students = Array.from({ length: count }, (_, i) =>
      student(String(i).padStart(3, "0"), { flags: count === 8 ? [{ id: "f", type: "coding" }] : [] }),
    );
    rerender(<LiveHive snapshot={snapshot(students)} />);
    const center = bounds("000");
    const neighbor = bounds("001");
    expect(center.radius + neighbor.radius).toBeLessThan(Math.hypot(center.x - neighbor.x, center.y - neighbor.y));
  }
});
