import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const SRC_ROOT = join(import.meta.dirname, "../../");
const SELF = join(import.meta.dirname, "spacing.test.ts");

const ABSOLUTE_LENGTH = /(?:^|[^a-z])\d*\.?\d+(?:px|pt|pc)\b/;
const SPACING_UTILITY =
  /(?:^|(?<=[\s"'`:]))-?(?:ms|me|ps|pe|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-\[([^\]]+)\]/g;
const PX_UNIT_UTILITY =
  /(?:^|(?<=[\s"'`:]))-?(?:ms|me|ps|pe|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-px\b/g;
const ARBITRARY_PROPERTY = /\[(?:padding|margin|gap)[a-z-]*:([^\]]+)\]/g;
const INLINE_STYLE_STRING = /(?:padding|margin|gap)[a-zA-Z]*\s*:\s*["'`]([^"'`]+)["'`]/g;
const INLINE_STYLE_NUMBER = /(?:padding|margin|gap)[A-Z][a-zA-Z]*\s*:\s*[\d.]/g;
const CSS_SPACING_DECLARATION = /^\s*(?:padding|margin|gap)[a-z-]*\s*:/;

function matches(source: string, pattern: RegExp): string[] {
  return [...source.matchAll(pattern)].map((match) => match[0]);
}

function spacingViolations(source: string): string[] {
  return [
    ...matches(source, SPACING_UTILITY).filter((match) => ABSOLUTE_LENGTH.test(match)),
    ...matches(source, PX_UNIT_UTILITY),
    ...matches(source, ARBITRARY_PROPERTY).filter((match) => ABSOLUTE_LENGTH.test(match)),
    ...matches(source, INLINE_STYLE_STRING).filter((match) => ABSOLUTE_LENGTH.test(match)),
    ...matches(source, INLINE_STYLE_NUMBER),
  ];
}

function cssSpacingViolations(css: string): string[] {
  const violations: string[] = [];
  let depth = 0;
  let themeDepth = -1;
  css.split("\n").forEach((line, index) => {
    const opens = (line.match(/\{/g) ?? []).length;
    const closes = (line.match(/\}/g) ?? []).length;
    if (themeDepth === -1 && opens > 0 && /^\s*@theme\b/.test(line)) themeDepth = depth + opens;
    if (themeDepth === -1 && CSS_SPACING_DECLARATION.test(line) && ABSOLUTE_LENGTH.test(line)) {
      violations.push(`line ${index + 1}: ${line.trim()}`);
    }
    depth += opens - closes;
    if (themeDepth !== -1 && depth < themeDepth) themeDepth = -1;
  });
  return violations;
}

function walk(dir: string): string[] {
  const entries: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      entries.push(...walk(path));
    } else if (/\.(ts|tsx|css)$/.test(name)) {
      entries.push(path);
    }
  }
  return entries;
}

describe("spacing scanner", () => {
  test("flags arbitrary absolute-length spacing utilities, variants and negatives", () => {
    expect(
      spacingViolations(
        'cn("p-[8px] md:mt-[4px] -ml-[2px] gap-[5px] sm:space-y-[10px] mt-px ms-[9px] me-px ps-[3px] pe-px")',
      ),
    ).toEqual([
      "p-[8px]",
      "mt-[4px]",
      "-ml-[2px]",
      "gap-[5px]",
      "space-y-[10px]",
      "ms-[9px]",
      "ps-[3px]",
      "mt-px",
      "me-px",
      "pe-px",
    ]);
  });

  test("flags arbitrary padding/margin/gap properties and inline styles", () => {
    expect(spacingViolations('x("[padding:3px]"); style={{ padding: "8px", marginTop: 4 }}')).toEqual([
      "[padding:3px]",
      'padding: "8px"',
      "marginTop: 4",
    ]);
  });

  test("accepts token-grid utilities, named tokens, percentages and non-spacing px", () => {
    expect(
      spacingViolations(
        'cn("p-3 gap-2.5 py-2.25 -mt-0.25 pt-scene-walk ml-[calc(var(--spacing)*4.375)] ms-2.25 me-1.25 ps-2.5 pe-0.75 p-[3.5%] p-[var(--joint)] w-[76px] text-[11.5px] top-[5px] rounded-[20px] border-2 shadow-[0_1px_2px_rgba(0,0,0,0.1)]")',
      ),
    ).toEqual([]);
  });

  test("allows px inside @theme spacing tokens but flags it everywhere else in CSS", () => {
    expect(
      cssSpacingViolations(
        "@theme {\n  --spacing: 0.25rem;\n  --spacing-scene-walk: clamp(120px, 22vh, 260px);\n}\n\n.caret::after {\n  margin-left: 2px;\n  border-width: 3px;\n}\n\n.row {\n  padding: 0;\n  gap: 0.5rem;\n}",
      ),
    ).toEqual(["line 7: margin-left: 2px;"]);
  });
});

test("#802: no bare-px spacing (padding/margin/gap) anywhere in apps/web/src outside @theme tokens", () => {
  const violations: string[] = [];
  for (const path of walk(SRC_ROOT)) {
    if (path === SELF) continue;
    const source = readFileSync(path, "utf8");
    for (const violation of /\.css$/.test(path) ? cssSpacingViolations(source) : spacingViolations(source)) {
      violations.push(`${path.replace(SRC_ROOT, "")} ${violation}`);
    }
  }
  expect(
    violations.join("\n") || "no violations",
    [
      "Spacing is a token system: the 0.25rem grid (--spacing in @theme) plus semantic tokens",
      "(--spacing-scene-*). Spacing utilities MUST use the grid (p-3, py-2.25, pl-7.5, -mt-0.25)",
      "or named tokens (pt-scene-walk); px/pt/pc literals MUST live only inside @theme token",
      "definitions in CSS. Violations:",
      ...violations,
    ].join("\n"),
  ).toBe("no violations");
});
