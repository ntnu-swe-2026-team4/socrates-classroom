import type { Preferences } from "@socrates/contract";
import type { Theme } from "@/theme";

declare global {
  interface Window {
    __PREFS__?: { userId: string; preferences: Preferences };
  }
}

export function bootstrapPreferences(userId: string): Preferences | undefined {
  const payload = window.__PREFS__;
  if (payload?.userId !== userId) return undefined;
  delete window.__PREFS__;
  return payload.preferences;
}

export function bootstrapTheme(): Theme | undefined {
  const theme = window.__PREFS__?.preferences.theme;
  return theme === "light" || theme === "dark" ? theme : undefined;
}
