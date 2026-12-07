import type { Preferences } from "@socrates/contract";

declare global {
  interface Window {
    __PREFS__?: { userId: string; preferences: Preferences };
  }
}

export function bootstrapPreferences(userId: string): Preferences | undefined {
  if (window.__PREFS__?.userId !== userId) return undefined;
  return window.__PREFS__.preferences;
}
