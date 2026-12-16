import type { ActivityLive, StudentLive } from "@socrates/contract";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { LiveHiveWall } from "@/components/LiveHiveWall";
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
  const node = document.querySelector(`[data-wall-bee="${id}"]`);
  if (!(node instanceof SVGGElement)) throw new Error(`wall bee ${id} not rendered`);
  return node;
}

beforeEach(() => setLocale("zh-TW"));
afterEach(cleanup);

test("renders six mode cells around a centre total, counting declared modes", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("s1", { mode: "probing" }),
        student("s2", { mode: "probing" }),
        student("s3", { mode: "challenging" }),
        student("s4", { mode: "thinking" }),
        student("s5", { mode: "lookup" }),
        student("s6"),
        student("s7"),
      ])}
    />,
  );

  expect(screen.getByRole("heading", { name: zh.live_wall_title })).toBeTruthy();
  expect(screen.getByRole("listitem", { name: `${zh.live_wall_undeclared} 2` })).toBeTruthy();
  expect(screen.getByRole("listitem", { name: `${zh.live_mode_probing} 2` })).toBeTruthy();
  expect(screen.getByRole("listitem", { name: `${zh.live_mode_challenging} 1` })).toBeTruthy();
  expect(screen.getByRole("listitem", { name: `${zh.live_mode_thinking} 1` })).toBeTruthy();
  expect(screen.getByRole("listitem", { name: `${zh.live_mode_lookup} 1` })).toBeTruthy();
  expect(screen.getByRole("listitem", { name: `${zh.live_mode_confirming} 0` })).toBeTruthy();
  expect(screen.getByRole("listitem", { name: `${zh.live_mode_summarizing} 0` })).toBeTruthy();
});

test("bees retarget when their declared mode changes, keeping DOM identity", () => {
  const { rerender } = render(<LiveHiveWall snapshot={snapshot([student("s1", { mode: "probing" })])} />);
  const bee = beeOf("s1");
  expect(bee.dataset.mode).toBe("probing");

  rerender(
    <LiveHiveWall
      snapshot={snapshot([
        student("s1", { mode: "summarizing", status: "concluded", concludedAt: "2025-01-01T00:00:05Z" }),
      ])}
    />,
  );
  const moved = beeOf("s1");
  expect(moved).toBe(bee);
  expect(moved.dataset.mode).toBe("summarizing");
  expect(moved.dataset.status).toBe("concluded");
});

test("bee skin reflects live status: active pulses, idle dims, concluded rings, silent hollow", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("a", { status: "active", mode: "probing" }),
        student("i", { status: "idle", mode: "probing" }),
        student("c", { status: "concluded", mode: "probing" }),
        student("n", { status: "not_started" }),
        student("f", { status: "active", flags: [{ id: "f1", type: "coding" }], tone: "confused", mode: "probing" }),
      ])}
    />,
  );
  expect(beeOf("a").dataset.status).toBe("active");
  expect(beeOf("i").dataset.status).toBe("idle");
  expect(beeOf("c").dataset.status).toBe("concluded");
  expect(beeOf("n").dataset.status).toBe("not_started");
  expect(beeOf("f").dataset.flagged).toBe("true");
  expect(beeOf("f").dataset.tone).toBe("confused");
});

test("concluded students have a ring distinct from the flag even with reduced motion", () => {
  render(
    <LiveHiveWall
      snapshot={snapshot([
        student("completed", { status: "concluded", mode: "thinking" }),
        student("both", { status: "concluded", mode: "thinking", flags: [{ id: "f", type: "coding" }] }),
      ])}
    />,
  );
  const settled = beeOf("completed").querySelectorAll("circle");
  const flagged = beeOf("both").querySelectorAll("circle");
  expect(settled).toHaveLength(2);
  expect(flagged).toHaveLength(3);
  expect(beeOf("both").querySelectorAll("circle[stroke-dasharray]")).toHaveLength(1);
});

test("the undeclared group stays clear of the central total and all six mode counts", () => {
  render(<LiveHiveWall snapshot={snapshot([student("quiet"), student("s", { mode: "thinking" })])} />);
  expect(document.querySelectorAll("[data-wall-cell] text")).toHaveLength(16);
  const zone = document.querySelector('[data-wall-cell="undeclared"]');
  const position = zone?.getAttribute("transform");
  expect(position).toContain("translate(");
  const y = Number(position?.match(/translate\(0[ ,]+([\d.]+)\)/)?.[1]);
  expect(214).toBeLessThan(y - 28);
});

test("dense mode and undeclared groups keep separate targets, including combined rings", () => {
  const { rerender } = render(<LiveHiveWall snapshot={snapshot([])} />);
  for (const count of [8, 218]) {
    const members = Array.from({ length: count }, (_, i) =>
      student(String(i).padStart(3, "0"), {
        mode: count === 8 ? "probing" : null,
        status: "concluded",
        flags: [{ id: "f", type: "coding" }],
      }),
    );
    rerender(<LiveHiveWall snapshot={snapshot(members)} />);
    const limits = (id: string) => {
      const bee = beeOf(id);
      const [x, y] = bee.style.transform.match(/-?[\d.]+(?=px)/g) ?? [];
      const radii = Array.from(
        bee.querySelectorAll("circle"),
        (c) => Number(c.getAttribute("r")) + Number(c.getAttribute("stroke-width")) / 2,
      );
      return { x: Number(x), y: Number(y), r: Math.max(...radii) };
    };
    const a = limits("000");
    const b = limits("001");
    expect(a.r + b.r).toBeLessThan(Math.hypot(a.x - b.x, a.y - b.y));
  }
});
