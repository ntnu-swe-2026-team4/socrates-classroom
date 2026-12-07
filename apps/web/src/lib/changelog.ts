import { useSyncExternalStore } from "react";
import { CHANGELOG_RELEASES, CURRENT_VERSION, REPO_URL, type ChangelogRelease } from "virtual:socrates-changelog";
import { pushPreference } from "@/lib/preferences";

export { CHANGELOG_RELEASES, CURRENT_VERSION, REPO_URL, type ChangelogRelease };

type SemverParts = { major: number; minor: number; patch: number; pre: string | null };

function parseSemver(input: string): SemverParts | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(input.trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    pre: match[4] ?? null,
  };
}

const NUMERIC_ID_RE = /^\d+$/;

function comparePrerelease(a: string, b: string): number {
  const aParts = a.split(".");
  const bParts = b.split(".");
  const len = Math.max(aParts.length, bParts.length);
  for (let i = 0; i < len; i++) {
    const aPart = aParts[i];
    const bPart = bParts[i];
    if (aPart === undefined) return -1;
    if (bPart === undefined) return 1;
    if (aPart === bPart) continue;
    const aNum = NUMERIC_ID_RE.test(aPart);
    const bNum = NUMERIC_ID_RE.test(bPart);
    if (aNum && bNum) return Number(aPart) - Number(bPart);
    if (aNum) return -1;
    if (bNum) return 1;
    return aPart.localeCompare(bPart);
  }
  return 0;
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return a.localeCompare(b);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  if (pa.patch !== pb.patch) return pa.patch - pb.patch;
  if (pa.pre === pb.pre) return 0;
  if (pa.pre === null) return 1;
  if (pb.pre === null) return -1;
  return comparePrerelease(pa.pre, pb.pre);
}

export function releasesSince(
  releases: readonly ChangelogRelease[],
  lastSeenVersion: string | null,
  currentVersion: string,
): ChangelogRelease[] {
  if (!lastSeenVersion) return [];
  if (compareSemver(currentVersion, lastSeenVersion) <= 0) return [];
  return releases
    .filter(
      (release) =>
        compareSemver(release.version, lastSeenVersion) > 0 && compareSemver(release.version, currentVersion) <= 0,
    )
    .toSorted((a, b) => compareSemver(b.version, a.version));
}

export function releaseTagUrl(version: string): string {
  return `${REPO_URL}/releases/tag/v${version}`;
}

export function releasesPageUrl(): string {
  return `${REPO_URL}/releases`;
}

const listeners = new Set<() => void>();
const memorySeen = new Map<string, string>();
let manualOpen = false;

function storageKey(userId: string): string {
  return `changelog-seen:${userId}`;
}

export function seenChangelogVersion(userId: string): string | null {
  const key = storageKey(userId);
  const cached = memorySeen.get(key);
  if (cached !== undefined) return cached;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function rememberSeen(userId: string, version: string): void {
  const key = storageKey(userId);
  memorySeen.set(key, version);
  try {
    localStorage.setItem(key, version);
  } catch {}
}

function writeSeen(userId: string, version: string): void {
  rememberSeen(userId, version);
  pushPreference({ changelogSeen: version });
}

export function adoptChangelogSeen(userId: string, version: string): void {
  rememberSeen(userId, version);
  emit();
}

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function seedChangelogBaseline(userId: string, currentVersion = CURRENT_VERSION): void {
  if (seenChangelogVersion(userId) !== null) return;
  writeSeen(userId, currentVersion);
}

export function openChangelog(): void {
  if (manualOpen) return;
  manualOpen = true;
  emit();
}

export function dismissChangelog(userId: string | undefined, currentVersion = CURRENT_VERSION): void {
  manualOpen = false;
  if (userId) writeSeen(userId, currentVersion);
  emit();
}

export function resetChangelogMemory(): void {
  manualOpen = false;
  memorySeen.clear();
  emit();
}

export interface ChangelogModalState {
  open: boolean;
  mode: "update" | "history";
  releases: readonly ChangelogRelease[];
  hasMoreHistory: boolean;
}

export function computeChangelogModalState(options: {
  userId: string | undefined;
  tourActive: boolean;
  manual: boolean;
  lastSeen: string | null;
  releases?: readonly ChangelogRelease[];
  currentVersion?: string;
}): ChangelogModalState {
  const allReleases = options.releases ?? CHANGELOG_RELEASES;
  const currentVersion = options.currentVersion ?? CURRENT_VERSION;

  if (options.manual) {
    return { open: true, mode: "history", releases: allReleases, hasMoreHistory: false };
  }
  if (!options.userId || options.tourActive) {
    return { open: false, mode: "update", releases: [], hasMoreHistory: false };
  }
  const updates = releasesSince(allReleases, options.lastSeen, currentVersion);
  if (updates.length === 0) {
    return { open: false, mode: "update", releases: [], hasMoreHistory: false };
  }
  return {
    open: true,
    mode: "update",
    releases: updates,
    hasMoreHistory: allReleases.length > updates.length,
  };
}

export function useChangelogModal(userId: string | undefined, tourActive: boolean): ChangelogModalState {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => `${manualOpen ? "1" : "0"}|${userId ? (seenChangelogVersion(userId) ?? "") : ""}`,
    () => "0|",
  );
  const manual = snapshot.startsWith("1|");
  const lastSeenRaw = snapshot.slice(2);
  return computeChangelogModalState({
    userId,
    tourActive,
    manual,
    lastSeen: lastSeenRaw || null,
  });
}
