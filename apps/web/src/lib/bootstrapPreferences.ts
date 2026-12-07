import type { Preferences } from "@socrates/contract";

declare global {
  interface Window {
    __PREFS__?: Preferences;
  }
}

export function bootstrapPreferences(): Preferences | undefined {
  return window.__PREFS__;
}
