import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { panTypes } from "@/lib/pagePan";

const at = (pathname: string, view?: string) => ({ pathname, search: view ? { view } : {} });
let still = false;

beforeEach(() => {
  still = false;
  vi.stubGlobal("matchMedia", () => ({ matches: still }));
});
afterEach(() => vi.unstubAllGlobals());

test("#1052: pages pan in the order the menu and role switch show them", () => {
  expect(panTypes(at("/classrooms", "enrolled"), at("/reports"))).toEqual(["pan-forward"]);
  expect(panTypes(at("/chat"), at("/classrooms", "enrolled"))).toEqual(["pan-back"]);
  expect(panTypes(at("/chat"), at("/classrooms", "teaching"))).toEqual(["pan-forward"]);
  expect(panTypes(at("/classrooms", "teaching"), at("/topics"))).toEqual(["pan-forward"]);
  expect(panTypes(at("/admin"), at("/topics"))).toEqual(["pan-back"]);
  expect(panTypes(at("/admin"), { pathname: "/admin", search: { tab: "users" } })).toEqual(["pan-forward"]);
});

test("#1052: pages outside the menu, the same page, wide screens and reduced motion do not pan", () => {
  expect(panTypes(at("/settings"), at("/chat"))).toBe(false);
  expect(panTypes(undefined, at("/chat"))).toBe(false);
  expect(panTypes(at("/chat"), at("/chat/solo_1"))).toBe(false);
  still = true;
  expect(panTypes(at("/reports"), at("/chat"))).toBe(false);
});
