import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { ReportProgressBar } from "@/components/ReportProgressBar";
import { setLocale } from "@/i18n";

afterEach(() => {
  cleanup();
  setLocale("en");
});

test("renders an accessible determinate progress bar for generation updates", () => {
  setLocale("en");
  const { rerender } = render(<ReportProgressBar status="generating" progress={42} />);
  const bar = screen.getByRole("progressbar", { name: "42% generated" });
  expect(bar.getAttribute("aria-valuemin")).toBe("0");
  expect(bar.getAttribute("aria-valuemax")).toBe("100");
  expect(bar.getAttribute("aria-valuenow")).toBe("42");
  expect(bar.getAttribute("aria-label")).toBe("42% generated");
  const fill = bar.firstElementChild;
  expect(fill?.getAttribute("style")).toContain("width: 42%");
  expect(fill?.className).toContain("transition-[width]");
  expect(fill?.className).toContain("motion-reduce:transition-none");
  expect(screen.getAllByText("42% generated")).toHaveLength(1);

  rerender(<ReportProgressBar status="generating" progress={81} />);
  const updated = screen.getByRole("progressbar", { name: "81% generated" });
  expect(updated.getAttribute("aria-valuenow")).toBe("81");
  expect(updated.firstElementChild?.getAttribute("style")).toContain("width: 81%");
  expect(screen.getAllByText("81% generated")).toHaveLength(1);
});

test("shows an indeterminate pending state with a localized status label", () => {
  setLocale("en");
  render(<ReportProgressBar status="pending" />);
  const bar = screen.getByRole("progressbar", { name: "Preparing report generation…" });
  expect(bar.getAttribute("aria-valuemin")).toBe("0");
  expect(bar.getAttribute("aria-valuemax")).toBe("100");
  expect(bar.getAttribute("aria-valuenow")).toBeNull();
  expect(bar.getAttribute("aria-valuetext")).toBeNull();
  const fill = bar.firstElementChild;
  expect(fill?.className).toContain("report-progress-pending-fill");
  expect(fill?.getAttribute("style")).toBeNull();
  expect(screen.getAllByText("Preparing report generation…")).toHaveLength(1);
});

test("clamps out-of-range progress values and localizes labels", () => {
  setLocale("ja");
  const { rerender } = render(<ReportProgressBar status="generating" progress={140} />);
  expect(screen.getByRole("progressbar", { name: "100% 生成済み" }).getAttribute("aria-valuenow")).toBe("100");
  rerender(<ReportProgressBar status="generating" progress={-8} />);
  expect(screen.getByRole("progressbar", { name: "0% 生成済み" }).getAttribute("aria-valuenow")).toBe("0");
  rerender(<ReportProgressBar status="pending" />);
  expect(screen.getByRole("progressbar", { name: "レポート生成を準備しています…" })).toBeTruthy();
});
