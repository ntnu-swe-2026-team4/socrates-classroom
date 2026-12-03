import { afterEach, beforeEach, expect, test } from "vitest";
import { readViewpoint, viewpointKey, writeViewpoint } from "@/lib/viewpoint";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

test("writeViewpoint round-trips the chosen viewpoint per user", () => {
  expect(readViewpoint("u1")).toBeNull();
  writeViewpoint("u1", "teaching");
  expect(readViewpoint("u1")).toBe("teaching");
  expect(readViewpoint("u2")).toBeNull();
});

test("readViewpoint rejects stored values outside the viewpoint union", () => {
  localStorage.setItem(viewpointKey("u1"), "guest-mode");
  expect(readViewpoint("u1")).toBeNull();
});
