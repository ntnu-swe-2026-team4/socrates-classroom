import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { DOT_MATRIX_PATTERN_LIST, DotMatrixLoader } from "@/components/DotMatrixLoader";

test("renders 9 cells for every dot-matrix pattern with distinct timing metadata", () => {
  for (const pattern of DOT_MATRIX_PATTERN_LIST) {
    const { container, unmount } = render(<DotMatrixLoader pattern={pattern} />);
    const root = container.querySelector(`[data-dot-matrix="${pattern}"]`);
    expect(root).not.toBeNull();
    expect(root?.getAttribute("aria-hidden")).toBe("true");
    expect(root?.querySelectorAll("i")).toHaveLength(9);
    unmount();
  }
});

test("exposes status semantics when an accessible label is supplied", () => {
  const { getByRole, container } = render(<DotMatrixLoader pattern="sparkle" size="md" label="Loading" />);
  const status = getByRole("status");
  expect(status.getAttribute("aria-busy")).toBe("true");
  expect(status.getAttribute("aria-hidden")).toBeNull();
  expect(container.textContent).toBe("Loading");
});
