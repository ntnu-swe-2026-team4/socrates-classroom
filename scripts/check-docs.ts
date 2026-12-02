import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DOCS_DIR = join(REPO_ROOT, "docs");
const IGNORED_DIRS = new Set([".agents", ".claude", ".cloudflare", ".git", ".playwright-cli", "dist", "node_modules"]);

const RETIRED_PATH_PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: "packages/shared", re: /\bpackages\/shared\b/ },
  { label: "@socrates/shared", re: /@socrates\/shared\b/ },
  { label: "packages/llm", re: /\bpackages\/llm\b/ },
  { label: "packages/kernel", re: /\bpackages\/kernel\b/ },
  { label: "packages/identity", re: /\bpackages\/identity\b/ },
  { label: "apps/worker", re: /\bapps\/worker\b/ },
  { label: "apps/server/src/prompts", re: /\bapps\/server\/src\/prompts\b/ },
  { label: "apps/server/src/llm/", re: /\bapps\/server\/src\/llm\// },
  { label: "apps/server/src/identity/", re: /\bapps\/server\/src\/identity\// },
  { label: "apps/server/src/dialogue/", re: /\bapps\/server\/src\/dialogue\// },
  { label: "apps/server/src/classroom/", re: /\bapps\/server\/src\/classroom\// },
  { label: "apps/server/src/do/", re: /\bapps\/server\/src\/do\// },
  { label: "apps/server/src/pi/", re: /\bapps\/server\/src\/pi\// },
  { label: "apps/server/src/gateway/", re: /\bapps\/server\/src\/gateway\// },
  { label: "apps/server/src/oauth.ts", re: /\bapps\/server\/src\/oauth\.ts\b/ },
  { label: "google-oauth.md", re: /\bgoogle-oauth\.md\b/ },
  { label: "docs/roadmap.md", re: /\bdocs\/roadmap\.md\b/ },
  { label: "docs/feature.md", re: /\bdocs\/feature\.md\b/ },
  { label: "docs/architecture.md", re: /\bdocs\/architecture\.md\b/ },
  { label: "docs/frontend.md", re: /\bdocs\/frontend\.md\b/ },
  { label: "docs/accounts.md", re: /\bdocs\/accounts\.md\b/ },
  { label: "docs/pi.md", re: /\bdocs\/pi\.md\b/ },
  { label: "docs/providers.md", re: /\bdocs\/providers\.md\b/ },
  { label: "docs/api-contract.md", re: /\bdocs\/api-contract\.md\b/ },
  { label: "docs/development.md", re: /\bdocs\/development\.md\b/ },
  { label: "docs/cf.md", re: /\bdocs\/cf\.md\b/ },
  { label: "docs/oauth.md", re: /\bdocs\/oauth\.md\b/ },
];

const HAN_RE = /\p{Script=Han}/u;
const EXTERNAL_TARGET_RE = /^(?:https?:|mailto:|tel:)/i;
const FENCE_RE = /^\s*(`{3,}|~{3,})/;
const HEADING_RE = /^#{1,6}\s+(.+?)\s*#*\s*$/;
const MARKDOWN_LINK_RE = /(?<!!)\[[^\]]*\]\(([^)]+)\)/g;

export function slugifyGithubHeading(raw: string): string {
  const withoutInlineLinks = raw.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  const withoutFormatting = withoutInlineLinks.replace(/[`*~<>]/g, "").replace(/(?<!\w)_|_(?!\w)/g, "");
  return withoutFormatting
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}\s_-]/gu, "")
    .replace(/ /g, "-");
}

function stripFencedCodeBlocks(markdown: string): Array<{ lineNumber: number; text: string }> {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const visible: Array<{ lineNumber: number; text: string }> = [];
  let activeFence: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const match = FENCE_RE.exec(line);
    if (match) {
      const marker = match[1] ?? "";
      if (activeFence === null) {
        activeFence = marker[0] ?? "`";
      } else if (marker[0] === activeFence) {
        activeFence = null;
      }
      continue;
    }
    if (activeFence === null) {
      visible.push({ lineNumber: i + 1, text: line });
    }
  }
  return visible;
}

function collectHeadingSlugs(filePath: string, cache: Map<string, Set<string>>): Set<string> {
  const cached = cache.get(filePath);
  if (cached) return cached;

  const content = readFileSync(filePath, "utf8");
  const slugs = new Set<string>();
  const counts = new Map<string, number>();

  for (const { text } of stripFencedCodeBlocks(content)) {
    const match = HEADING_RE.exec(text);
    if (!match) continue;
    const base = slugifyGithubHeading(match[1] ?? "");
    if (!base) continue;
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    slugs.add(seen === 0 ? base : `${base}-${seen}`);
  }

  cache.set(filePath, slugs);
  return slugs;
}

function findAgentsFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      findAgentsFiles(join(dir, entry.name), acc);
    } else if (entry.isFile() && entry.name === "AGENTS.md") {
      acc.push(join(dir, entry.name));
    }
  }
  return acc.sort((a, b) => a.localeCompare(b));
}

function listManagedDocs(dir: string = DOCS_DIR, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "changelog.d") continue;
      listManagedDocs(fullPath, acc);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      const relToDocs = relative(DOCS_DIR, fullPath).replace(/\\/g, "/");
      if (relToDocs === "AGENTS.md" || relToDocs === "README.md") continue;
      acc.push(relToDocs);
    }
  }
  return acc.sort((a, b) => a.localeCompare(b));
}

function listChangelogFragments(): string[] {
  const fragmentsDir = join(DOCS_DIR, "changelog.d");
  if (!existsSync(fragmentsDir)) return [];
  return readdirSync(fragmentsDir)
    .filter((name) => name.endsWith(".md") && !name.startsWith("."))
    .sort((a, b) => a.localeCompare(b))
    .map((name) => join(fragmentsDir, name));
}

function parseSsotMapEntries(docsAgentsPath: string): string[] {
  const content = readFileSync(docsAgentsPath, "utf8");
  const entries: string[] = [];
  let inSsotSection = false;

  for (const { text } of stripFencedCodeBlocks(content)) {
    if (/^##\s+SSOT map\b/i.test(text)) {
      inSsotSection = true;
      continue;
    }
    if (inSsotSection && /^##\s+/.test(text)) {
      break;
    }
    if (!inSsotSection || !text.trim().startsWith("|")) continue;
    const cells = text
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (cells.length < 2) continue;
    const sourceCell = cells[1] ?? "";
    const match = /^`([^`]+)`$/.exec(sourceCell);
    if (match?.[1]) {
      entries.push(match[1]);
    }
  }

  return entries;
}

function rel(filePath: string): string {
  return relative(REPO_ROOT, filePath).replace(/\\/g, "/");
}

function main(): void {
  const errors: string[] = [];
  const headingCache = new Map<string, Set<string>>();

  const docsAgentsPath = join(DOCS_DIR, "AGENTS.md");
  const docsReadmePath = join(DOCS_DIR, "README.md");
  const readmePath = join(REPO_ROOT, "README.md");
  const contributingPath = join(REPO_ROOT, "CONTRIBUTING.md");
  const managedDocs = listManagedDocs();
  const agentsFiles = findAgentsFiles(REPO_ROOT);

  const ssotEntries = parseSsotMapEntries(docsAgentsPath);
  if (ssotEntries.length === 0) {
    errors.push("docs/AGENTS.md: failed to parse any entries under '## SSOT map'");
  }
  const registeredDocs = new Set<string>();
  for (const entry of ssotEntries) {
    if (entry.includes("*")) continue;
    const resolved = resolve(DOCS_DIR, entry);
    if (!existsSync(resolved)) {
      errors.push(`docs/AGENTS.md: SSOT map entry "${entry}" does not exist on disk`);
      continue;
    }
    const relToDocs = relative(DOCS_DIR, resolved).replace(/\\/g, "/");
    if (!relToDocs.startsWith("..")) {
      registeredDocs.add(relToDocs);
    }
  }
  for (const docRel of managedDocs) {
    if (!registeredDocs.has(docRel)) {
      errors.push(`docs/${docRel}: orphan doc not registered in docs/AGENTS.md SSOT map`);
    }
  }

  const docsReadmeContent = readFileSync(docsReadmePath, "utf8");
  for (const docRel of managedDocs) {
    if (!docsReadmeContent.includes(`./${docRel}`)) {
      errors.push(`docs/README.md: missing link to ./${docRel}`);
    }
  }

  const readmeContent = readFileSync(readmePath, "utf8");
  if (!readmeContent.includes("docs/README.md")) {
    errors.push("README.md: missing link to docs/README.md");
  }

  for (const agentsPath of agentsFiles) {
    const lines = readFileSync(agentsPath, "utf8").replace(/\r\n/g, "\n").split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";
      if (HAN_RE.test(line)) {
        errors.push(`${rel(agentsPath)}:${i + 1}: AGENTS.md must be English-only`);
      }
    }
  }

  const changelogFragments = listChangelogFragments();
  const markdownFilesToCheck = Array.from(
    new Set([
      readmePath,
      contributingPath,
      docsReadmePath,
      ...agentsFiles,
      ...managedDocs.map((docRel) => join(DOCS_DIR, docRel)),
      ...changelogFragments,
    ]),
  ).sort((a, b) => a.localeCompare(b));

  for (const filePath of markdownFilesToCheck) {
    const content = readFileSync(filePath, "utf8");
    const visibleLines = stripFencedCodeBlocks(content);
    const isHistoryChangelog =
      filePath === join(DOCS_DIR, "changelog.md") || filePath.startsWith(`${join(DOCS_DIR, "changelog.d")}/`);

    for (const { lineNumber, text } of visibleLines) {
      if (!isHistoryChangelog) {
        for (const { label, re } of RETIRED_PATH_PATTERNS) {
          if (re.test(text)) {
            errors.push(`${rel(filePath)}:${lineNumber}: retired path "${label}"`);
          }
        }
      }

      for (const match of text.matchAll(MARKDOWN_LINK_RE)) {
        const rawTarget = (match[1] ?? "").trim().replace(/^<|>$/g, "");
        if (!rawTarget || EXTERNAL_TARGET_RE.test(rawTarget)) continue;

        const targetWithoutTitle = rawTarget.split(/\s+/)[0] ?? "";
        const hashIdx = targetWithoutTitle.indexOf("#");
        const pathPart = hashIdx >= 0 ? targetWithoutTitle.slice(0, hashIdx) : targetWithoutTitle;
        const anchorPart = hashIdx >= 0 ? targetWithoutTitle.slice(hashIdx + 1) : "";

        const targetPath = pathPart ? resolve(dirname(filePath), pathPart) : filePath;
        if (!existsSync(targetPath)) {
          errors.push(`${rel(filePath)}:${lineNumber}: broken relative link "${rawTarget}"`);
          continue;
        }

        if (anchorPart && statSync(targetPath).isFile() && targetPath.endsWith(".md")) {
          const decodedAnchor = decodeURIComponent(anchorPart).toLowerCase();
          const slugs = collectHeadingSlugs(targetPath, headingCache);
          if (!slugs.has(decodedAnchor)) {
            errors.push(`${rel(filePath)}:${lineNumber}: broken heading anchor "#${anchorPart}" in ${rel(targetPath)}`);
          }
        }
      }
    }
  }

  if (errors.length > 0) {
    process.stderr.write(`docs:check failed with ${errors.length} issue(s):\n`);
    for (const error of errors) {
      process.stderr.write(`  - ${error}\n`);
    }
    process.exit(1);
  }

  process.stdout.write(
    `docs:check ok (${managedDocs.length} docs, ${agentsFiles.length} AGENTS.md files, ${markdownFilesToCheck.length} markdown files verified)\n`,
  );
}

main();
