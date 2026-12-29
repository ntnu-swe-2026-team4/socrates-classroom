import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { StanceConstellation } from "@/components/StanceConstellation";
import { readFileSync } from "node:fs";
import { setLocale, type MessageKey } from "@/i18n";
import type { StanceAxis } from "@/lib/stance";

const catalog = JSON.parse(readFileSync("messages/zh-TW.json", "utf8")) satisfies { [K in MessageKey]: string };
const zh = (key: MessageKey) => catalog[key];

const axis = (name: string, positions: Record<string, number>): StanceAxis => ({
  name,
  low: `${name}低`,
  high: `${name}高`,
  why: "",
  positions: Object.entries(positions).map(([id, at]) => ({
    id,
    at,
    turns: [1],
    view: `${id}對${name}的想法`,
    end: at < 50 ? "low" : at > 50 ? "high" : "middle",
  })),
});

const axes = [
  axis("後果", { 學生1: 0, 學生2: 10, 學生3: 90, 學生4: 100, 學生5: 50 }),
  axis("手段", { 學生1: 0, 學生2: 0, 學生3: 100, 學生4: 100 }),
  axis("責任", { 學生1: 25, 學生2: 25, 學生3: 75, 學生4: 75 }),
];

function stage(): SVGSVGElement {
  const node = document.querySelector("[data-stance-stage]");
  if (!(node instanceof SVGSVGElement)) throw new Error("stance stage not rendered as an SVG");
  return node;
}

const points = () => [...document.querySelectorAll("[data-stance-point]")];

function pointOf(id: string): SVGGElement {
  const node = document.querySelector(`[data-stance-point="${id}"]`);
  if (!(node instanceof SVGGElement)) throw new Error(`stance point ${id} not rendered`);
  return node;
}

beforeEach(() => setLocale("zh-TW"));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("wraps a long stance into the available space without shortening a wider vertical label", () => {
  const low = "優先保障每個人自由選擇的權利";
  const high = "優先考量整體社會的長期利益";
  render(
    <StanceConstellation
      axes={[
        { ...axis("後果", { 學生1: 50 }), low, high },
        { ...axis("手段", { 學生1: 50 }), low, high },
      ]}
    />,
  );
  const ends = [...stage().querySelectorAll("[data-stance-end]")];
  expect(ends).toHaveLength(4);
  for (const end of ends) {
    const full = end.querySelector("title")?.textContent;
    expect([low, high]).toContain(full);
    const lines = end.querySelectorAll("tspan");
    expect([...lines].map((line) => line.textContent).join("")).toBe(full);
    if (end.getAttribute("data-stance-end") === "手段") expect(lines).toHaveLength(1);
    else expect(lines.length).toBeGreaterThan(1);
  }
});

test("an overlong endpoint keeps whole graphemes and a visible ellipsis while its card keeps the original", () => {
  const low = "👩‍🏫".repeat(40);
  render(<StanceConstellation axes={[{ ...axis("教育", { 學生1: 50 }), low }]} />);
  const end = stage().querySelector("[data-stance-end]");
  const visible = [...(end?.querySelectorAll("tspan") ?? [])].map((line) => line.textContent).join("");
  expect(visible).toMatch(/^(?:👩‍🏫)+…$/u);
  expect(end?.querySelector("title")?.textContent).toBe(low);
  expect(screen.getByRole("button", { name: /教育/ }).textContent).toContain(low);
});

test("rotating three axes keeps long labels on one line with the full stance in the title", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  const low = "優先保障每個人自由選擇的權利".repeat(3);
  render(<StanceConstellation axes={axes.map((entry) => ({ ...entry, low }))} />);
  fireEvent.click(screen.getByRole("button", { name: /責任/ }));
  fireEvent.keyDown(stage(), { key: "ArrowRight" });
  const ends = [...stage().querySelectorAll("[data-stance-end]")];
  expect(ends).toHaveLength(6);
  for (const end of ends.filter((end) => end.querySelector("title")?.textContent === low)) {
    expect(end.querySelectorAll("tspan")).toHaveLength(1);
    expect(end.querySelector("tspan")?.textContent).toMatch(/…$/);
  }
});

test("on a single axis student names point away from the line, including students sharing a position", () => {
  render(<StanceConstellation axes={[axis("後果", { 學生1: 10, 學生2: 50, 學生3: 50 })]} />);
  const nameY = (id: string) => Number(pointOf(id).querySelector("text")?.getAttribute("y"));
  expect(nameY("學生1")).toBeLessThan(0);
  expect(nameY("學生2")).toBeLessThan(0);
  expect(nameY("學生3")).toBeGreaterThan(0);
});

test("opens on the first two axes with every student who sits on one of them", () => {
  render(<StanceConstellation axes={axes} />);
  expect(stage().dataset.stanceStage).toBe("2");
  expect(points()).toHaveLength(5);
  expect(screen.getByRole("button", { name: /後果/ }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: /責任/ }).getAttribute("aria-pressed")).toBe("false");
});

test("groups students from the report positions and leaves out those missing an axis", () => {
  render(<StanceConstellation axes={axes} />);
  expect(pointOf("學生1").dataset.stanceCluster).toBe("0");
  expect(pointOf("學生2").dataset.stanceCluster).toBe("0");
  expect(pointOf("學生3").dataset.stanceCluster).toBe("1");
  expect(pointOf("學生5").dataset.stanceCluster).toBe("");
  const groups = document.querySelectorAll("[data-stance-group]");
  expect(groups).toHaveLength(2);
  const first = groups[0];
  if (!(first instanceof HTMLElement)) throw new Error("first stance group is not an element");
  expect(within(first).getByText("學生1、學生2")).toBeTruthy();
  expect(screen.getByText(zh("stance_partial_note"))).toBeTruthy();
});

test("unfolds from nothing to a line, a plane and a cube as axes are picked", () => {
  render(<StanceConstellation axes={axes} />);
  fireEvent.click(screen.getByRole("button", { name: /後果/ }));
  fireEvent.click(screen.getByRole("button", { name: /手段/ }));
  expect(stage().dataset.stanceStage).toBe("0");
  expect(screen.getByText(zh("stance_empty"))).toBeTruthy();
  expect(points()).toHaveLength(5);

  fireEvent.click(screen.getByRole("button", { name: /手段/ }));
  expect(stage().dataset.stanceStage).toBe("1");
  expect(points()).toHaveLength(4);

  fireEvent.click(screen.getByRole("button", { name: /後果/ }));
  fireEvent.click(screen.getByRole("button", { name: /責任/ }));
  expect(stage().dataset.stanceStage).toBe("3");
  expect(stage().getAttribute("tabindex")).toBe("0");
  expect(screen.getByRole("button", { name: zh("stance_reset_view") })).toBeTruthy();
});

test("turning off grouping removes the group cards", () => {
  render(<StanceConstellation axes={axes} />);
  fireEvent.click(screen.getByRole("tab", { name: zh("stance_cluster_off") }));
  expect(document.querySelectorAll("[data-stance-group]")).toHaveLength(0);
  expect(pointOf("學生1").dataset.stanceCluster).toBe("");
});

test("says so when too few students took a position to group", () => {
  render(<StanceConstellation axes={[axis("後果", { 學生1: 0, 學生2: 100 })]} />);
  expect(screen.getByText(zh("stance_cluster_few"))).toBeTruthy();
});

test("picking a dot shows that student's thinking on each picked axis", () => {
  render(<StanceConstellation axes={axes} />);
  expect(screen.getByText(zh("stance_select_hint"))).toBeTruthy();
  fireEvent.click(pointOf("學生5"));
  expect(screen.getByText(/學生5對後果的想法/)).toBeTruthy();
  expect(screen.getByText(new RegExp(zh("stance_not_on_axis")))).toBeTruthy();
});

test("the dots are reachable by keyboard: one tab stop, arrows move, Enter picks", () => {
  render(<StanceConstellation axes={axes} />);
  const stops = points().filter((node) => node.getAttribute("tabindex") === "0");
  expect(stops).toHaveLength(1);
  expect(stops[0]).toBe(pointOf("學生1"));
  pointOf("學生1").focus();
  fireEvent.keyDown(pointOf("學生1"), { key: "ArrowRight" });
  expect(document.activeElement).toBe(pointOf("學生2"));
  expect(pointOf("學生2").getAttribute("tabindex")).toBe("0");
  fireEvent.keyDown(pointOf("學生2"), { key: "Enter" });
  expect(pointOf("學生2").getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText(/學生2對後果的想法/)).toBeTruthy();
  fireEvent.keyDown(pointOf("學生1"), { key: "ArrowLeft" });
  expect(document.activeElement).toBe(pointOf("學生5"));
});

test("says so when asked for more groups than there are students", () => {
  render(<StanceConstellation axes={[axis("後果", { 學生1: 0, 學生2: 50, 學生3: 100 })]} />);
  fireEvent.click(screen.getByRole("tab", { name: zh("stance_cluster_count").replace("{n}", "4") }));
  expect(screen.getByText(zh("stance_cluster_short").replace("{n}", "3"))).toBeTruthy();
});
