import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const SRC_ROOT = join(import.meta.dirname, "../../");

const DIALOGUE_SURFACES = [
  "components/AppShell.tsx",
  "components/CompactNav.tsx",
  "components/ChatLayout.tsx",
  "components/DialogueView.tsx",
  "components/TermPanel.tsx",
  "components/BtwPanel.tsx",
  "components/OnboardingTour.tsx",
  "components/JoinCodeModal.tsx",
  "routes/dialogue.tsx",
  "routes/chat.tsx",
  "routes/chat.index.tsx",
  "routes/chat.$chatId.tsx",
  "routes/try.tsx",
];

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("#1033: dialogue and shell surfaces never size overlays with 100vw (classic Windows scrollbar width)", () => {
  const violations = DIALOGUE_SURFACES.flatMap((relative) => {
    const source = read(join(SRC_ROOT, relative));
    return source
      .split("\n")
      .flatMap((line, index) => (line.includes("100vw") ? [`${relative}:${index + 1} ${line.trim()}`] : []));
  });
  expect(violations).toEqual([]);
});

test("#1033: rail scroll regions reserve the classic scrollbar gutter and use theme-safe thumb colors", () => {
  const css = read(join(SRC_ROOT, "index.css"));
  expect(css).toMatch(/\.rail-scroll\s*\{[^}]*scrollbar-gutter:\s*stable;/);
  expect(css).not.toMatch(/\.stream-scroll\s*\{[^}]*scrollbar-color:\s*var\(--color-line-strong\)/);
  expect(css).toContain("scrollbar-color: color-mix(in srgb, var(--color-ink-faint) 55%, transparent) transparent;");
});

test("#1033: shell and rail styles stay free of sticky rail overlays and fixed rail item widths", () => {
  const shell = read(join(SRC_ROOT, "components/AppShell.tsx"));
  const navStyle = read(join(SRC_ROOT, "components/navStyle.tsx"));
  expect(shell).toContain("data-rail-scroll");
  expect(shell).toContain("rail-scroll");
  expect(shell).not.toContain("sticky top-0");
  expect(shell).not.toContain("sticky bottom-0");
  expect(shell).not.toContain("w-[88px]");
  expect(shell).not.toMatch(/(?<![\w-])w-\[76px\]/);
  expect(navStyle).not.toContain("w-[76px]");
  expect(read(join(SRC_ROOT, "components/DialogueView.tsx"))).toContain(
    "stream-scroll min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto",
  );
  expect(read(join(SRC_ROOT, "components/ChatLayout.tsx"))).toContain("overflow-hidden");
});
