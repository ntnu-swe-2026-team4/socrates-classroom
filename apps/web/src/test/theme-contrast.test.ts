import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { byCodeUnit } from "@socrates/contract";
import { describe, expect, it } from "vitest";

const CSS = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../index.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

function themeVars(pattern: RegExp): Map<string, string> {
  const vars = new Map<string, string>();
  for (const match of CSS.matchAll(pattern)) {
    let depth = 0;
    let end = match.index;
    for (; end < CSS.length; end++) {
      if (CSS[end] === "{") depth++;
      if (CSS[end] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    for (const decl of CSS.slice(match.index, end).matchAll(/--color-([\w-]+):\s*([^;]+)(?:;|$)/g)) {
      const name = decl[1];
      const value = decl[2];
      if (name === undefined || value === undefined) continue;
      vars.set(name, value.trim());
    }
  }
  if (vars.size === 0) throw new Error(`theme block not found: ${pattern.source}`);
  return vars;
}

function resolveVars(own: Map<string, string>, inherited: Map<string, string>): Map<string, string> {
  const raw = new Map([...inherited, ...own]);
  const memo = new Map<string, string>();
  const resolve = (name: string, stack: string[]): string => {
    const cached = memo.get(name);
    if (cached !== undefined) return cached;
    const value = raw.get(name);
    if (value === undefined) throw new Error(`--color-${name} is not defined`);
    const ref = /^var\(\s*--color-([\w-]+)\s*\)$/.exec(value);
    if (!ref) {
      memo.set(name, value);
      return value;
    }
    const target = ref[1];
    if (target === undefined) throw new Error(`unsupported value for --color-${name}: ${value}`);
    if (stack.includes(name)) throw new Error(`circular theme reference: ${[...stack, name].join(" -> ")}`);
    const resolved = resolve(target, [...stack, name]);
    memo.set(name, resolved);
    return resolved;
  };
  const out = new Map<string, string>();
  for (const name of raw.keys()) out.set(name, resolve(name, []));
  return out;
}

const lightRaw = themeVars(/@theme\b[^{]*\{/g);
const darkRaw = themeVars(/\[data-theme="dark"\]\s*\{/g);
const light = resolveVars(lightRaw, new Map());
const dark = resolveVars(darkRaw, lightRaw);

const textTokens = ["ink", "ink-soft", "ink-faint"] as const;
const backgrounds = ["paper", "card", "paper-deep"] as const;
const washBackgrounds = ["paper", "card"] as const;
const nonAccentTokens = new Set([
  "paper",
  "card",
  "paper-deep",
  "paper-shade",
  "ink",
  "ink-soft",
  "ink-faint",
  "line",
  "line-strong",
  "ember-deep",
  "on-ember",
]);
const solidSurfaceTokens = new Set(["vermilion"]);
const nonAccentPrefixes = ["brand-", "comic-", "ht-", "stance-"] as const;

const colorNames = [...new Set([...light.keys(), ...dark.keys()])].sort(byCodeUnit);
const washNames = colorNames.filter((name) => name.endsWith("-wash"));
const isAccent = (name: string): boolean =>
  !name.endsWith("-wash") &&
  !nonAccentTokens.has(name) &&
  !solidSurfaceTokens.has(name) &&
  !nonAccentPrefixes.some((prefix) => name.startsWith(prefix));
const accentTokens = colorNames.filter(isAccent);

type Rgb = { r: number; g: number; b: number; alpha: number };

function parseWash(value: string): Rgb {
  const match = value.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*([\d.]+)\s*\)$/);
  if (!match) throw new Error(`unsupported wash syntax: ${value}`);
  return { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]), alpha: Number(match[4]) };
}

function composite(wash: Rgb, bgHex: string): string {
  const bg = [1, 3, 5].map((i) => Number.parseInt(bgHex.slice(i, i + 2) ?? "0", 16));
  const channels: Array<keyof Rgb> = ["r", "g", "b"];
  const hex = channels.map((ch, i) =>
    Math.round(wash.alpha * wash[ch] + (1 - wash.alpha) * (bg[i] ?? 0))
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${hex.join("")}`;
}

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2) ?? "0", 16) / 255);
  const linear = channels.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0);
}

function contrast(fg: string, bg: string): number {
  const [hi = 0, lo = 0] = [relativeLuminance(fg), relativeLuminance(bg)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

function demandVar(vars: Map<string, string>, key: string, mode: string): string {
  const value = vars.get(key);
  expect(value, `--color-${key} missing in ${mode} theme`).toBeDefined();
  if (value === undefined) throw new Error(`--color-${key} missing in ${mode} theme`);
  return value;
}

it("derives every accent token from theme variables and pairs each with a wash", () => {
  expect(accentTokens.length).toBeGreaterThan(0);
  for (const wash of washNames) {
    expect(accentTokens, `--color-${wash} has no accent base token`).toContain(wash.slice(0, -"-wash".length));
  }
});

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("theme text contrast (%s)", (mode, vars) => {
  it.each(textTokens)("%s reaches WCAG 2.1 AA (4.5:1) on every app background", (token) => {
    for (const bg of backgrounds) {
      const fg = demandVar(vars, token, mode);
      const bgValue = demandVar(vars, bg, mode);
      expect(contrast(fg, bgValue)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(accentTokens)("%s text reaches AA on every background and its wash", (token) => {
    const fg = demandVar(vars, token, mode);
    for (const bg of backgrounds) {
      const bgValue = demandVar(vars, bg, mode);
      expect(contrast(fg, bgValue)).toBeGreaterThanOrEqual(4.5);
    }
    for (const bg of washBackgrounds) {
      const bgValue = demandVar(vars, bg, mode);
      const wash = parseWash(demandVar(vars, `${token}-wash`, mode));
      expect(contrast(fg, composite(wash, bgValue))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the live roster status color readable on plain and flagged rows", () => {
    const wash = parseWash(demandVar(vars, "flag-wash", mode));
    for (const [text, surface] of [
      ["ink-soft", "paper"],
      ["ht-soft", "ht-surface"],
    ] as const) {
      const fg = demandVar(vars, text, mode);
      const bg = demandVar(vars, surface, mode);
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(fg, composite(wash, bg))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("on-ember reaches AA on the solid ember fill", () => {
    const onEmber = demandVar(vars, "on-ember", mode);
    const ember = demandVar(vars, "ember", mode);
    expect(contrast(onEmber, ember)).toBeGreaterThanOrEqual(4.5);
  });

  it("solid vermilion surfaces keep AA label contrast", () => {
    const label = demandVar(vars, "comic-paper", mode);
    const fill = demandVar(vars, "vermilion", mode);
    expect(contrast(label, fill)).toBeGreaterThanOrEqual(4.5);
  });
});

const SRC_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB_ROOT = path.resolve(SRC_ROOT, "..");

const SOURCE_EXTENSIONS = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const STYLE_AND_MARKUP_EXTENSIONS = /\.(?:css|html)$/;
const IGNORED_WEB_DIRS = new Set(["node_modules", ".cloudflare", "dist", "coverage", ".turbo", "e2e"]);

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const entry = path.join(dir, name);
    if (statSync(entry).isDirectory()) {
      if (name !== "test") files.push(...sourceFiles(entry));
    } else if (SOURCE_EXTENSIONS.test(name)) {
      files.push(entry);
    }
  }
  return files;
}

function styleAndMarkupFiles(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const entry = path.join(dir, name);
    if (statSync(entry).isDirectory()) {
      if (!IGNORED_WEB_DIRS.has(name)) files.push(...styleAndMarkupFiles(entry));
    } else if (STYLE_AND_MARKUP_EXTENSIONS.test(name)) {
      files.push(entry);
    }
  }
  return files;
}

function scannedWebFiles(): string[] {
  return [...new Set([...sourceFiles(SRC_ROOT), ...styleAndMarkupFiles(WEB_ROOT)])];
}

function cssPropertyAt(line: string, index: number): string | null {
  let start = 0;
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const char = line[cursor];
    if (char === ";" || char === "{" || char === "}") {
      start = cursor + 1;
      break;
    }
  }
  const declaration = /^\s*([A-Za-z-][\w-]*|--[\w-]+)\s*:/.exec(line.slice(start, index));
  return declaration?.[1] ?? null;
}

function cssVermilionHits(source: string): Array<[number, string]> {
  const hits: Array<[number, string]> = [];
  const stripped = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const lines = stripped.split("\n");
  lines.forEach((line, lineIndex) => {
    for (const match of line.matchAll(/[^\s"'`]+/g)) {
      const raw = match[0];
      if (!/-(?:-color-)?vermilion\b/.test(raw)) continue;
      if (/^--color-vermilion(?:-wash)?\s*:/.test(line.slice(match.index))) continue;
      const property = cssPropertyAt(line, match.index);
      if (property?.startsWith("background")) continue;
      const utility = stripVariants(raw.replace(/[;,{}]+$/g, ""))
        .replace(/^!/, "")
        .replace(/^\./, "");
      if (utility.startsWith("bg-")) continue;
      hits.push([lineIndex + 1, utility]);
    }
  });
  return hits;
}

function stripVariants(token: string): string {
  let depth = 0;
  let cut = 0;
  for (let index = 0; index < token.length; index += 1) {
    const char = token[index];
    if (char === "[" || char === "(") depth += 1;
    else if (char === "]" || char === ")") depth -= 1;
    else if (char === ":" && depth === 0) cut = index + 1;
  }
  return token.slice(cut);
}

function vermilionUtilityHits(source: string): string[] {
  const hits: string[] = [];
  for (const match of source.matchAll(/[^\s"'`]+/g)) {
    const token = match[0];
    if (!/-(?:-color-)?vermilion\b/.test(token)) continue;
    const utility = stripVariants(token).replace(/^!/, "");
    if (utility.startsWith("bg-")) continue;
    hits.push(utility);
  }
  return hits;
}

describe("vermilion stays a solid fill token", () => {
  it("keeps solid surfaces out of the accent set", () => {
    expect(solidSurfaceTokens.has("vermilion")).toBe(true);
    expect(accentTokens).not.toContain("vermilion");
  });

  it("scans every JS/TS module extension under apps/web/src", () => {
    const root = mkdtempSync(path.join(tmpdir(), "web-source-scan-"));
    try {
      const names = ["a.ts", "b.tsx", "c.mts", "d.cts", "e.js", "f.jsx", "g.mjs", "h.cjs"];
      for (const name of names) writeFileSync(path.join(root, name), 'className="text-vermilion"');
      const files = sourceFiles(root);
      expect(files.map((file) => path.basename(file)).sort(byCodeUnit)).toEqual([...names].sort(byCodeUnit));
      for (const file of files) {
        expect(vermilionUtilityHits(readFileSync(file, "utf8"))).toEqual(["text-vermilion"]);
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("allows vermilion only as a background fill across apps/web sources and stylesheets", () => {
    const violations: string[] = [];
    for (const file of scannedWebFiles()) {
      const relative = file.slice(WEB_ROOT.length + 1);
      const source = readFileSync(file, "utf8");
      if (file.endsWith(".css")) {
        for (const [line, hit] of cssVermilionHits(source)) violations.push(`${relative}:${line} ${hit}`);
        continue;
      }
      source.split("\n").forEach((line, index) => {
        for (const hit of vermilionUtilityHits(line)) violations.push(`${relative}:${index + 1} ${hit}`);
      });
    }
    expect(
      violations.join("\n") || "no violations",
      [
        "vermilion is a solid-fill token: its dark value is below AA for text and below 3:1 for non-text strokes.",
        "Only bg-vermilion solid fills may use the token; use ember (accent, contrast-gated in both themes) for text, borders, outlines, rings, decoration, gradients, and shadows.",
        "Violations:",
        ...violations,
      ].join("\n"),
    ).toBe("no violations");
  });

  it("scans stylesheet and markup assets that reach the built CSS bundle", () => {
    const files = scannedWebFiles();
    expect(files).toContain(path.join(WEB_ROOT, "index.html"));
    expect(files).toContain(path.join(SRC_ROOT, "index.css"));
  });

  it("bans non-fill vermilion references in stylesheets and allows fills and token definitions", () => {
    expect(cssVermilionHits(".badge { color: var(--color-vermilion); }")).toEqual([[1, "var(--color-vermilion)"]]);
    expect(cssVermilionHits(".badge { @apply text-vermilion; }")).toEqual([[1, "text-vermilion"]]);
    expect(cssVermilionHits(".badge { border: 1px solid var(--color-vermilion); }")).toEqual([
      [1, "var(--color-vermilion)"],
    ]);
    expect(cssVermilionHits(".badge { box-shadow: 0 0 0 2px var(--color-vermilion); }")).toEqual([
      [1, "var(--color-vermilion)"],
    ]);
    expect(cssVermilionHits(":root { --color-vermilion: #c1302a; }")).toEqual([]);
    expect(cssVermilionHits(":root { --color-vermilion-wash: rgb(193 48 42 / 0.14); }")).toEqual([]);
    expect(cssVermilionHits(".badge { background: var(--color-vermilion); }")).toEqual([]);
    expect(
      cssVermilionHits(".badge { background-image: linear-gradient(var(--color-vermilion), transparent); }"),
    ).toEqual([]);
    expect(cssVermilionHits(".badge { @apply bg-vermilion; }")).toEqual([]);
    expect(
      cssVermilionHits(".badge { color: var(--color-vermilion);\n  background: var(--color-vermilion); }"),
    ).toEqual([[1, "var(--color-vermilion)"]]);
  });

  it("flags the banned utility forms and allows solid fills", () => {
    expect(vermilionUtilityHits('className="text-vermilion"')).toEqual(["text-vermilion"]);
    expect(vermilionUtilityHits('className="focus-visible:outline-vermilion"')).toEqual(["outline-vermilion"]);
    expect(vermilionUtilityHits('className="border-flag/40 bg-vermilion text-comic-paper"')).toEqual([]);
    expect(vermilionUtilityHits('className="hover:bg-vermilion group-hover:bg-vermilion bg-vermilion/70"')).toEqual([]);
  });

  it.each([
    ["state variant", "hover:text-vermilion", ["text-vermilion"]],
    ["group state variant", "group-hover:text-vermilion", ["text-vermilion"]],
    ["important modifier", "!text-vermilion", ["text-vermilion"]],
    ["gradient stop", "bg-linear-to-r from-vermilion to-ember", ["from-vermilion"]],
    ["arbitrary var value", "text-[var(--color-vermilion)]", ["text-[var(--color-vermilion)]"]],
    ["shorthand var value", "text-(--color-vermilion)", ["text-(--color-vermilion)"]],
    ["arbitrary color value", "outline-[color:var(--color-vermilion)]", ["outline-[color:var(--color-vermilion)]"]],
    ["side border", "border-t-vermilion", ["border-t-vermilion"]],
    ["side divide", "divide-x-vermilion", ["divide-x-vermilion"]],
    ["ring offset", "ring-offset-vermilion", ["ring-offset-vermilion"]],
    ["decorated line style", "decoration-wavy-vermilion", ["decoration-wavy-vermilion"]],
    ["arbitrary shadow", "shadow-[0_0_0_2px_var(--color-vermilion)]", ["shadow-[0_0_0_2px_var(--color-vermilion)]"]],
  ])("bans vermilion %s utilities", (_name, className, expected) => {
    expect(vermilionUtilityHits(`className="${className}"`)).toEqual(expected);
  });

  it("allows only solid-fill vermilion utilities", () => {
    expect(vermilionUtilityHits('className="bg-vermilion bg-[var(--color-vermilion)] bg-(--color-vermilion)"')).toEqual(
      [],
    );
    expect(vermilionUtilityHits('className="bg-[linear-gradient(var(--color-vermilion),transparent)]"')).toEqual([]);
  });
});
