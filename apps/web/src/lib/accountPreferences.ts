import {
  PREFERENCE_KEYS,
  type PreferenceKey,
  type Preferences,
  type PreferencesPatch,
  type PreferenceValues,
  TERM_HISTORY_LIMIT,
  type TermQuery,
} from "@socrates/contract";
import { client } from "@/api";
import { storedTermHistory, writeTermHistory } from "@/api/local";
import { adoptChangelogSeen, compareSemver, seenChangelogVersion } from "@/lib/changelog";
import { companion, storedCompanionPreferences } from "@/lib/companion";
import {
  COMPANION_PANEL_Y_KEY,
  claimPreferenceAdoption,
  connectPreferences,
  type PreferenceFlag,
  type PreferenceNumber,
  parsePanelY,
  pushPreference,
  readLocalSetting,
  readPreferenceFlag,
  readPreferenceNumber,
  withoutPreferenceWrites,
  writeCompanionPanelY,
  writeLocalSetting,
  writePreferenceFlag,
  writePreferenceNumber,
} from "@/lib/preferences";
import { adoptTourSeen, tourSeen } from "@/lib/tour";
import {
  explicitButtonColor,
  explicitTheme,
  followSystemTheme,
  resetButtonColor,
  setButtonColor,
  setTheme,
} from "@/theme";

export const PREFERENCES_OWNER_KEY = "preferences-owner";

interface Binding<V> {
  scope: "browser" | "account";
  stored(userId: string): V | undefined;
  apply(userId: string, value: V): void;
  reset(): void;
  merge?(local: V, account: V): V;
}

function flag(name: PreferenceFlag): Binding<boolean> {
  return {
    scope: "browser",
    stored: () => readPreferenceFlag(name),
    apply: (_, value) => writePreferenceFlag(name, value),
    reset: () => writePreferenceFlag(name, null),
  };
}

function number(name: PreferenceNumber): Binding<number> {
  return {
    scope: "browser",
    stored: () => readPreferenceNumber(name),
    apply: (_, value) => writePreferenceNumber(name, value),
    reset: () => writePreferenceNumber(name, null),
  };
}

const resetCompanion = () => companion.resetPreferences();

export function mergeTermHistory(local: TermQuery[], account: TermQuery[]): TermQuery[] {
  const newest = new Map<string, TermQuery>();
  for (const query of [...local, ...account]) {
    const known = newest.get(query.term);
    if (!known || known.at < query.at) newest.set(query.term, query);
  }
  return [...newest.values()].toSorted((a, b) => b.at.localeCompare(a.at)).slice(0, TERM_HISTORY_LIMIT);
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

type MirroredKey = Exclude<PreferenceKey, "dialogueGuidance">;

const BINDINGS: { [K in MirroredKey]: Binding<PreferenceValues[K]> } = {
  theme: { scope: "browser", stored: explicitTheme, apply: (_, value) => setTheme(value), reset: followSystemTheme },
  buttonColor: {
    scope: "browser",
    stored: explicitButtonColor,
    apply: (_, value) => setButtonColor(value),
    reset: resetButtonColor,
  },
  companionVisible: {
    scope: "browser",
    stored: storedCompanionPreferences.visible,
    apply: (_, value) => companion.setVisible(value),
    reset: resetCompanion,
  },
  companionMuted: {
    scope: "browser",
    stored: storedCompanionPreferences.muted,
    apply: (_, value) => companion.setMuted(value),
    reset: resetCompanion,
  },
  voiceVolume: {
    scope: "browser",
    stored: storedCompanionPreferences.volume,
    apply: (_, value) => companion.setVolume(value),
    reset: resetCompanion,
  },
  voiceStyle: {
    scope: "browser",
    stored: storedCompanionPreferences.voiceStyle,
    apply: (_, value) => companion.setVoiceStyle(value),
    reset: resetCompanion,
  },
  uxSound: flag("uxSound"),
  uxSoundVolume: number("uxSoundVolume"),
  chatSidebarOpen: flag("chatSidebarOpen"),
  companionPanelOpen: flag("companionPanelOpen"),
  companionPanelY: {
    scope: "browser",
    stored: () => parsePanelY(readLocalSetting(COMPANION_PANEL_Y_KEY)),
    apply: (_, value) => writeCompanionPanelY(value),
    reset: () => writeCompanionPanelY(null),
  },
  termHistory: {
    scope: "browser",
    stored: storedTermHistory,
    apply: (_, value) => writeTermHistory(value),
    reset: () => writeTermHistory(null),
    merge: mergeTermHistory,
  },
  changelogSeen: {
    scope: "account",
    stored: (userId) => seenChangelogVersion(userId) ?? undefined,
    apply: adoptChangelogSeen,
    reset: () => {},
    merge: (local, account) => (compareSemver(local, account) > 0 ? local : account),
  },
  tourSeen: {
    scope: "account",
    stored: (userId) => (tourSeen(userId) ? true : undefined),
    apply: (userId, value) => {
      if (value) adoptTourSeen(userId);
    },
    reset: () => {},
    merge: (local, account) => local || account,
  },
};

function adoptKey<K extends MirroredKey>(
  key: K,
  userId: string,
  account: Partial<PreferenceValues>,
  ownsBrowser: boolean,
  writeBack: Partial<PreferenceValues>,
): void {
  const binding: Binding<PreferenceValues[K]> = BINDINGS[key];
  const local = binding.stored(userId);
  const remote = account[key];
  if (remote === undefined) {
    if (binding.scope === "account" || ownsBrowser) {
      if (local !== undefined) writeBack[key] = local;
    } else {
      binding.reset();
    }
    return;
  }
  const resolved = local !== undefined && binding.merge ? binding.merge(local, remote) : remote;
  binding.apply(userId, resolved);
  if (!sameValue(resolved, remote)) writeBack[key] = resolved;
}

export function adoptAccountPreferences(userId: string, account: Preferences): boolean {
  if (!claimPreferenceAdoption(userId)) return false;
  const owner = readLocalSetting(PREFERENCES_OWNER_KEY);
  const ownsBrowser = owner === null || owner === userId;
  const writeBack: PreferencesPatch = {};
  withoutPreferenceWrites(() => {
    for (const key of PREFERENCE_KEYS) {
      if (key !== "dialogueGuidance") adoptKey(key, userId, account, ownsBrowser, writeBack);
    }
  });
  writeLocalSetting(PREFERENCES_OWNER_KEY, userId);
  connectPreferences(userId, (patch) => client.me.preferences.update(patch));
  if (Object.keys(writeBack).length > 0) pushPreference(writeBack);
  return true;
}
