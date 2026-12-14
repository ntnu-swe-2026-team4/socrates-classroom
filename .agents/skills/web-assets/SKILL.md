---
name: web-assets
description: >-
  Asset pipelines and interaction decisions for the Socrates Classroom SPA:
  Noto font subsetting for PDF export, gltfpack 3D avatar compression and
  morph verification, VAD (Silero) hashed asset dirs, story sprite sheets,
  and the voice-path decisions (server-side TTS, no Web Speech API, barge-in).
  Use when touching fonts, PDF export, the 3D avatar, voice input/output, or
  heavy static assets.
---

# Web assets & voice-path decisions

Structural SSOTs: `apps/web/src/lib/` (asset loaders), `apps/web/public/`, `apps/web/dev/vad-assets-plugin.ts`, `packages/dialogue/src/orpc/voice.ts` (STT/TTS routes). Pipeline details and provenance: [`./references/asset-pipelines.md`](./references/asset-pipelines.md).

## Rules that were learned the hard way

- **Fonts**: PDF export uses only two static WOFFs (Noto Sans TC Regular 400, Noto Serif TC SemiBold 600) with complete upstream cmaps — never subset against UI strings (user text needs the full cmap) and never fake weights with one variable font. Re-derive from upstream with FontTools per [`./references/asset-pipelines.md`](./references/asset-pipelines.md). WOFF2 is not viable: pdfmake/fontkit cannot effectively subset it (≈19 MB PDFs).
- **3D avatar**: after any model update, re-run gltfpack (`-cc -kn -vp 16 -vn 16 -vt 16 -vc 16`) and verify all 41 `targetNames` (viseme/blink/brow morphs) and the mouth animation survived.
- **VAD / story assets**: VAD wasm + worklet load under a content-hash directory (`/assets/vad-<hash>/`) produced by `apps/web/dev/vad-assets-plugin.ts` — never the package-default CDN path. Landing story sprites live in `public/story/` (WebP sheets on `<canvas>`); after swapping artwork, bump `ASSET_VERSION`. Both ride the one-year `immutable` `_headers` cache.
- **Voice input**: never use the Web Speech API — Chrome stops returning results after ~20 s of continuous speech and never fires `end` (#688). The path is MediaRecorder + server STT (whisper), with browser-side Silero VAD segmenting on ≥1 s silence (each segment 16 kHz 16-bit WAV to `POST /api/stt`); the full recording always runs in parallel as the fallback when VAD is late, silent, or failing. The VAD `AudioContext` resumes only while recording and suspends after.
- **Voice output**: TTS is guaranteed server-side (`xai/grok-tts` via the AI binding) — browser `speechSynthesis` depends on OS voices and differs across platforms.
- **Barge-in**: microphone and read-aloud share one output channel — any recording start (including hold-to-talk) first terminates ongoing TTS, arbitrated by `VoiceInputController` at recording start (#315).
- **Streaming discipline**: no per-token animation; caret hard blink (`steps(2)`); shimmer only on status lines; `aria-busy` + sentence-batch `aria-live`; auto-scroll releases on upward scroll. Motion budget: one message entrance + caret + avatar ambient animation, nothing else; `prefers-reduced-motion` everywhere; no View Transitions on LCP-sensitive routes.
- **Heavy assets**: evaluate download cost before adding large static assets (`public/story/`, `src/lib/socrates/socrates.glb`); audit with the `web-perf` skill.
