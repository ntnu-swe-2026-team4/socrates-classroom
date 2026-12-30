import { render } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { Turn } from "@/components/DialogueView";
import { setLocale } from "@/i18n";

const DIAGRAM_REPLY = [
  "這張圖呈現你的原則推到底的結果。",
  "```svg",
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><title>原則的推論</title><script>alert(1)</script><rect onclick="alert(2)" width="100" height="50" fill="url(#x)"/></svg>',
  "```",
].join("\n");

beforeEach(() => {
  setLocale("zh-TW");
});

test("#434: an assistant turn renders the diagram from a complete svg fence, sanitized", () => {
  const { container } = render(<Turn speaker="assistant" text={DIAGRAM_REPLY} />);
  expect(container.textContent).toContain("這張圖呈現你的原則推到底的結果。");
  const svg = container.querySelector("svg");
  expect(svg?.getAttribute("role")).toBe("img");
  expect(svg?.getAttribute("aria-label")).toBe("原則的推論");
  expect(container.querySelector("script")).toBeNull();
  expect(svg?.querySelector("rect")?.getAttribute("onclick")).toBeNull();
});

test("#434: hyphenated svg presentation attributes survive the React render boundary", () => {
  const reply = [
    "先看這張圖。",
    "```svg",
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><title>對比</title>',
    '<rect x="10" y="10" width="80" height="40" stroke-width="3" fill="none"/><text x="100" y="80" font-family="sans-serif" font-size="16" text-anchor="middle">A</text></svg>',
    "```",
  ].join("\n");
  const { container } = render(<Turn speaker="assistant" text={reply} />);
  const rect = container.querySelector("rect");
  const text = container.querySelector("text");
  expect(rect?.getAttribute("stroke-width")).toBe("3");
  expect(text?.getAttribute("font-family")).toBe("sans-serif");
  expect(text?.getAttribute("font-size")).toBe("16");
  expect(text?.getAttribute("text-anchor")).toBe("middle");
});

test("#434: an assistant turn without a fence stays plain prose", () => {
  const { container } = render(<Turn speaker="assistant" text="我不同意，因為你說的「決定」還沒有邊界。" />);
  expect(container.querySelector("svg")).toBeNull();
  expect(container.textContent).toContain("我不同意");
});

test("#434: a streaming draft shows an incomplete fence as text until it closes", () => {
  const { container } = render(
    <Turn speaker="assistant" caret text={'先看圖。\n```svg\n<svg xmlns="http://www.w3.org/2000/svg"><rect/>'} />,
  );
  expect(container.querySelector("svg")).toBeNull();
  expect(container.textContent).toContain("<svg");
});

test("#434: a user turn never parses fences into diagrams", () => {
  const { container } = render(<Turn speaker="user" text={DIAGRAM_REPLY} />);
  expect(container.querySelector("svg")).toBeNull();
  expect(container.textContent).toContain("```svg");
});

test("Socrates' reply is set in the sans stack and the student's in the display stack", () => {
  const reply = render(<Turn speaker="assistant" text="為什麼？" />);
  expect(reply.getByText("為什麼？").parentElement?.classList).toContain("font-comic-sans");
  reply.unmount();
  const student = render(<Turn speaker="user" text="我會拉桿。" />);
  expect(student.getByText("我會拉桿。").parentElement?.classList).toContain("font-serif");
});
