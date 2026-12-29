import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";
import { Diagram } from "@/components/Diagram";
import { dialogueSegmentsOf, plainSegmentOf, sanitizedDiagramOf, type DialogueSegment } from "@/lib/diagram";
import { setLocale } from "@/i18n";

const PREFIX = "t-";

const SIMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
  <title>電車難題示意圖</title>
  <defs>
    <linearGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
    <marker id="arrow" refX="1" refY="1" markerWidth="2" markerHeight="2" orient="auto"><path d="M0 0L2 1L0 2z"/></marker>
    <clipPath id="clip"><rect width="10" height="10"/></clipPath>
    <symbol id="node"><rect width="10" height="10"/></symbol>
  </defs>
  <g font-family="sans-serif" font-size="20" text-anchor="middle">
    <rect x="10" y="10" width="100" height="40" fill="url(#g)" stroke="#333" stroke-width="2"/>
    <line x1="110" y1="30" x2="200" y2="30" stroke="#333" marker-end="url(#arrow)"/>
    <text x="120" y="80">雷德<span font-size="12">小字</span></text>
    <rect width="20" height="20" clip-path="url(#clip)"/>
    <use href="#node" x="0" y="0"/>
    <use xlink:href="#node" x="30" y="0"/>
  </g>
</svg>`;

beforeEach(() => {
  setLocale("zh-TW");
});

describe("sanitizedDiagramOf (#434)", () => {
  test("keeps the svg structure, presentation attributes and url references", () => {
    const diagram = sanitizedDiagramOf(SIMPLE_SVG, PREFIX);
    expect(diagram).not.toBeNull();
    expect(diagram?.label).toBe("電車難題示意圖");
    expect(diagram?.root.tag).toBe("svg");
    expect(diagram?.root.attrs.viewBox).toBe("0 0 640 400");
    const g = diagram?.root.children.find((child) => child.kind === "element" && child.tag === "g");
    expect(g?.kind === "element" && g.attrs["font-family"]).toBe("sans-serif");
    const rects = diagram?.root.children.flatMap((child) => (child.kind === "element" ? child.children : []));
    const filled = rects?.find((child) => child.kind === "element" && child.attrs.fill?.startsWith("url(#"));
    expect(filled?.kind === "element" && filled.attrs.fill).toMatch(/^url\(#t-\d+\)$/);
  });

  test("renames every id and rewrites all fragment references consistently", () => {
    const diagram = sanitizedDiagramOf(SIMPLE_SVG, PREFIX);
    expect(diagram).not.toBeNull();
    const source = JSON.stringify(diagram?.root);
    expect(source).not.toContain('"id":"g"');
    expect(source).not.toContain('"id":"arrow"');
    expect(source).not.toContain("url(#g)");
    expect(source).not.toContain("url(#arrow)");
    expect(source).not.toContain('href="#node"');
    const ids = [...source.matchAll(/"id":"(t-\d+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(source).toContain(`#${id}`);
  });

  test("normalizes xlink:href into href on use elements", () => {
    const diagram = sanitizedDiagramOf(SIMPLE_SVG, PREFIX);
    const uses = diagram?.root.children
      .flatMap((child) => (child.kind === "element" ? child.children : []))
      .filter((child) => child.kind === "element" && child.tag === "use");
    expect(uses?.map((child) => (child.kind === "element" ? child.attrs.href : ""))).toEqual(
      expect.arrayContaining([expect.stringMatching(/^#t-\d+$/)]),
    );
  });

  test("drops scripts, foreign content, event handlers, style and class attributes", () => {
    const hostile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
      <script>alert(1)</script>
      <foreignObject><div>hi</div></foreignObject>
      <rect onclick="alert(2)" onload="alert(3)" style="position:fixed" class="fixed" width="10" height="10"/>
      <a href="javascript:alert(4)"><text x="1" y="1">x</text></a>
    </svg>`;
    const diagram = sanitizedDiagramOf(hostile, PREFIX);
    expect(diagram).not.toBeNull();
    const source = JSON.stringify(diagram);
    expect(source).not.toContain("script");
    expect(source).not.toContain("foreignObject");
    expect(source).not.toContain("alert");
    expect(source).not.toContain("style");
    expect(source).not.toContain("class");
    expect(source).not.toContain("position:fixed");
  });

  test("rejects non-fragment urls in paint, reference and href attributes", () => {
    const hostile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
      <rect fill="url(https://evil.example/paint)" stroke="url(javascript:x)" width="10" height="10"/>
      <rect clip-path="url(https://evil.example/clip)" mask="url(https://evil.example/mask)" width="10" height="10"/>
      <use href="https://evil.example/node"/>
      <use xlink:href="https://evil.example/node2"/>
      <image href="https://evil.example/img.png"/>
    </svg>`;
    const source = JSON.stringify(sanitizedDiagramOf(hostile, PREFIX));
    expect(source).not.toContain("evil.example");
    expect(source).not.toContain("image");
  });

  test("keeps text nodes inside text elements", () => {
    const diagram = sanitizedDiagramOf(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text x="1" y="2">同意<tspan>之後</tspan></text></svg>`,
      PREFIX,
    );
    const text = diagram?.root.children[0];
    expect(text?.kind === "element" && JSON.stringify(text.children)).toContain("同意");
    expect(text?.kind === "element" && JSON.stringify(text.children)).toContain("之後");
  });

  test("returns null for invalid xml, non-svg roots and oversized sources", () => {
    expect(sanitizedDiagramOf("<svg><rect></svg>", PREFIX)).toBeNull();
    expect(sanitizedDiagramOf("not xml at all", PREFIX)).toBeNull();
    expect(sanitizedDiagramOf("<div>nope</div>", PREFIX)).toBeNull();
    expect(sanitizedDiagramOf("", PREFIX)).toBeNull();
    expect(
      sanitizedDiagramOf(`<svg xmlns="http://www.w3.org/2000/svg">${"x".repeat(100_001)}</svg>`, PREFIX),
    ).toBeNull();
  });

  test("gives duplicate source ids distinct rewritten ids while references keep resolving to the first", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
      <defs><linearGradient id="dup"><stop offset="0" stop-color="#fff"/></linearGradient></defs>
      <rect id="dup" width="10" height="10"/>
      <use href="#dup"/>
      <rect fill="url(#dup)" width="10" height="10"/>
    </svg>`;
    const diagram = sanitizedDiagramOf(svg, PREFIX);
    expect(diagram).not.toBeNull();
    const source = JSON.stringify(diagram?.root);
    const ids = [...source.matchAll(/"id":"(t-\d+)"/g)].map((match) => match[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(source).toContain(`"href":"#${ids[0]}"`);
    expect(source).toContain(`"fill":"url(#${ids[0]})"`);
  });

  test("yields distinct id spaces for different prefixes so coexisting diagrams cannot collide", () => {
    const one = sanitizedDiagramOf(SIMPLE_SVG, "a-");
    const two = sanitizedDiagramOf(SIMPLE_SVG, "b-");
    const idsOf = (diagram: typeof one): string[] =>
      [...JSON.stringify(diagram?.root).matchAll(/"id":"([^"]+)"/g)].flatMap((match) => match.slice(1));
    expect(idsOf(one).every((id) => id.startsWith("a-"))).toBe(true);
    expect(idsOf(two).every((id) => id.startsWith("b-"))).toBe(true);
  });
});

describe("dialogueSegmentsOf (#434)", () => {
  test("renders complete svg fences as diagrams and keeps prose text", () => {
    const segments = dialogueSegmentsOf(
      '先看圖。\n```svg\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><title>圖</title></svg>\n```\n圖完了。',
      PREFIX,
    );
    expect(segments.map((segment) => segment.kind)).toEqual(["text", "diagram", "text"]);
    expect(segments[0]?.kind === "text" && segments[0].text).toBe("先看圖。");
    expect(segments[2]?.kind === "text" && segments[2].text).toBe("圖完了。");
    expect(segments[1]?.kind === "diagram" && segments[1].diagram.label).toBe("圖");
  });

  test("degrades an invalid diagram to its raw source as text", () => {
    const segments = dialogueSegmentsOf("```svg\n<svg><broken</svg>\n```", PREFIX);
    expect(segments).toEqual([{ kind: "text", at: 0, text: "<svg><broken</svg>" }]);
  });

  test("keeps unterminated fences and other languages as plain text", () => {
    expect(dialogueSegmentsOf("還在畫\n```svg\n<svg/>", PREFIX)).toEqual([
      { kind: "text", at: 0, text: "還在畫\n```svg\n<svg/>" },
    ]);
    expect(dialogueSegmentsOf("```python\nx = 1\n```", PREFIX)).toEqual([
      { kind: "text", at: 0, text: "```python\nx = 1\n```" },
    ]);
  });

  test("caps the number of diagrams per reply and degrades excess fences to text", () => {
    const fence = (index: number): string =>
      `\`\`\`svg\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><title>圖 ${index}</title></svg>\n\`\`\``;
    const segments = dialogueSegmentsOf(Array.from({ length: 6 }, (_value, index) => fence(index)).join("\n"), PREFIX);
    const diagrams = segments.filter((segment) => segment.kind === "diagram");
    const texts = segments.filter((segment) => segment.kind === "text");
    expect(diagrams).toHaveLength(4);
    expect(texts).toHaveLength(2);
    expect(texts.every((segment) => segment.kind === "text" && segment.text.includes("<svg"))).toBe(true);
  });

  test("caps total diagram source length and degrades excess diagrams to text", () => {
    const big = (label: string): string =>
      `\`\`\`svg\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><title>${label}</title><desc>${"x".repeat(80_000)}</desc></svg>\n\`\`\``;
    const segments = dialogueSegmentsOf([big("甲"), big("乙"), big("丙")].join("\n"), PREFIX);
    const diagrams = segments.filter((segment) => segment.kind === "diagram");
    const texts = segments.filter((segment) => segment.kind === "text");
    expect(diagrams).toHaveLength(2);
    expect(texts.some((segment) => segment.kind === "text" && segment.text.includes("丙"))).toBe(true);
  });

  test("plainSegmentOf keeps user text verbatim without diagram parsing", () => {
    const segments: DialogueSegment[] = plainSegmentOf("```svg\n<svg><rect/></svg>\n```");
    expect(segments).toEqual([{ kind: "text", at: 0, text: "```svg\n<svg><rect/></svg>\n```" }]);
    expect(plainSegmentOf("   ")).toEqual([]);
  });
});

describe("Diagram rendering (#434)", () => {
  test("renders the sanitized tree with an accessible name from the title", () => {
    const diagram = sanitizedDiagramOf(SIMPLE_SVG, PREFIX);
    if (!diagram) throw new Error("the sanitizer rejected a valid diagram");
    const { container } = render(<Diagram diagram={diagram} />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("role")).toBe("img");
    expect(svg?.getAttribute("aria-label")).toBe("電車難題示意圖");
    expect(svg?.getAttribute("viewBox")).toBe("0 0 640 400");
    expect(svg?.getAttribute("class")).toContain("w-full");
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).toContain("雷德");
  });

  test("falls back to the localized diagram label when there is no title", () => {
    const diagram = sanitizedDiagramOf('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>', PREFIX);
    if (!diagram) throw new Error("the sanitizer rejected a valid diagram");
    const { container } = render(<Diagram diagram={diagram} />);
    expect(container.querySelector("svg")?.getAttribute("aria-label")).toBe("示意圖");
  });

  test("renders a transparent diagram inside an explicit light surface in dark mode (#1026)", () => {
    const transparent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
      <title>透明示意圖</title>
      <line x1="0" y1="0" x2="640" y2="400" stroke="#1a1a1a" stroke-width="4"/>
      <text x="20" y="40" fill="#1a1a1a" font-family="sans-serif">立場 A</text>
    </svg>`;
    const diagram = sanitizedDiagramOf(transparent, PREFIX);
    if (!diagram) throw new Error("the sanitizer rejected a valid diagram");
    const { container } = render(<Diagram diagram={diagram} />);
    const surface = container.firstElementChild;
    expect(surface?.tagName).toBe("DIV");
    const classes = surface?.getAttribute("class")?.split(/\s+/) ?? [];
    expect(classes).toContain("bg-comic-paper");
    expect(classes).toContain("text-comic-ink");
    expect(classes).toContain("p-card");
    expect(classes).toContain("[color-scheme:light]");
    expect(classes).not.toContain("bg-card");
    expect(surface?.innerHTML).not.toContain("<rect");
    const svg = surface?.querySelector("svg");
    expect(svg?.querySelector("line")?.getAttribute("stroke")).toBe("#1a1a1a");
    expect(svg?.querySelector("text")?.getAttribute("fill")).toBe("#1a1a1a");
  });

  test("keeps the static comic paper surface outside the dark theme overrides (#1026)", () => {
    const css = readFileSync(join(import.meta.dirname, "../index.css"), "utf8");
    const dark = css.match(/\[data-theme="dark"\]\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(css).toContain("--color-comic-paper: #ffffff;");
    expect(dark).not.toContain("--color-comic-paper");
    expect(dark).toMatch(/--color-card:\s*#[0-9a-f]{6};/i);
  });
});
