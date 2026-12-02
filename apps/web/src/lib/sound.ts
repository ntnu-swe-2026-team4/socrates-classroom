import { getCompanion } from "@/lib/companion";

export const SOUND_EFFECTS = {
  click: "/sounds/tap_01.mp3",
  tap2: "/sounds/tap_02.mp3",
  swipe: "/sounds/swipe_01.mp3",
  toggleOn: "/sounds/toggle_on.mp3",
  toggleOff: "/sounds/toggle_off.mp3",
  turnPage: "/sounds/turn_page.mp3",
  comic1: "/sounds/comic_1.mp3",
  comic3: "/sounds/comic_2_3.mp3",
  comic_band: "/sounds/comic_band.mp3",
  comic4: "/sounds/comic_4.mp3",
  comic5: "/sounds/comic_5.mp3",
  comic6: "/sounds/comic_6.mp3",
  bgm: "/sounds/bgm_story_loop.mp3",
  walk: "/sounds/walk.mp3",
  whispering: "/sounds/whispering.mp3",
  rockMove: "/sounds/rock_move.mp3",
} as const;

export type SoundName = keyof typeof SOUND_EFFECTS;

export const UX_SOUND_STORAGE_KEY = "socrates:ux-sound";

export function isUxSoundEnabled(): boolean {
  try {
    const value = localStorage.getItem(UX_SOUND_STORAGE_KEY);
    return value === null ? false : value === "1"; // ⬅️ 改為預設靜音 (false)
  } catch {
    return false;
  }
}

function canPlaySound(): boolean {
  return isUxSoundEnabled() && !getCompanion().muted;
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

export function playSound(
  name: SoundName,
  volume = 0.5,
  opts: { survivesStopAll?: boolean } = {},
): void {
  if (!canPlaySound()) return;

  const base = getAudio(name);
  if (!base) return;

  const instance = base.cloneNode();
  if (!(instance instanceof HTMLAudioElement)) return;
  instance.volume = Math.max(0, Math.min(1, volume));
  if (!opts.survivesStopAll) {
    activeClones.add(instance);
    instance.addEventListener("ended", () => activeClones.delete(instance), { once: true });
  }
  instance.play()?.catch(() => {
    activeClones.delete(instance);
  });
}

// ==========================================
// 背景音樂（BGM）循環與淡出控制器
// ==========================================
let bgmAudio: HTMLAudioElement | null = null;
let bgmFadeRaf: number | null = null;
let pendingBgmVolume: number | null = null;
let desiredBgmVolume: number | null = null; // 新增：記錄目前畫面是否應該播放 BGM

export function playBgm(volume = 0.25): void {
  desiredBgmVolume = volume;
  if (!canPlaySound() || typeof Audio === "undefined") return;

  if (bgmFadeRaf !== null) {
    cancelAnimationFrame(bgmFadeRaf);
    bgmFadeRaf = null;
  }

  if (!bgmAudio) {
    bgmAudio = new Audio(SOUND_EFFECTS.bgm);
    bgmAudio.loop = true;
  }

  bgmAudio.volume = Math.max(0, Math.min(1, volume));

  if (!bgmAudio.paused) return;

  bgmAudio
    .play()
    ?.then(() => {
      pendingBgmVolume = null;
    })
    ?.catch(() => {
      pendingBgmVolume = volume;
    });
}

export function fadeOutBgm(durationMs = 800, clearDesired = true): void {
  if (clearDesired) desiredBgmVolume = null;
  pendingBgmVolume = null;
  if (!bgmAudio) return;

  if (bgmFadeRaf !== null) {
    cancelAnimationFrame(bgmFadeRaf);
    bgmFadeRaf = null;
  }

  const audio = bgmAudio;
  const startVolume = audio.volume;
  if (startVolume <= 0 || durationMs <= 0) {
    audio.pause();
    audio.currentTime = 0;
    return;
  }

  let startTime: number | null = null;

  const step = (now: number) => {
    if (startTime === null) startTime = now;
    const elapsed = Math.max(0, now - startTime);
    const progress = Math.min(Math.max(elapsed / durationMs, 0), 1);
    audio.volume = Math.min(1, Math.max(0, startVolume * (1 - progress)));

    if (progress < 1) {
      bgmFadeRaf = requestAnimationFrame(step);
    } else {
      audio.pause();
      audio.currentTime = 0;
      bgmFadeRaf = null;
    }
  };

  bgmFadeRaf = requestAnimationFrame(step);
}

// ==========================================
// 故事旁白（Narration）單聲道控制器
// ==========================================
let currentNarration: HTMLAudioElement | null = null;
let currentAmbience: HTMLAudioElement | null = null;
let pendingNarration: { name: SoundName; volume: number } | null = null;

export function stopNarration(): void {
  pendingNarration = null;
  if (currentNarration) {
    currentNarration.pause();
    currentNarration.currentTime = 0;
    currentNarration = null;
  }
  if (currentAmbience) {
    currentAmbience.pause();
    currentAmbience.currentTime = 0;
    currentAmbience = null;
  }
}

export function playNarration(name: SoundName, volume = 0.85): void {
  stopNarration();
  if (!canPlaySound()) return;

  if (name === "comic1") {
    playBgm(0.25);
  }

  if (!canPlaySound()) return;

  if (name === "comic1") {
    const walkAudio = new Audio(SOUND_EFFECTS.walk);
    walkAudio.loop = true;
    walkAudio.volume = 0.9;
    currentAmbience = walkAudio;
    walkAudio.play()?.catch(() => {});
  }

  if (name === "comic5") {
    const whisperAudio = new Audio(SOUND_EFFECTS.whispering);
    whisperAudio.loop = true;
    whisperAudio.volume = 0.6;
    currentAmbience = whisperAudio;
    whisperAudio.play()?.catch(() => {});
  }

  const src = SOUND_EFFECTS[name];
  if (!src) return;

  const audio = new Audio(src);
  audio.volume = Math.max(0, Math.min(1, volume));
  currentNarration = audio;
  audio.play()?.catch(() => {
    pendingNarration = { name, volume };
  });
}

if (typeof window !== "undefined") {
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
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

let holdAudio: HTMLAudioElement | null = null;
let pendingHold: { name: SoundName; volume: number } | null = null;

export function startHoldSound(name: SoundName, volume = 0.65): void {
  if (!canPlaySound() || typeof Audio === "undefined") return;
  if (holdAudio && !holdAudio.paused) return;

  const src = SOUND_EFFECTS[name];
  if (!src) return;

  const audio = new Audio(src);
  audio.loop = true;
  audio.volume = Math.max(0, Math.min(1, volume));
  holdAudio = audio;
  audio.play()?.catch(() => {
    pendingHold = { name, volume };
  });
}

export function stopHoldSound(): void {
  pendingHold = null;
  if (holdAudio) {
    holdAudio.pause();
    holdAudio.currentTime = 0;
    holdAudio = null;
  }
}

export function stopAllSounds(): void {
  stopNarration();
  stopHoldSound();
  for (const instance of activeClones) {
    instance.pause();
  }
  activeClones.clear();
  fadeOutBgm(150, false); // 傳入 false，按靜音時保留 desiredBgmVolume，重新打開才會恢復
}

export function resumeDesiredBgm(): void {
  if (desiredBgmVolume !== null) {
    playBgm(desiredBgmVolume);
  }
}
