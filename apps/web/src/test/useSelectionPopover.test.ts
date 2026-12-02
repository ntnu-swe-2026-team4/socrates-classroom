import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { placeClearOfNativeToolbar, selectionPopoverClass, useSelectionPopover } from "@/hooks/useSelectionPopover";

const host = new DOMRect(0, 64, 360, 716);
const identity = (x: number) => x;

describe("placeClearOfNativeToolbar", () => {
  it("puts the pill just below the selection handles mid-host", () => {
    expect(placeClearOfNativeToolbar(new DOMRect(100, 300, 80, 20), host, identity)).toEqual({
      x: 140,
      y: 352,
      anchor: "top",
    });
  });

  it("docks to the host bottom when the native toolbar flips below a selection near the top", () => {
    expect(placeClearOfNativeToolbar(new DOMRect(100, 70, 80, 20), host, identity)).toEqual({
      x: 180,
      y: 768,
      anchor: "bottom",
    });
  });

  it("docks to the host top when there is no room below a selection near the bottom", () => {
    expect(placeClearOfNativeToolbar(new DOMRect(100, 700, 80, 20), host, identity)).toEqual({
      x: 180,
      y: 76,
      anchor: "top",
    });
  });

  it("runs the horizontal position through clampX", () => {
    const clampX = (x: number) => Math.max(x, 150);
    expect(placeClearOfNativeToolbar(new DOMRect(0, 300, 40, 20), host, clampX).x).toBe(150);
  });

  it("never docks to the top while the toolbar flips below a one-line selection in a 200px host", () => {
    const shortHost = new DOMRect(0, 0, 360, 200);
    for (let top = 0; top < 72; top++) {
      const placed = placeClearOfNativeToolbar(new DOMRect(100, top, 80, 20), shortHost, identity);
      expect(placed).toEqual({ x: 180, y: 188, anchor: "bottom" });
    }
  });
});

describe("selectionPopoverClass", () => {
  it("lifts a bottom-anchored pill above its point", () => {
    expect(selectionPopoverClass({ text: "x", x: 0, y: 0, anchor: "bottom" })).toBe("-translate-y-full");
  });

  it("leaves a top-anchored pill hanging from its point", () => {
    expect(selectionPopoverClass({ text: "x", x: 0, y: 0, anchor: "top" })).toBe("");
  });
});

describe("useSelectionPopover", () => {
  const rangeRect = Range.prototype.getBoundingClientRect;

  afterEach(() => {
    Range.prototype.getBoundingClientRect = rangeRect;
    window.getSelection()?.removeAllRanges();
    document.body.innerHTML = "";
  });

  const selectIn = (container: HTMLElement, rect: DOMRect) => {
    Range.prototype.getBoundingClientRect = () => rect;
    window.getSelection()?.selectAllChildren(container);
  };

  const press = (pointerType: string) => {
    const event = new Event("pointerdown", { bubbles: true });
    Object.defineProperty(event, "pointerType", { value: pointerType });
    document.dispatchEvent(event);
  };

  const mount = () => {
    const container = document.createElement("div");
    container.textContent = "eudaimonia";
    container.getBoundingClientRect = () => host;
    document.body.append(container);
    return { container, hook: renderHook(() => useSelectionPopover({ current: container })) };
  };

  it("keeps the mouse pill above the selection", () => {
    const { container, hook } = mount();
    selectIn(container, new DOMRect(100, 300, 80, 20));
    act(() => {
      press("mouse");
      document.dispatchEvent(new Event("selectionchange"));
    });
    expect(hook.result.current.selection).toEqual({
      text: "eudaimonia",
      x: 150,
      y: 292,
      anchor: "bottom",
    });
  });

  it("moves the touch pill below the selection handles", () => {
    const { container, hook } = mount();
    selectIn(container, new DOMRect(100, 300, 80, 20));
    act(() => {
      press("touch");
      document.dispatchEvent(new Event("selectionchange"));
    });
    expect(hook.result.current.selection).toMatchObject({ y: 352, anchor: "top" });
  });
});
