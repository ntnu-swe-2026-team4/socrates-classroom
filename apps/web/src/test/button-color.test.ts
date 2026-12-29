import { describe, expect, it } from "vitest";
import { ButtonColorSchema } from "@socrates/contract";
import { BUTTON_COLOR_PRESETS, inkOn, parseButtonColor } from "@/lib/buttonColor";

describe("button color input", () => {
  it("reads hex codes with or without # and in short form", () => {
    expect(parseButtonColor("#C4AE7D")).toBe("#c4ae7d");
    expect(parseButtonColor("c4ae7d")).toBe("#c4ae7d");
    expect(parseButtonColor(" #abc ")).toBe("#aabbcc");
  });

  it("reads RGB written as numbers or rgb()", () => {
    expect(parseButtonColor("196, 174, 125")).toBe("#c4ae7d");
    expect(parseButtonColor("rgb(0 0 255)")).toBe("#0000ff");
  });

  it("refuses anything that is not a color", () => {
    for (const input of ["", "gold", "#12345", "256, 0, 0", "1, 2", "1.5, 2, 3", "#c4ae7dff"]) {
      expect(parseButtonColor(input)).toBeNull();
    }
  });

  it("keeps button text readable on light and dark colors", () => {
    expect(inkOn(ButtonColorSchema.parse("#ffffff"))).toBe("#111111");
    expect(inkOn(ButtonColorSchema.parse("#c4ae7d"))).toBe("#111111");
    expect(inkOn(ButtonColorSchema.parse("#1f2a44"))).toBe("#ffffff");
    expect(inkOn(ButtonColorSchema.parse("#c1302a"))).toBe("#ffffff");
  });

  it("offers distinct presets that start with the default gold", () => {
    const values = BUTTON_COLOR_PRESETS.map((preset) => preset.value);
    expect(values[0]).toBe("#c4ae7d");
    expect(new Set(values).size).toBe(values.length);
  });
});
