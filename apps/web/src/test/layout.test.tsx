import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Markdown } from "@/components/Markdown";
import { Card, cn } from "@/components/ui";

test("a full-bleed calendar can remove the shared card inset without losing other styles", () => {
  const { getByText } = render(
    <>
      <Card>Topic</Card>
      <Card className="p-0 overflow-hidden">Calendar</Card>
    </>,
  );
  expect(getByText("Topic").classList.contains("p-card")).toBe(true);
  const calendar = getByText("Calendar").classList;
  expect(calendar.contains("p-card")).toBe(false);
  expect(calendar.contains("p-0")).toBe(true);
  expect(calendar.contains("overflow-hidden")).toBe(true);
});

test("layout overrides replace conflicting utilities while preserving the other axes and breakpoints", () => {
  expect(cn("px-4 py-6 md:px-8", "px-gutter")).toBe("py-6 md:px-8 px-gutter");
  expect(cn("max-w-page", "max-w-xl")).toBe("max-w-xl");
  expect(cn("gap-3 md:gap-section", "gap-stack", "gap-inline")).toBe("md:gap-section gap-inline");
  expect(cn("space-y-section", "space-y-4")).toBe("space-y-4");
});

test("wide Markdown stays readable in a narrow explanation panel", () => {
  const identifier = "identifier".repeat(30);
  const { getByRole, getByText } = render(
    <Markdown>{`~~~\n${identifier}\n~~~\n\n| A | B |\n|---|---|\n| example | ${identifier} |`}</Markdown>,
  );
  const code = getByText(identifier, { selector: "code" });
  expect(code.closest("pre")?.classList.contains("overflow-x-auto")).toBe(true);
  expect(getByRole("table").parentElement?.classList.contains("overflow-x-auto")).toBe(true);
  expect(getByRole("cell", { name: identifier })).toBeTruthy();
});
