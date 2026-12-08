import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ChangelogHost } from "@/components/AppShell";
import { setLocale } from "@/i18n";
import {
  CHANGELOG_RELEASES,
  CURRENT_VERSION,
  compareSemver,
  openChangelog,
  releasesSince,
  resetChangelogMemory,
} from "@/lib/changelog";

beforeEach(() => {
  localStorage.clear();
  resetChangelogMemory();
  setLocale("zh-TW");
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  resetChangelogMemory();
});

describe("in-app changelog (#547)", () => {
  it("loads versioned releases directly from docs/changelog.md at build time", () => {
    expect(CHANGELOG_RELEASES.length).toBeGreaterThanOrEqual(2);
    expect(CURRENT_VERSION).toBe(CHANGELOG_RELEASES[0]?.version);
    expect(CHANGELOG_RELEASES.map((release) => release.version)).toEqual(expect.arrayContaining(["0.2.0", "0.1.0"]));
    for (let i = 1; i < CHANGELOG_RELEASES.length; i += 1) {
      const prev = CHANGELOG_RELEASES[i - 1];
      const curr = CHANGELOG_RELEASES[i];
      if (prev && curr) {
        expect(compareSemver(prev.version, curr.version)).toBeGreaterThan(0);
      }
    }
  });

  it("compares SemVer and returns only (lastSeen, current] releases in descending order", () => {
    expect(compareSemver("0.2.0", "0.1.9")).toBeGreaterThan(0);
    expect(compareSemver("1.0.0", "1.0.0-rc.1")).toBeGreaterThan(0);
    expect(compareSemver("1.0.0-rc.10", "1.0.0-rc.2")).toBeGreaterThan(0);
    expect(compareSemver("1.0.0-alpha.beta", "1.0.0-alpha.1")).toBeGreaterThan(0);
    expect(compareSemver("0.2.0", "0.2.0")).toBe(0);

    const sample = [
      { version: "0.4.0", date: "2026-12-10", body: "v4" },
      { version: "0.3.0", date: "2026-12-05", body: "v3" },
      { version: "0.2.0", date: "2026-11-29", body: "v2" },
      { version: "0.1.0", date: "2026-11-19", body: "v1" },
    ];
    expect(releasesSince(sample, "0.1.0", "0.3.0").map((r) => r.version)).toEqual(["0.3.0", "0.2.0"]);
    expect(releasesSince(sample, "0.3.0", "0.3.0")).toEqual([]);
    expect(releasesSince(sample, null, "0.3.0")).toEqual([]);
  });

  it("records baseline silently on first-ever visit without popping the dialog", () => {
    render(<ChangelogHost userId="fresh-user" tourActive={false} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem("changelog-seen:fresh-user")).toBe(CURRENT_VERSION);
  });

  it("auto-opens on upgrade when tour is inactive, renders markdown, and persists on dismiss", async () => {
    localStorage.setItem("changelog-seen:u1", "0.1.0");
    const { rerender } = render(<ChangelogHost userId="u1" tourActive={true} />);
    expect(screen.queryByRole("dialog")).toBeNull();

    rerender(<ChangelogHost userId="u1" tourActive={false} />);
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("本次更新內容");
    expect(dialog.textContent).toContain(`v${CURRENT_VERSION}`);
    expect(dialog.textContent).not.toContain("v0.1.0");

    fireEvent.click(screen.getByRole("button", { name: "檢視完整歷史" }));
    expect(screen.getByRole("dialog").textContent).toContain("v0.1.0");

    fireEvent.click(screen.getByRole("button", { name: "知道了" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem("changelog-seen:u1")).toBe(CURRENT_VERSION);
  });

  it("opens full release history manually and closes on Escape", async () => {
    localStorage.setItem("changelog-seen:u2", CURRENT_VERSION);
    render(<ChangelogHost userId="u2" tourActive={false} />);
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => openChangelog());
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("更新紀錄");
    expect(dialog.textContent).toContain(`v${CURRENT_VERSION}`);
    expect(dialog.textContent).toContain("v0.1.0");

    const githubLinks = screen.getAllByRole("link", { name: /在 GitHub 檢視/ });
    expect(githubLinks[0]?.getAttribute("href")).toBe(
      `https://github.com/ntnu-swe-2026-team4/socrates-classroom/releases/tag/v${CURRENT_VERSION}`,
    );

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
