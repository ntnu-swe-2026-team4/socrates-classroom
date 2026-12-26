import { useSyncExternalStore } from "react";
import { DEFAULT_VOICE_STYLE, VOICE_STYLES, type VoiceStyle } from "@socrates/contract";
import { pushPreference } from "@/lib/preferences";

export type CompanionExpression = "Happy" | "Confused" | "Angry";
export type SpeechSource = "dialogue" | "assistant" | "preview";
export type CompanionManualExpression = CompanionExpression | "neutral";

export interface CompanionState {
  visible: boolean;
  muted: boolean;
  volume: number;
  voiceStyle: VoiceStyle;
  speaking: boolean;
  speakingSource: SpeechSource | null;
}

const VISIBLE_KEY = "socrates_model_enabled";
const MUTED_KEY = "socrates_companion_muted";
const VOLUME_KEY = "socrates_voice_volume";
const VOICE_STYLE_KEY = "socrates_voice_style";

function readVoiceStyle(): VoiceStyle {
  try {
    return VOICE_STYLES.find((style) => style === localStorage.getItem(VOICE_STYLE_KEY)) ?? DEFAULT_VOICE_STYLE;
  } catch {
    return DEFAULT_VOICE_STYLE;
  }
}

function readVolume(): number {
  try {
    const saved = Number(localStorage.getItem(VOLUME_KEY));
    if (localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(saved)) return Math.min(1, Math.max(0, saved));
  } catch {}
  return DEFAULT_VOLUME;
}

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const saved = localStorage.getItem(key);
    if (saved === "1") return true;
    if (saved === "0") return false;
  } catch {}
  return fallback;
}

function storedValue(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function forget(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

const DEFAULT_VISIBLE = true;
const DEFAULT_MUTED = false;
const DEFAULT_VOLUME = 0.8;

export const storedCompanionPreferences = {
  visible: () => (storedValue(VISIBLE_KEY) === null ? undefined : readFlag(VISIBLE_KEY, DEFAULT_VISIBLE)),
  muted: () => (storedValue(MUTED_KEY) === null ? undefined : readFlag(MUTED_KEY, DEFAULT_MUTED)),
  volume: () => (storedValue(VOLUME_KEY) === null ? undefined : readVolume()),
  voiceStyle: () => (storedValue(VOICE_STYLE_KEY) === null ? undefined : readVoiceStyle()),
};

function writeFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {}
}

let state: CompanionState = {
  visible: readFlag(VISIBLE_KEY, DEFAULT_VISIBLE),
  muted: readFlag(MUTED_KEY, DEFAULT_MUTED),
  volume: readVolume(),
  voiceStyle: readVoiceStyle(),
  speaking: false,
  speakingSource: null,
};

const listeners = new Set<() => void>();
const expressionListeners = new Set<(name: CompanionExpression | null) => void>();
const scenes = new Set<CompanionScene>();

export interface CompanionScene {
  setSpeaking(speaking: boolean): void;
  setAmplitude(value: number): void;
  setExpression(name: CompanionExpression | null, options: { loop: boolean }): void;
}

export function attachScene(scene: CompanionScene): () => void {
  scenes.add(scene);
  scene.setSpeaking(state.speaking);
  return () => {
    scenes.delete(scene);
  };
}

export function onExpression(listener: (name: CompanionExpression | null) => void): () => void {
  expressionListeners.add(listener);
  return () => {
    expressionListeners.delete(listener);
  };
}

function update(patch: Partial<CompanionState>) {
  state = { ...state, ...patch };
  for (const notify of listeners) notify();
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function getCompanion(): CompanionState {
  return state;
}

export function useCompanion(): CompanionState {
  return useSyncExternalStore(subscribe, getCompanion, getCompanion);
}

export const companion = {
  setVisible(v: boolean) {
    if (state.visible === v) return;
    writeFlag(VISIBLE_KEY, v);
    pushPreference({ companionVisible: v });
    update({ visible: v });
  },
  toggleVisible() {
    companion.setVisible(!state.visible);
  },
  setMuted(v: boolean) {
    if (state.muted === v) return;
    writeFlag(MUTED_KEY, v);
    pushPreference({ companionMuted: v });
    update({ muted: v });
  },
  setVoiceStyle(style: VoiceStyle) {
    if (state.voiceStyle === style) return;
    try {
      localStorage.setItem(VOICE_STYLE_KEY, style);
    } catch {}
    pushPreference({ voiceStyle: style });
    update({ voiceStyle: style });
  },
  setVolume(v: number) {
    const volume = Math.min(1, Math.max(0, v));
    if (state.volume === volume) return;
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {}
    pushPreference({ voiceVolume: volume });
    update({ volume });
  },
  resetPreferences() {
    for (const key of [VISIBLE_KEY, MUTED_KEY, VOLUME_KEY, VOICE_STYLE_KEY]) forget(key);
    update({ visible: DEFAULT_VISIBLE, muted: DEFAULT_MUTED, volume: DEFAULT_VOLUME, voiceStyle: DEFAULT_VOICE_STYLE });
  },
  toggleMuted() {
    companion.setMuted(!state.muted);
  },
  setSpeakingSource(source: SpeechSource | null) {
    if (state.speakingSource === source && !state.speaking) return;
    const wasSpeaking = state.speaking;
    update({ speakingSource: source, speaking: false });
    if (wasSpeaking) for (const scene of scenes) scene.setSpeaking(false);
  },
  setSpeechPlaying() {
    if (state.speakingSource === null || state.speaking) return;
    update({ speaking: true });
    for (const scene of scenes) scene.setSpeaking(true);
  },
  setAmplitude(value: number) {
    if (!state.speaking) return;
    for (const scene of scenes) scene.setAmplitude(value);
  },
  playExpression(name: CompanionManualExpression | null) {
    const clip = name === "neutral" ? null : name;
    for (const listener of expressionListeners) listener(clip);
    for (const scene of scenes) scene.setExpression(clip, { loop: false });
  },
};
