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
const INLINE_STYLE_NUMBER = /(?<![A-Za-z0-9_[-])(?:padding|margin|gap)[a-zA-Z]*\s*:\s*(-?(?:\d+\.?\d*|\.\d+))/g;
const CSS_SPACING_PROPERTY = /^(?:[a-z-]*-)?(?:padding|margin|gap)(?:-[a-z-]+)?$/;

function matches(source: string, pattern: RegExp): string[] {
  return [...source.matchAll(pattern)].map((match) => match[0]);
}

function extractStyleExpressions(source: string): string[] {
  const expressions: string[] = [];
  for (const match of source.matchAll(/(?<![A-Za-z-])style\s*=\s*\{/g)) {
    const openIndex = (match.index ?? 0) + match[0].length - 1;
    let depth = 0;
    let quote = "";
    let escaped = false;
    for (let index = openIndex; index < source.length; index++) {
      const char = source[index];
      if (quote) {
        if (escaped) {
          escaped = false;
        } else if (char === "\\") {
          escaped = true;
        } else if (char === quote) {
          quote = "";
        }
        continue;
      }
      if (char === '"' || char === "'" || char === "`") {
        quote = char;
        continue;
      }
      if (char === "{") depth++;
      if (char === "}") {
        depth--;
        if (depth === 0) {
          expressions.push(source.slice(openIndex + 1, index));
          break;
        }
      }
    }
  }
  return expressions;
}

function inlineStyleNumberViolations(source: string): string[] {
  return [...source.matchAll(INLINE_STYLE_NUMBER)].filter((match) => Number(match[1]) !== 0).map((match) => match[0]);
}

function inlineStyleViolations(source: string): string[] {
  return extractStyleExpressions(source).flatMap((expression) => [
    ...matches(expression, INLINE_STYLE_STRING).filter((match) => ABSOLUTE_LENGTH.test(match)),
    ...inlineStyleNumberViolations(expression),
  ]);
}

function spacingViolations(source: string): string[] {
  return [
    ...matches(source, SPACING_UTILITY).filter((match) => ABSOLUTE_LENGTH.test(match)),
    ...matches(source, PX_UNIT_UTILITY),
    ...matches(source, ARBITRARY_PROPERTY).filter((match) => ABSOLUTE_LENGTH.test(match)),
    ...inlineStyleViolations(source),
  ];
}

function cssSpacingViolations(css: string): string[] {
  const violations: string[] = [];
  const themeStack: boolean[] = [];
  let buffer = "";
  let line = 1;
  let startLine = 1;
  const inTheme = () => themeStack.some(Boolean);
  const flushDeclaration = () => {
    const declaration = buffer.trim();
    const declarationLine = startLine;
    buffer = "";
    if (!declaration || inTheme()) return;
    const colon = declaration.indexOf(":");
    if (colon === -1) return;
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration.slice(colon + 1);
    if (CSS_SPACING_PROPERTY.test(property) && ABSOLUTE_LENGTH.test(value)) {
      violations.push(`line ${declarationLine}: ${declaration.replace(/\s+/g, " ")}`);
    }
  };
  for (let index = 0; index < css.length; index++) {
    const char = css.charAt(index);
    if (char === "\n") line++;
    if (char === "{") {
      const prelude = buffer.trim();
      buffer = "";
      themeStack.push(/^@theme\b/.test(prelude));
      startLine = line;
      continue;
    }
    if (char === "}") {
      flushDeclaration();
      themeStack.pop();
      startLine = line;
      continue;
    }
    if (char === ";") {
      flushDeclaration();
      startLine = line;
      continue;
    }
    if (/\s/.test(char)) {
      if (buffer !== "") buffer += char;
      continue;
    }
    if (buffer === "") startLine = line;
    buffer += char;
  }
  flushDeclaration();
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

  test("flags arbitrary padding/margin/gap properties, inline style strings and nonzero numbers", () => {
    expect(
      spacingViolations(
        'x("[padding:3px]"); style={{ padding: "8px", padding: 8, gap: 4, marginTop: -4, marginLeft: -8, paddingTop: 0, marginTop: 0 }}',
      ),
    ).toEqual(["[padding:3px]", 'padding: "8px"', "padding: 8", "gap: 4", "marginTop: -4", "marginLeft: -8"]);
  });

  test("accepts token-grid utilities, named tokens, percentages and non-spacing px", () => {
    expect(
      spacingViolations(
        'cn("p-3 gap-2.5 py-2.25 -mt-0.25 pt-scene-walk ml-[calc(var(--spacing)*4.375)] ms-2.25 me-1.25 ps-2.5 pe-0.75 p-[3.5%] p-[var(--joint)] w-[76px] text-[11.5px] top-[5px] rounded-[20px] border-2 shadow-[0_1px_2px_rgba(0,0,0,0.1)]")',
      ),
    ).toEqual([]);
  });

  test("allows px inside @theme spacing tokens but flags single-line, wrapped and scoped CSS declarations", () => {
    expect(
      cssSpacingViolations(
        [
          "@theme {",
          "  --spacing: 0.25rem;",
          "  --spacing-scene-walk: clamp(120px, 22vh, 260px);",
          "}",
          "",
          ".caret::after {",
          "  margin-left: 2px;",
          "  border-width: 3px;",
          "}",
          "",
          ".row { padding: 0; gap: 0.5rem; }",
          ".inline { padding: 3px; }",
          ".wrapped {",
          "  margin:",
          "    2px;",
          "}",
          ".scroll {",
          "  scroll-margin-top: 2px;",
          "}",
        ].join("\n"),
      ),
    ).toEqual([
      "line 7: margin-left: 2px",
      "line 12: padding: 3px",
      "line 14: margin: 2px",
      "line 18: scroll-margin-top: 2px",
    ]);
  });

  test("checks long adversarial hyphenated property names in linear time", () => {
    const property = `gap-${"-".repeat(5_000)}!`;
    const startedAt = Date.now();
    const violations = cssSpacingViolations(`.x { ${property}: 1px; }`);
    expect(violations).toEqual([]);
    expect(Date.now() - startedAt).toBeLessThan(500);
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
