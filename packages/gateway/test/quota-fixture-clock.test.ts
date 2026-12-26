import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const TEST_DIR = join(import.meta.dirname, "../../../apps/server/tests");
const ADMIN_FILES = readdirSync(TEST_DIR)
  .filter((name) => /^admin-.*\.test\.ts$/.test(name))
  .sort();
const TARGETS = ["usage.test.ts", "gateway.test.ts", ...ADMIN_FILES];
const DATE_NOW = /\bDate\.now\b/;
const ALLOWED_DATE_NOW = [/Date\.now\(\)\s*\+\s*[\d_]/, /timestamp:\s*Date\.now\(\)/];

it("#476 quota and usage window fixtures never derive dates from the real clock", () => {
  const violations: string[] = [];
  for (const name of TARGETS) {
    const path = join(TEST_DIR, name);
    const lines = readFileSync(path, "utf8").split("\n");
    lines.forEach((line, index) => {
      if (!DATE_NOW.test(line)) return;
      if (ALLOWED_DATE_NOW.some((pattern) => pattern.test(line))) return;
      violations.push(`apps/server/tests/${name}:${index + 1}: ${line.trim()}`);
    });
  }
  expect(
    violations.join("\n") || "no violations",
    [
      "Window fixtures must anchor to pinnedClock's fixed instant or quotaWindowOf(...).start,",
      "never derive dates from the real Date.now() (calendar-dependent flakes).",
      "Violations:",
      ...violations,
    ].join("\n"),
  ).toBe("no violations");
});
