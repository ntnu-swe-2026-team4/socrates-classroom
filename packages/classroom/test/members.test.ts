import { describe, expect, it } from "vitest";
import { nextRosterName } from "../src/services/members";

describe("nextRosterName", () => {
  it("keeps the base name when the roster has no clash", () => {
    expect(nextRosterName(new Set(["王小明", "李美玲"]), "陳志豪")).toBe("陳志豪");
    expect(nextRosterName(new Set(), "王小明")).toBe("王小明");
  });

  it("suffixes the first clash starting at 2", () => {
    expect(nextRosterName(new Set(["王小明"]), "王小明")).toBe("王小明 2");
  });

  it("skips every suffix already taken", () => {
    expect(nextRosterName(new Set(["王小明", "王小明 2", "王小明 3"]), "王小明")).toBe("王小明 4");
  });

  it("does not treat an unrelated name with the same prefix as a clash", () => {
    expect(nextRosterName(new Set(["王小明 2"]), "王小明")).toBe("王小明");
  });
});
