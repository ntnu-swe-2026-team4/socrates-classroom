import { getCompanion } from "@/lib/companion";
import {
  PREFERENCE_FLAG_KEYS,
  PREFERENCE_NUMBER_KEYS,
  readPreferenceFlag,
  readPreferenceNumber,
} from "@/lib/preferences";

export const SOUND_EFFECTS = {
  click: "/sounds/tap_01.mp3",
  tap2: "/sounds/tap_02.mp3",
  swipe: "/sounds/swipe_01.mp3",
  select: "/sounds/select.mp3",
  toggleOn: "/sounds/toggle_on.mp3",
  toggleOff: "/sounds/toggle_off.mp3",
  transitionUp: "/sounds/transition_up.mp3",
  transitionDown: "/sounds/transition_down.mp3",
  send: "/sounds/send.mp3",
  reply: "/sounds/reply.mp3",
  success: "/sounds/success.mp3",
  error: "/sounds/error.mp3",
  turnPage: "/sounds/turn_page.mp3",
  comic1: "/sounds/comic_1.mp3",
  comic3: "/sounds/comic_2_3.mp3",
  comic_band: "/sounds/comic_band.mp3",
  comic4: "/sounds/comic_4.mp3",
  comic5: "/sounds/comic_5.mp3",
  comic6: "/sounds/comic_6.mp3",
  bgm: "/sounds/bgm_story_loop.mp3",
  walk: "/sounds/walk.mp3",
  sandWalk: "/sounds/walk_in_sand.mp3",
  tornado: "/sounds/tornado_loop.mp3",
  whispering: "/sounds/whispering.mp3",
  rockMove: "/sounds/rock_move.mp3",
} as const;

export type SoundName = keyof typeof SOUND_EFFECTS;

export function isSoundName(value: string): value is SoundName {
  return Object.hasOwn(SOUND_EFFECTS, value);
}

const SCENE_AMBIENCE: Partial<Record<SoundName, SoundName>> = {
  comic1: "walk",
  comic_band: "sandWalk",
  comic4: "tornado",
  comic5: "whispering",
};

const AMBIENCE_VOLUME: Partial<Record<SoundName, number>> = {
  walk: 0.9,
  sandWalk: 0.55,
  tornado: 0.35,
  whispering: 0.6,
};

const SCENE_FADE_MS = 700;
const BGM_FADE_MS = 900;
const BGM_RAMP_MS = 250;
const HOLD_FADE_MS = 120;

export const UX_SOUND_STORAGE_KEY = PREFERENCE_FLAG_KEYS.uxSound;
export const UX_SOUND_VOLUME_STORAGE_KEY = PREFERENCE_NUMBER_KEYS.uxSoundVolume;
export const DEFAULT_UX_SOUND_VOLUME = 1;
export const FEEDBACK_VOLUME = 0.4;

export type FeedbackKind = "success" | "error";

export function isUxSoundEnabled(): boolean {
  return readPreferenceFlag("uxSound") ?? false;
}

export function uxSoundVolume(): number {
  return readPreferenceNumber("uxSoundVolume") ?? DEFAULT_UX_SOUND_VOLUME;
}

function canPlaySound(): boolean {
  return isUxSoundEnabled() && !getCompanion().muted && !getCompanion().speaking;
}

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const ramps = new WeakMap<HTMLAudioElement, { raf: number | null }>();

function rampVolume(audio: HTMLAudioElement, to: number, ms: number, settle: () => void = () => {}): void {
  const ramp = ramps.get(audio) ?? { raf: null };
  ramps.set(audio, ramp);
  if (ramp.raf !== null) {
    cancelAnimationFrame(ramp.raf);
    ramp.raf = null;
  }
  const from = clamp01(audio.volume);
  const target = clamp01(to);
  if (typeof requestAnimationFrame !== "function" || ms <= 0 || from === target) {
    audio.volume = target;
    settle();
    return;
  }
  const startVolume = from;
  let startTime: number | null = null;
  const step = (now: number) => {
    if (startTime === null) startTime = now;
    const progress = Math.min(Math.max((now - startTime) / ms, 0), 1);
    audio.volume = clamp01(startVolume + (target - startVolume) * progress);
    if (progress < 1) {
      ramp.raf = requestAnimationFrame(step);
    } else {
      ramp.raf = null;
      settle();
    }
  };
  ramp.raf = requestAnimationFrame(step);
}

const audioCache = new Map<SoundName, HTMLAudioElement>();
const activeClones = new Set<HTMLAudioElement>();

function getAudio(name: SoundName): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  let audio = audioCache.get(name);
  if (!audio) {
    audio = new Audio(SOUND_EFFECTS[name]);
    audio.preload = "auto";
    audioCache.set(name, audio);
  }
  return audio;
}

export function playSound(name: SoundName, volume = 0.5, opts: { survivesStopAll?: boolean } = {}): void {
  if (!canPlaySound()) return;

  const base = getAudio(name);
  if (!base) return;

  const instance = base.cloneNode();
  if (!(instance instanceof HTMLAudioElement)) return;
  instance.volume = clamp01(volume * uxSoundVolume());
  if (!opts.survivesStopAll) {
    activeClones.add(instance);
    instance.addEventListener("ended", () => activeClones.delete(instance), { once: true });
  }
  instance.play()?.catch(() => {
    activeClones.delete(instance);
  });
}

export function playFeedback(kind: FeedbackKind): void {
  playSound(kind, FEEDBACK_VOLUME);
}

let bgmAudio: HTMLAudioElement | null = null;
let pendingBgmVolume: number | null = null;
let desiredBgmVolume: number | null = null;

const isAbortError = (error: unknown): boolean =>
  typeof DOMException !== "undefined" && error instanceof DOMException && error.name === "AbortError";

export function playBgm(volume = 0.25): void {
  desiredBgmVolume = volume;
  if (!canPlaySound() || typeof Audio === "undefined") return;

  if (!bgmAudio) {
    bgmAudio = new Audio(SOUND_EFFECTS.bgm);
    bgmAudio.loop = true;
  }

  if (!bgmAudio.paused) {
    rampVolume(bgmAudio, volume, BGM_RAMP_MS);
    return;
  }

  bgmAudio.volume = 0;
  const audio = bgmAudio;
  audio
    .play()
    ?.then(() => {
      pendingBgmVolume = null;
      rampVolume(audio, volume, BGM_FADE_MS);
    })
    ?.catch((error: unknown) => {
      if (isAbortError(error)) return;
      if (desiredBgmVolume === volume) pendingBgmVolume = volume;
    });
}

export function fadeOutBgm(durationMs = 800, clearDesired = true): void {
  if (clearDesired) desiredBgmVolume = null;
  pendingBgmVolume = null;
  if (!bgmAudio) return;

  const audio = bgmAudio;
  rampVolume(audio, 0, durationMs, () => {
    audio.pause();
    audio.currentTime = 0;
  });
}

export function resumeDesiredBgm(): void {
  if (desiredBgmVolume !== null) {
    playBgm(desiredBgmVolume);
  }
}

let currentNarration: HTMLAudioElement | null = null;
let pendingNarration: { name: SoundName; volume: number } | null = null;
let currentAmbience: HTMLAudioElement | null = null;
let currentAmbienceName: SoundName | null = null;
let desiredAmbience: SoundName | null = null;
let pendingAmbience: SoundName | null = null;

function retireAmbience(fadeMs: number): void {
  desiredAmbience = null;
  pendingAmbience = null;
  const outgoing = currentAmbience;
  currentAmbience = null;
  currentAmbienceName = null;
  if (!outgoing) return;
  rampVolume(outgoing, 0, fadeMs, () => {
    outgoing.pause();
    outgoing.currentTime = 0;
  });
}

function launchAmbience(audio: HTMLAudioElement, name: SoundName): void {
  audio
    .play()
    ?.then(() => {
      rampVolume(audio, AMBIENCE_VOLUME[name] ?? 0.5, SCENE_FADE_MS);
    })
    ?.catch((error: unknown) => {
      if (isAbortError(error)) return;
      if (currentAmbience === audio && desiredAmbience === name) pendingAmbience = name;
    });
}

function setAmbience(name: SoundName | null): void {
  if (!name) {
    retireAmbience(SCENE_FADE_MS);
    return;
  }
  const volume = AMBIENCE_VOLUME[name] ?? 0.5;
  if (currentAmbienceName === name) {
    desiredAmbience = name;
    pendingAmbience = null;
    const audio = currentAmbience;
    if (!audio) return;
    if (!audio.paused) {
      rampVolume(audio, volume, SCENE_FADE_MS);
      return;
    }
    launchAmbience(audio, name);
    return;
  }
  retireAmbience(SCENE_FADE_MS);
  desiredAmbience = name;
  if (!canPlaySound() || reducedMotion() || typeof Audio === "undefined") return;

  const audio = new Audio(SOUND_EFFECTS[name]);
  audio.loop = true;
  audio.volume = 0;
  currentAmbience = audio;
  currentAmbienceName = name;
  launchAmbience(audio, name);
}

export function stopNarration(): void {
  pendingNarration = null;
  if (currentNarration) {
    currentNarration.pause();
    currentNarration.currentTime = 0;
    currentNarration = null;
  }
  retireAmbience(SCENE_FADE_MS);
}

export function playNarration(name: SoundName, volume = 0.85): void {
  stopNarration();
  if (name === "comic1") playBgm(0.25);
  if (!canPlaySound()) return;

  setAmbience(SCENE_AMBIENCE[name] ?? null);

  const audio = new Audio(SOUND_EFFECTS[name]);
  audio.volume = clamp01(volume);
  currentNarration = audio;
  audio.play()?.catch((error: unknown) => {
    if (isAbortError(error)) return;
    if (currentNarration === audio) pendingNarration = { name, volume };
  });
}

let holdAudio: HTMLAudioElement | null = null;
let holdName: SoundName | null = null;
let pendingHold: { name: SoundName; volume: number } | null = null;
let ambienceSuspended = false;

function hardStopHold(): void {
  pendingHold = null;
  holdName = null;
  const audio = holdAudio;
  holdAudio = null;
  if (!audio) return;
  audio.pause();
  audio.currentTime = 0;
}

export function stopHoldSound(): void {
  pendingHold = null;
  const audio = holdAudio;
  const reuseAmbience = audio !== null && audio === currentAmbience;
  holdName = null;
  holdAudio = null;
  if (!audio) return;
  if (reuseAmbience) {
    const name = currentAmbienceName;
    rampVolume(audio, (name && AMBIENCE_VOLUME[name]) ?? 0.5, HOLD_FADE_MS);
    return;
  }
  rampVolume(audio, 0, HOLD_FADE_MS, () => {
    audio.pause();
    audio.currentTime = 0;
  });
}

export function startHoldSound(name: SoundName, volume = 0.65): void {
  if (!canPlaySound() || typeof Audio === "undefined") return;
  if (holdAudio && !holdAudio.paused) return;
  if (currentAmbienceName === name && currentAmbience !== null && !ambienceSuspended) {
    holdAudio = currentAmbience;
    holdName = name;
    rampVolume(currentAmbience, clamp01(volume), HOLD_FADE_MS);
    return;
  }

  const audio = new Audio(SOUND_EFFECTS[name]);
  audio.loop = true;
  audio.volume = clamp01(volume * uxSoundVolume());
  holdAudio = audio;
  holdName = name;
  audio.play()?.catch((error: unknown) => {
    if (isAbortError(error)) return;
    if (holdAudio === audio) pendingHold = { name, volume };
  });
}

function hardStopNarration(): void {
  pendingNarration = null;
  if (currentNarration) {
    currentNarration.pause();
    currentNarration.currentTime = 0;
    currentNarration = null;
  }
}

export function stopAllSounds(): void {
  hardStopNarration();
  retireAmbience(0);
  hardStopHold();
  for (const instance of activeClones) {
    instance.pause();
  }
  activeClones.clear();
  fadeOutBgm(150, false);
}

function suspendLoops(): void {
  ambienceSuspended = true;
  for (const audio of [bgmAudio, currentAmbience, currentNarration]) {
    audio?.pause();
  }
  hardStopHold();
}

function resumeLoops(): void {
  ambienceSuspended = false;
  if (desiredBgmVolume !== null) playBgm(desiredBgmVolume);
  const name = desiredAmbience;
  const audio = currentAmbience;
  if (!name || !audio?.paused || !canPlaySound() || reducedMotion()) return;
  if (holdName === name && holdAudio !== null) return;
  launchAmbience(audio, name);
}

declare global {
  interface Window {
    __socratesSoundEngineTeardown?: (() => void) | undefined;
  }
}

if (typeof window !== "undefined") {
  window.__socratesSoundEngineTeardown?.();

  const unlock = () => {
    if (pendingBgmVolume !== null) {
      const vol = pendingBgmVolume;
      pendingBgmVolume = null;
      playBgm(vol);
    }
    if (pendingNarration) {
      const { name, volume } = pendingNarration;
      pendingNarration = null;
      playNarration(name, volume);
    }
    if (pendingHold) {
      const { name, volume } = pendingHold;
      pendingHold = null;
      startHoldSound(name, volume);
    }
    if (pendingAmbience) {
      const name = pendingAmbience;
      pendingAmbience = null;
      setAmbience(name);
    }
  };
  const onMotionChange = (event: MediaQueryListEvent) => {
    if (!event.matches) return;
    retireAmbience(SCENE_FADE_MS);
  };
  const onVisibilityChange = () => {
    if (document.visibilityState === "hidden") suspendLoops();
    else resumeLoops();
  };
  const motionQuery =
    typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
  motionQuery?.addEventListener?.("change", onMotionChange);
  document.addEventListener("visibilitychange", onVisibilityChange);

  window.__socratesSoundEngineTeardown = () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    motionQuery?.removeEventListener?.("change", onMotionChange);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}
