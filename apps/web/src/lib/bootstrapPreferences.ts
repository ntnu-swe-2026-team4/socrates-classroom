import { PreferencesSchema, type BootstrapPayload, type ButtonColor, type Preferences } from "@socrates/contract";
import type { Theme } from "@/theme";

const PREFS_ISLAND_ID = "bootstrap-prefs";

let snapshot: BootstrapPayload | undefined;

function parseIsland(json: string): BootstrapPayload | undefined {
  try {
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return undefined;
    if (!("userId" in parsed) || typeof parsed.userId !== "string") return undefined;
    const preferences = PreferencesSchema.parse("preferences" in parsed ? parsed.preferences : undefined);
    return { userId: parsed.userId, preferences };
  } catch {
    return undefined;
  }
}

function islandPayload(): BootstrapPayload | undefined {
  if (snapshot !== undefined) return snapshot;
  const el = document.getElementById(PREFS_ISLAND_ID);
  if (el === null) return undefined;
  el.remove();
  snapshot = parseIsland(el.textContent ?? "");
  return snapshot;
}

export function bootstrapPreferences(userId: string): Preferences | undefined {
  const payload = islandPayload();
  snapshot = undefined;
  if (payload?.userId !== userId) return undefined;
  return payload.preferences;
}

export function bootstrapTheme(): Theme | undefined {
  const theme = islandPayload()?.preferences.theme;
  return theme === "light" || theme === "dark" ? theme : undefined;
}

export function bootstrapButtonColor(): ButtonColor | undefined {
  return islandPayload()?.preferences.buttonColor;
}
