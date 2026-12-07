import type { Preferences } from "@socrates/contract";
import type { Theme } from "@/theme";

declare global {
  interface Window {
    __PREFS__?: { userId: string; preferences: Preferences };
  }
}

export function bootstrapPreferences(userId: string): Preferences | undefined {
  if (window.__PREFS__?.userId !== userId) return undefined;
  return window.__PREFS__.preferences;
}

export function bootstrapTheme(): Theme | undefined {
  const theme = window.__PREFS__?.preferences.theme;
  return theme === "light" || theme === "dark" ? theme : undefined;
}
