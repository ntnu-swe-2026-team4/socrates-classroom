import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const E2E_ROOT = join(import.meta.dirname, "../../../e2e");
const NAVIGATE_HELPER = join(E2E_ROOT, "utils/navigate.ts");

const PATTERNS: [RegExp, string][] = [
  [
    /waitForTimeout\s*\(/,
    "waitForTimeout — use web-first assertions instead: expect(locator).toBeVisible/toContainText(timeout) or expect.poll",
  ],
  [
    /(?<![\w.])setTimeout\s*\(/,
    "raw setTimeout — wait on state instead: expect(locator).toBeVisible/toBeEnabled(timeout), page.waitForURL, or expect.poll",
  ],
  [
    /waitForLoadState\s*\(\s*["']networkidle["']\s*\)/,
    "waitForLoadState('networkidle') — wait on the element the step depends on instead: expect(locator).toBeVisible/toContainText after the action",
  ],
  [
    /["']networkidle["']/,
    "networkidle — wait on the element the step depends on instead: expect(locator).toBeVisible/toContainText after the action",
  ],
  [
    /\bpage\.goto\s*\(/,
    "raw page.goto — navigate through goto() from e2e/utils/navigate.ts so superseded navigations retry identically on every engine",
  ],
  [/\.pause\s*\(/, "page.pause — debug with npx playwright test --debug or a trace instead"],
  [
    /\.locator\s*\(\s*["'][.#][\w-]/,
    "CSS class/id selector — select by role/name/text instead: getByRole(role, { name }), getByLabelText, getByText",
  ],
  [
    /page\s*\.\s*testid\s*\(/,
    "page.testid is not project style — name the control so getByRole works, or use getByTestId with a typed contract in src",
  ],
];

function walk(dir: string): string[] {
  const entries: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) entries.push(...walk(path));
    else if (/\.(ts|tsx)$/.test(name)) entries.push(path);
  }
  return entries;
}

test("e2e specs wait on behavior, never on clocks or CSS internals", () => {
  const violations: string[] = [];
  for (const path of walk(E2E_ROOT)) {
    if (path === NAVIGATE_HELPER) continue;
    const lines = readFileSync(path, "utf8").split("\n");
    for (const [pattern, fix] of PATTERNS) {
      lines.forEach((line, index) => {
        if (pattern.test(line))
          violations.push(`${path.replace(E2E_ROOT, "e2e")}:${index + 1} ${fix}\n    ${line.trim()}`);
      });
    }
  }
  expect(
    violations.join("\n") || "no violations",
    [
      "Playwright auto-waits: clock-based and CSS-internal waits are the flake engine.",
      "Every line below names the event-driven web-first assertion to use instead.",
      "Violations:",
      ...violations,
    ].join("\n"),
  ).toBe("no violations");
});
