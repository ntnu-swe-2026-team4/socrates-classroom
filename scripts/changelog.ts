import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const CHANGELOG_CATEGORIES = [
  "highlight",
  "breaking",
  "deprecated",
  "security",
  "feature",
  "enhancement",
  "bugfix",
  "documentation",
  "translation",
] as const;

export type ChangelogCategory = (typeof CHANGELOG_CATEGORIES)[number];

export const CATEGORY_HEADINGS: Record<ChangelogCategory, string> = {
  highlight: "### ✨ Highlights",
  breaking: "### 🚨 Breaking Changes",
  deprecated: "### 🫥 Deprecated Changes",
  security: "### 🔒 Security",
  feature: "### 🚀 Features",
  enhancement: "### 🌟 Enhancements",
  bugfix: "### 🐛 Bug Fixes",
  documentation: "### 📚 Documentation",
  translation: "### 🌐 Translations",
};

const DEFAULT_REPO = "ntnu-swe-2026-team4/socrates-classroom";
const SEMVER_RE = /^v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const RELEASE_HEADING_RE = /^## \[v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\] - (\d{4}-\d{2}-\d{2})$/;
const FRAGMENT_NAME_RE = /^([a-zA-Z0-9][a-zA-Z0-9_-]*)\.([a-z]+)\.md$/;

export interface ChangelogFragment {
  filename: string;
  category: ChangelogCategory;
  body: string;
}

export interface ParsedRelease {
  version: string;
  date: string;
  body: string;
  raw: string;
}

export interface ParsedChangelog {
  header: string;
  releases: ParsedRelease[];
}

function isChangelogCategory(value: string): value is ChangelogCategory {
  return CHANGELOG_CATEGORIES.some((category) => category === value);
}

export function normalizeSemver(input: string): string {
  const match = SEMVER_RE.exec(input.trim());
  const normalized = match?.[1];
  if (!normalized) {
    throw new Error(`Invalid SemVer version "${input}". Expected format: X.Y.Z or vX.Y.Z`);
  }
  return normalized;
}

export function sanitizeSlug(input: string): string {
  const cleaned = input
    .trim()
    .replace(/^[-_]+|[-_]+$/g, "")
    .replace(/\.md$/i, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
  if (!cleaned) {
    throw new Error(`Invalid fragment slug "${input}". Must contain at least one alphanumeric character`);
  }
  return cleaned;
}

export function parseFragment(filename: string, raw: string): ChangelogFragment {
  const match = FRAGMENT_NAME_RE.exec(filename);
  if (!match) {
    throw new Error(
      `Fragment "${filename}" has an invalid filename. Expected "<slug>.<category>.md" where category is one of: ${CHANGELOG_CATEGORIES.join(", ")}`,
    );
  }
  const categoryRaw = match[2] ?? "";
  if (!isChangelogCategory(categoryRaw)) {
    throw new Error(
      `Fragment "${filename}" has invalid category "${categoryRaw}". Allowed: ${CHANGELOG_CATEGORIES.join(", ")}`,
    );
  }
  const body = raw.replace(/\r\n/g, "\n").trim();
  if (!body) {
    throw new Error(`Fragment "${filename}" has an empty body`);
  }

  return { filename, category: categoryRaw, body };
}

export function renderReleaseSection(options: {
  version: string;
  date: string;
  fragments: ChangelogFragment[];
  prevVersion?: string;
  repo?: string;
}): string {
  const version = normalizeSemver(options.version);
  if (!DATE_RE.test(options.date)) {
    throw new Error(`Invalid release date "${options.date}". Expected YYYY-MM-DD`);
  }

  const byCategory = new Map<ChangelogCategory, ChangelogFragment[]>();
  for (const fragment of options.fragments) {
    const list = byCategory.get(fragment.category) ?? [];
    list.push(fragment);
    byCategory.set(fragment.category, list);
  }

  const lines: string[] = [`## [v${version}] - ${options.date}`];

  for (const category of CHANGELOG_CATEGORIES) {
    const items = byCategory.get(category);
    if (!items || items.length === 0) continue;
    items.sort((a, b) => a.filename.localeCompare(b.filename));
    lines.push("", CATEGORY_HEADINGS[category], "");
    for (const item of items) {
      lines.push(item.body);
    }
  }

  if (options.prevVersion) {
    const prev = normalizeSemver(options.prevVersion);
    const repo = options.repo ?? DEFAULT_REPO;
    lines.push("", `**Full Changelog**: https://github.com/${repo}/compare/v${prev}...v${version}`);
  }

  return lines.join("\n");
}

export function parseChangelog(markdown: string): ParsedChangelog {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const headerLines: string[] = [];
  const releases: ParsedRelease[] = [];
  const seenVersions = new Set<string>();

  let current: { version: string; date: string; heading: string; bodyLines: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    const body = current.bodyLines.join("\n").trim();
    const raw = body ? `${current.heading}\n\n${body}` : current.heading;
    releases.push({ version: current.version, date: current.date, body, raw });
    current = null;
  };

  for (const line of lines) {
    if (line.startsWith("## ")) {
      const match = RELEASE_HEADING_RE.exec(line);
      if (!match) {
        throw new Error(`Invalid release heading "${line}". Expected "## [vX.Y.Z] - YYYY-MM-DD"`);
      }
      const version = match[1];
      const date = match[2];
      if (!version || !date) {
        throw new Error(`Invalid release heading "${line}"`);
      }
      if (seenVersions.has(version)) {
        throw new Error(`Duplicate release version "v${version}" in changelog`);
      }
      seenVersions.add(version);
      flush();
      current = { version, date, heading: line, bodyLines: [] };
      continue;
    }

    if (current) {
      current.bodyLines.push(line);
    } else {
      headerLines.push(line);
    }
  }
  flush();

  return { header: headerLines.join("\n").trimEnd(), releases };
}

export function extractRelease(markdown: string, versionInput: string): string {
  const version = normalizeSemver(versionInput);
  const parsed = parseChangelog(markdown);
  const found = parsed.releases.find((release) => release.version === version);
  if (!found) {
    throw new Error(`Release "v${version}" not found in changelog`);
  }
  return found.body;
}

export function readFragmentsFromDirectory(fragmentsDir: string): ChangelogFragment[] {
  if (!existsSync(fragmentsDir)) return [];
  const entries = readdirSync(fragmentsDir)
    .filter((name) => name.endsWith(".md") && !name.startsWith(".") && name.toLowerCase() !== "readme.md")
    .sort((a, b) => a.localeCompare(b));
  return entries.map((filename) => parseFragment(filename, readFileSync(join(fragmentsDir, filename), "utf8")));
}

export function validateDirectory(options: { fragmentsDir: string; changelogPath: string }): {
  fragments: ChangelogFragment[];
  releases: ParsedRelease[];
} {
  const fragments = readFragmentsFromDirectory(options.fragmentsDir);
  const parsed = parseChangelog(readFileSync(options.changelogPath, "utf8"));
  if (parsed.releases.length === 0) {
    throw new Error(`Changelog "${options.changelogPath}" contains no versioned releases`);
  }
  return { fragments, releases: parsed.releases };
}

export function releaseFromDirectory(options: {
  version: string;
  date: string;
  fragmentsDir: string;
  changelogPath: string;
  allowEmpty?: boolean;
  dryRun?: boolean;
  repo?: string;
}): { version: string; section: string; consumed: string[] } {
  const version = normalizeSemver(options.version);
  const fragments = readFragmentsFromDirectory(options.fragmentsDir);
  if (fragments.length === 0 && !options.allowEmpty) {
    throw new Error(`No unreleased fragments found in "${options.fragmentsDir}"`);
  }

  const currentMarkdown = readFileSync(options.changelogPath, "utf8");
  const parsed = parseChangelog(currentMarkdown);
  if (parsed.releases.some((release) => release.version === version)) {
    throw new Error(`Version "v${version}" already exists in "${options.changelogPath}"`);
  }

  const prevVersion = parsed.releases[0]?.version;
  const section = renderReleaseSection({
    version,
    date: options.date,
    fragments,
    prevVersion,
    repo: options.repo,
  });

  const existingBody = parsed.releases.map((release) => release.raw).join("\n\n");
  const nextMarkdown = [parsed.header, section, existingBody].filter(Boolean).join("\n\n").concat("\n");

  if (!options.dryRun) {
    writeFileSync(options.changelogPath, nextMarkdown, "utf8");
    for (const fragment of fragments) {
      rmSync(join(options.fragmentsDir, fragment.filename));
    }
  }

  return {
    version,
    section,
    consumed: fragments.map((fragment) => fragment.filename),
  };
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function runCli(argv: string[]): void {
  const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
  const fragmentsDir = join(repoRoot, "docs", "changelog.d");
  const changelogPath = join(repoRoot, "docs", "changelog.md");
  const [command, ...args] = argv;

  if (command === "check") {
    const result = validateDirectory({ fragmentsDir, changelogPath });
    process.stdout.write(
      `changelog ok (${result.releases.length} releases, ${result.fragments.length} unreleased fragments)\n`,
    );
    return;
  }

  if (command === "new") {
    const [categoryRaw, slugRaw, ...summaryParts] = args;
    if (!categoryRaw || !isChangelogCategory(categoryRaw) || !slugRaw) {
      throw new Error(`Usage: pnpm changelog:new <${CHANGELOG_CATEGORIES.join("|")}> <slug> [summary]`);
    }
    const slug = sanitizeSlug(slugRaw);
    const targetPath = join(fragmentsDir, `${slug}.${categoryRaw}.md`);
    if (existsSync(targetPath)) {
      throw new Error(`Fragment already exists: ${targetPath}`);
    }
    mkdirSync(fragmentsDir, { recursive: true });
    const summary = summaryParts.join(" ").trim() || "TODO: 簡述本次變更（#issue）";
    const body = categoryRaw === "highlight" ? summary : `- ${summary}`;
    writeFileSync(targetPath, `${body}\n`, "utf8");
    process.stdout.write(`Created ${targetPath}\n`);
    return;
  }

  if (command === "release") {
    const version = args[0];
    if (!version) {
      throw new Error("Usage: pnpm changelog:release <version> [--date YYYY-MM-DD] [--dry-run] [--allow-empty]");
    }
    const dateFlagIdx = args.indexOf("--date");
    const date = dateFlagIdx >= 0 ? (args[dateFlagIdx + 1] ?? "") : todayUtc();
    const dryRun = args.includes("--dry-run");
    const allowEmpty = args.includes("--allow-empty");
    const result = releaseFromDirectory({
      version,
      date,
      fragmentsDir,
      changelogPath,
      allowEmpty,
      dryRun,
    });
    if (dryRun) {
      process.stdout.write(`${result.section}\n`);
    } else {
      process.stdout.write(
        `Released v${result.version} (${result.consumed.length} fragments compiled into docs/changelog.md)\n`,
      );
    }
    return;
  }

  if (command === "notes") {
    const version = args[0];
    if (!version) {
      throw new Error("Usage: pnpm changelog:notes <version>");
    }
    const notes = extractRelease(readFileSync(changelogPath, "utf8"), version);
    process.stdout.write(`${notes}\n`);
    return;
  }

  throw new Error("Usage: node scripts/changelog.ts <check|new|release|notes> ...");
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  try {
    runCli(process.argv.slice(2));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exit(1);
  }
}
