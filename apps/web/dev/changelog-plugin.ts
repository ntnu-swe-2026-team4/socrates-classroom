import { readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { normalizeSemver, parseChangelog } from "../../../scripts/changelog.ts";

const VIRTUAL_ID = "virtual:socrates-changelog";
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const REPO_URL = "https://github.com/ntnu-swe-2026-team4/socrates-classroom";

export function changelogVirtualPlugin(): Plugin {
  const changelogPath = path.resolve(import.meta.dirname, "../../../docs/changelog.md");
  const pkgPath = path.resolve(import.meta.dirname, "../package.json");

  return {
    name: "socrates-changelog-virtual",
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
      return undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      this.addWatchFile(changelogPath);
      const parsed = parseChangelog(readFileSync(changelogPath, "utf8"));
      const pkgRaw: unknown = JSON.parse(readFileSync(pkgPath, "utf8"));
      const pkgVersion =
        typeof pkgRaw === "object" && pkgRaw !== null && "version" in pkgRaw && typeof pkgRaw.version === "string"
          ? pkgRaw.version
          : "0.0.0";
      const envVersion = process.env.APP_VERSION?.trim();
      const currentVersion = envVersion
        ? normalizeSemver(envVersion)
        : (parsed.releases[0]?.version ?? normalizeSemver(pkgVersion));
      const releases = parsed.releases.map(({ version, date, body }) => ({ version, date, body }));
      return [
        `export const CURRENT_VERSION = ${JSON.stringify(currentVersion)};`,
        `export const REPO_URL = ${JSON.stringify(REPO_URL)};`,
        `export const CHANGELOG_RELEASES = ${JSON.stringify(releases)};`,
      ].join("\n");
    },
  };
}
