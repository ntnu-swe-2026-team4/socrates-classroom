import { act, cleanup, render } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { Truncate } from "@/components/ui";
import { ELLIPSIS, splitGraphemes } from "@/lib/ellipsis";

const CHAR = 8;
let available = 0;
const observers = new Set<() => void>();

function widthOf(text: string): number {
  return splitGraphemes(text).length * CHAR;
}

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      readonly notify: () => void;
      constructor(callback: () => void) {
        this.notify = callback;
      }
      observe() {
        observers.add(this.notify);
      }
      disconnect() {
        observers.delete(this.notify);
      }
    },
  );
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      getContext() {
        return { font: "", letterSpacing: "", measureText: (text: string) => ({ width: widthOf(text) }) };
      }
    },
  );
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const width = this.firstElementChild ? available : widthOf(this.textContent ?? "");
    return new DOMRect(0, 0, width, 20);
  });
});

afterEach(() => {
  cleanup();
  observers.clear();
});

afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function roomFor(chars: number) {
  available = chars * CHAR + 1;
  act(() => {
    for (const notify of observers) notify();
  });
}

function overlay(container: HTMLElement): string | null {
  return container.querySelector("[aria-hidden]")?.textContent ?? null;
}

test("renders the full text alone when it fits", () => {
  const { container, getByText } = render(<Truncate text="Socrates" kind="title" />);
  roomFor(20);
  expect(overlay(container)).toBeNull();
  expect(getByText("Socrates").closest("[title]")).toBeNull();
});

test("shows a middle ellipsis and keeps the full text for assistive tech and hover", () => {
  const { container, getByText } = render(<Truncate text="Iniciar sesión con Google" kind="title" />);
  roomFor(14);
  expect(overlay(container)).toBe(`Iniciar${ELLIPSIS}Google`);
  const full = getByText("Iniciar sesión con Google");
  expect(full.className).toContain("opacity-0");
  expect(full.parentElement?.getAttribute("title")).toBe("Iniciar sesión con Google");
});

test("falls back to an end ellipsis for titles and a start ellipsis for body text", () => {
  const title = render(<Truncate text="Iniciar sesión con Google" kind="title" />);
  const body = render(<Truncate text="Iniciar sesión con Google" kind="body" />);
  roomFor(7);
  expect(overlay(title.container)).toBe(`Inicia${ELLIPSIS}`);
  expect(overlay(body.container)).toBe(`${ELLIPSIS}Google`);
});

test("drops the ellipsis again when the space grows back", () => {
  const { container } = render(<Truncate text="Iniciar sesión con Google" kind="body" />);
  roomFor(10);
  expect(overlay(container)).not.toBeNull();
  roomFor(40);
  expect(overlay(container)).toBeNull();
});
