import { describe, expect, it } from "vitest";
import {
  diagramSegmentsOf,
  hasOpenDiagramFence,
  stripDiagramBlocks,
  stripDiagramBlocksForSpeech,
} from "@socrates/contract";

function texts(segments: ReturnType<typeof diagramSegmentsOf>): string[] {
  return segments.map((segment) => (segment.kind === "text" ? segment.text : segment.svg));
}

describe("diagram fence grammar (#434)", () => {
  it("splits a trailing svg fence into prose plus diagram", () => {
    const segments = diagramSegmentsOf(
      '我不同意，理由如下。\n```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>\n```',
    );
    expect(segments).toEqual([
      { kind: "text", text: "我不同意，理由如下。" },
      { kind: "diagram", svg: '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>' },
    ]);
  });

  it("keeps text before and after a diagram in order", () => {
    const segments = diagramSegmentsOf("先看圖。\n```svg\n<a/>\n```\n上圖就是你說的原則。");
    expect(texts(segments)).toEqual(["先看圖。", "<a/>", "上圖就是你說的原則。"]);
  });

  it("returns one text segment when there is no fence", () => {
    expect(diagramSegmentsOf("只有文字。")).toEqual([{ kind: "text", text: "只有文字。" }]);
    expect(diagramSegmentsOf("")).toEqual([]);
    expect(diagramSegmentsOf("\n\n")).toEqual([]);
  });

  it("drops empty prose segments around diagrams", () => {
    expect(diagramSegmentsOf("```svg\n<b/>\n```")).toEqual([{ kind: "diagram", svg: "<b/>" }]);
    expect(diagramSegmentsOf("\n```svg\n<b/>\n```\n")).toEqual([{ kind: "diagram", svg: "<b/>" }]);
  });

  it("treats an unterminated fence as text, not a diagram", () => {
    expect(diagramSegmentsOf("話還沒說完\n```svg\n<svg/>")).toEqual([
      { kind: "text", text: "話還沒說完\n```svg\n<svg/>" },
    ]);
  });

  it("matches the svg info case-insensitively with surrounding blanks", () => {
    const segments = diagramSegmentsOf("```SVG  \n<c/>\n```");
    expect(segments).toEqual([{ kind: "diagram", svg: "<c/>" }]);
  });

  it("supports CRLF input and longer fences", () => {
    const segments = diagramSegmentsOf("前\r\n````svg\r\n<d/>\r\n````\r\n後");
    expect(segments).toEqual([
      { kind: "text", text: "前" },
      { kind: "diagram", svg: "<d/>" },
      { kind: "text", text: "後" },
    ]);
  });

  it("allows up to three leading spaces on fence lines", () => {
    expect(diagramSegmentsOf("   ```svg\n<e/>\n   ```")).toEqual([{ kind: "diagram", svg: "<e/>" }]);
  });

  it("does not treat other languages or stray fences as diagrams", () => {
    expect(diagramSegmentsOf("```python\nprint(1)\n```")).toEqual([{ kind: "text", text: "```python\nprint(1)\n```" }]);
    expect(diagramSegmentsOf("```\n<f/>\n```")).toEqual([{ kind: "text", text: "```\n<f/>\n```" }]);
  });

  it("does not start a diagram behind prose on the same line", () => {
    expect(diagramSegmentsOf("如這句 ```svg\n<svg/>\n```")).toEqual([
      { kind: "text", text: "如這句 ```svg\n<svg/>\n```" },
    ]);
    expect(hasOpenDiagramFence("如這句 ```svg\n<svg/>")).toBe(false);
  });

  it("closes the fence at a line with trailing blanks and resumes prose on the next line", () => {
    expect(diagramSegmentsOf("```svg\n<f/>\n```  \n後")).toEqual([
      { kind: "diagram", svg: "<f/>" },
      { kind: "text", text: "後" },
    ]);
    expect(hasOpenDiagramFence("```svg\n<f/>\n```  ")).toBe(false);
  });

  it("extracts every diagram in order with the prose between them", () => {
    const segments = diagramSegmentsOf("甲\n```svg\n<g/>\n```\n乙\n```svg\n<h/>\n```\n丙");
    expect(segments).toEqual([
      { kind: "text", text: "甲" },
      { kind: "diagram", svg: "<g/>" },
      { kind: "text", text: "乙" },
      { kind: "diagram", svg: "<h/>" },
      { kind: "text", text: "丙" },
    ]);
  });

  it("closes the diagram at the first fence line inside the body", () => {
    const segments = diagramSegmentsOf("```svg\n<i/>\n```\n```junk\n```");
    expect(segments).toEqual([
      { kind: "diagram", svg: "<i/>" },
      { kind: "text", text: "```junk\n```" },
    ]);
  });

  it("keeps interior blank lines and indentation of the diagram body", () => {
    const segments = diagramSegmentsOf('```svg\n<svg>\n  <rect x="0"/>\n</svg>\n```');
    expect(segments).toEqual([{ kind: "diagram", svg: '<svg>\n  <rect x="0"/>\n</svg>' }]);
  });

  it("stripDiagramBlocks yields prose only, joined with a blank line", () => {
    expect(stripDiagramBlocks("甲\n```svg\n<g/>\n```\n\n乙")).toBe("甲\n\n乙");
    expect(stripDiagramBlocks("```svg\n<g/>\n```")).toBe("");
    expect(stripDiagramBlocks("純文字")).toBe("純文字");
    expect(stripDiagramBlocks("```python\nprint(1)\n```")).toBe("```python\nprint(1)\n```");
  });

  it("hasOpenDiagramFence reports an svg fence with no closing line", () => {
    expect(hasOpenDiagramFence("甲\n```svg\n<g/>")).toBe(true);
    expect(hasOpenDiagramFence("```svg\n<g/>\n```\n乙")).toBe(false);
    expect(hasOpenDiagramFence("```svg\n<g/>\n```\n```svg\n<h/>")).toBe(true);
    expect(hasOpenDiagramFence("純文字")).toBe(false);
    expect(hasOpenDiagramFence("```python\nprint(1)\n```")).toBe(false);
    expect(hasOpenDiagramFence("\r\n```svg\r\n<g/>\r\n")).toBe(true);
  });

  it("stripDiagramBlocksForSpeech also drops an unterminated fence, never leaking its source", () => {
    expect(stripDiagramBlocksForSpeech("先說。\n```svg\n<svg><rect/>")).toBe("先說。");
    expect(stripDiagramBlocksForSpeech("```svg\n<svg><rect/>")).toBe("");
    expect(stripDiagramBlocksForSpeech("甲\n```svg\n<g/>\n```\n\n乙")).toBe("甲\n\n乙");
    expect(stripDiagramBlocksForSpeech("純文字")).toBe("純文字");
    expect(stripDiagramBlocksForSpeech("話還沒說完\n```svg\n<g/>\n還在畫")).toBe("話還沒說完");
    expect(stripDiagramBlocksForSpeech("\r\n```svg\r\n<g/>\r\n")).toBe("");
  });
});
