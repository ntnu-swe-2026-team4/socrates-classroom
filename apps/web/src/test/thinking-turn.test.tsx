import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { ThinkingTurn } from "@/components/DialogueView";
import { setLocale } from "@/i18n";

test("#438: the transcript shows a thinking row with its label while the reply is awaited", () => {
  setLocale("zh-TW");
  const { container } = render(<ThinkingTurn />);
  expect(container.textContent).toContain("思考中…");
  expect(container.querySelector('[data-dot-matrix="sparkle"]')).not.toBeNull();
  expect(container.querySelectorAll('[data-dot-matrix="sparkle"] i')).toHaveLength(9);
});
