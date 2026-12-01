import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  CHANGELOG_CATEGORIES,
  extractRelease,
  parseChangelog,
  parseFragment,
  releaseFromDirectory,
  renderReleaseSection,
  sanitizeSlug,
  validateDirectory,
} from "../../../../scripts/changelog.ts";

const tempDirs: string[] = [];

function makeTempWorkspace(): { root: string; fragmentsDir: string; changelogPath: string } {
  const root = mkdtempSync(join(tmpdir(), "changelog-test-"));
  tempDirs.push(root);
  const fragmentsDir = join(root, "docs", "changelog.d");
  mkdirSync(fragmentsDir, { recursive: true });
  const changelogPath = join(root, "docs", "changelog.md");
  return { root, fragmentsDir, changelogPath };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("changelog fragment parser & release compiler (#546)", () => {
  it("parses valid <slug>.<category>.md fragments across all Immich categories", () => {
    for (const category of CHANGELOG_CATEGORIES) {
      const parsed = parseFragment(`100-${category}.${category}.md`, `- Added ${category} entry (#100)\n`);
      expect(parsed).toEqual({
        filename: `100-${category}.${category}.md`,
        category,
        body: `- Added ${category} entry (#100)`,
      });
    }
  });

  it("rejects fragments with invalid filenames, unknown categories, or empty bodies", () => {
    expect(() => parseFragment("bad.md", "- missing category suffix")).toThrow(/invalid filename/i);
    expect(() => parseFragment("100-x.random.md", "- hi")).toThrow(/category/i);
    expect(() => parseFragment("100-x.feature.md", "   \n")).toThrow(/empty/i);
  });

  it("sanitizes changelog:new slugs so generated filenames always pass validation", () => {
    expect(sanitizeSlug("#548-xxx")).toBe("548-xxx");
    expect(sanitizeSlug("  ---foo bar/baz.md--- ")).toBe("foo-bar-baz");
    const filename = `${sanitizeSlug("#548-xxx")}.feature.md`;
    expect(parseFragment(filename, "- valid")).toMatchObject({ filename: "548-xxx.feature.md", category: "feature" });
    expect(() => sanitizeSlug("###---")).toThrow(/alphanumeric/i);
  });

  it("renders release sections in Immich category order with compare link", () => {
    const section = renderReleaseSection({
      version: "0.3.0",
      date: "2026-12-01",
      prevVersion: "0.2.0",
      fragments: [
        { filename: "b-fix.md", category: "bugfix", body: "- Fix socket reconnect (#501)" },
        { filename: "a-feat.md", category: "feature", body: "- Add changelog modal (#547)" },
        { filename: "0-highlight.md", category: "highlight", body: "本次版本導入全新更新通知與遠端測試環境。" },
        { filename: "a-fix.md", category: "bugfix", body: "- Fix avatar cropper (#500)" },
      ],
    });

    const highlightIdx = section.indexOf("### ✨ Highlights");
    const featIdx = section.indexOf("### 🚀 Features");
    const fixIdx = section.indexOf("### 🐛 Bug Fixes");
    expect(highlightIdx).toBeGreaterThan(-1);
    expect(featIdx).toBeGreaterThan(highlightIdx);
    expect(fixIdx).toBeGreaterThan(featIdx);
    expect(section).toContain("## [v0.3.0] - 2026-12-01");
    expect(section.indexOf("Fix avatar cropper")).toBeLessThan(section.indexOf("Fix socket reconnect"));
    expect(section).toContain(
      "**Full Changelog**: https://github.com/ntnu-swe-2026-team4/socrates-classroom/compare/v0.2.0...v0.3.0",
    );
  });

  it("rejects invalid SemVer versions", () => {
    expect(() =>
      renderReleaseSection({
        version: "2026-12",
        date: "2026-12-01",
        fragments: [{ filename: "a.md", category: "feature", body: "- x" }],
      }),
    ).toThrow(/semver/i);
  });

  it("parses versioned changelog and extracts a single version body for GitHub Release", () => {
    const sample = [
      "# Changelog（變更紀錄）",
      "",
      "> 由 `docs/changelog.d/` 切版彙整。",
      "",
      "## [v0.2.0] - 2026-11-29",
      "",
      "### 🚀 Features",
      "",
      "- Feature B",
      "",
      "## [v0.1.0] - 2026-11-19",
      "",
      "### 🚀 Features",
      "",
      "- Feature A",
      "",
    ].join("\n");

    const parsed = parseChangelog(sample);
    expect(parsed.releases.map((r) => ({ version: r.version, date: r.date }))).toEqual([
      { version: "0.2.0", date: "2026-11-29" },
      { version: "0.1.0", date: "2026-11-19" },
    ]);

    const notes = extractRelease(sample, "v0.2.0");
    expect(notes).toContain("### 🚀 Features");
    expect(notes).toContain("- Feature B");
    expect(notes).not.toContain("- Feature A");
  });

  it("compiles fragments into changelog, preserves history, deletes fragments, and blocks duplicates/empty", () => {
    const { fragmentsDir, changelogPath } = makeTempWorkspace();
    writeFileSync(
      changelogPath,
      "# Changelog\n\n> Header.\n\n## [v0.2.0] - 2026-11-29\n\n### 🚀 Features\n\n- Old feature\n",
    );

    expect(() =>
      releaseFromDirectory({
        version: "0.3.0",
        date: "2026-12-01",
        fragmentsDir,
        changelogPath,
      }),
    ).toThrow(/no unreleased fragments/i);

    writeFileSync(join(fragmentsDir, "544-dev.enhancement.md"), "- Dev server mode (#544)\n");
    writeFileSync(join(fragmentsDir, "546-cl.feature.md"), "- Fragment pipeline (#546)\n");
    writeFileSync(join(fragmentsDir, ".gitkeep"), "");

    expect(() =>
      releaseFromDirectory({
        version: "0.2.0",
        date: "2026-12-01",
        fragmentsDir,
        changelogPath,
      }),
    ).toThrow(/already exists/i);

    const output = releaseFromDirectory({
      version: "0.3.0",
      date: "2026-12-01",
      fragmentsDir,
      changelogPath,
    });

    expect(output.version).toBe("0.3.0");
    expect(readdirSync(fragmentsDir)).toEqual([".gitkeep"]);

    const updated = readFileSync(changelogPath, "utf8");
    const parsed = parseChangelog(updated);
    expect(parsed.releases.map((r) => r.version)).toEqual(["0.3.0", "0.2.0"]);
    expect(updated).toContain("- Old feature");
    expect(updated).toContain("- Dev server mode (#544)");
    expect(updated).toContain("- Fragment pipeline (#546)");
    expect(updated).toContain("compare/v0.2.0...v0.3.0");
  });

  it("validates the repository's real docs/changelog.md and docs/changelog.d/", () => {
    const repoRoot = resolve(import.meta.dirname, "../../../..");
    const result = validateDirectory({
      fragmentsDir: join(repoRoot, "docs", "changelog.d"),
      changelogPath: join(repoRoot, "docs", "changelog.md"),
    });
    expect(result.releases.length).toBeGreaterThanOrEqual(2);
    expect(result.releases.at(-1)?.version).toBe("0.1.0");
  });
});
