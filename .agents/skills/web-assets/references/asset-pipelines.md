# Asset pipelines (provenance & recipes)

Facts verified against upstream sources; each carries its verification date. Re-verify before re-deriving.

## Fonts (PDF export)

| Asset | Upstream source | Weight | Bytes | cmap code points |
| --- | --- | --- | --- | --- |
| `NotoSansTC-Regular.woff` | [Google Fonts `3be1884`](https://github.com/google/fonts/blob/3be1884c48c3e45b52ecc725676a08f87776373e/ofl/notosanstc/NotoSansTC%5Bwght%5D.ttf) | 400 | 4,277,192 | 20,745 |
| `NotoSerifTC-SemiBold.woff` | [Google Fonts `8b0a1d0`](https://github.com/google/fonts/blob/8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5/ofl/notoseriftc/NotoSerifTC%5Bwght%5D.ttf) | 600 | 5,883,572 | 20,748 |

Conversion (FontTools 4.69.1, verified 2026-12-08): open the source with `TTFont(source)`, call `instantiateVariableFont(font, {"wght": weight}, inplace=True, updateFontNames=True)`, set `font.flavor = "woff"`, `save(target)`. Verify: no `fvar` in the output, `OS/2.usWeightClass` equals the target weight, cmap identical to the source. Both SIL OFL licenses ship as `public/NotoSansTC-OFL.txt` and `public/NotoSerifTC-OFL.txt`. First full PDF export downloads at most 10,160,764 bytes (~15% less than the original 11,941,968). WOFF (not TTF) reduces transfer; WOFF2 was rejected because the current pdfmake/fontkit combination cannot effectively glyph-subset it — small text already produced ~19 MB PDFs.

PDF layout: A4, light print palette independent of screen theme, colors read from `index.css` comic tokens and `stance-base-*` tokens (Tailwind `@theme static` keeps them readable from JS). Cluster dots/outlines/centers reuse the shared light-theme base tokens so dark-mode tints never land on white paper. Body 10.5 pt; pdfmake `lineHeight: 1.18` yields ~17.9 pt baseline distance with these font metrics. `pageBreakBefore` keeps labels, explanations, and evidence openings on the same page; the engagement table repeats its header. Each student starts a new document section with an identity header; footers show export kind and file-wide page numbers. PDF export dynamically imports pdfmake and downloads fonts only at export time via Vite asset URL imports (content-hashed `/assets/` URLs, one-year `immutable` `_headers` cache).

## 3D avatar (three.js)

Compress with `npx gltfpack -i src/lib/socrates/socrates.glb -o out.glb -cc -kn -vp 16 -vn 16 -vt 16 -vc 16` (7.9 MB → 1.8 MB, 2026-11-05); `scene.ts` attaches `MeshoptDecoder`. Re-run after every model update and verify `targetNames` (41 viseme/blink/brow morphs) and the mouth animation survived.

## VAD (Silero, #758)

`vadSegmenter` chunk (~118 KB gzip) dynamic-imports the first time voice mode activates, then shared page-wide. ONNX Runtime's `ort-wasm-simd-threaded.wasm` (~14.8 MB, ~3.9 MB gzip) and `.mjs` load via Vite `?url` (content-hashed `/assets/` URLs). `@ricky0123/vad-web` loads the AudioWorklet and Silero model by "directory prefix + fixed filenames", so per-file hashing is impossible — `apps/web/dev/vad-assets-plugin.ts` derives `/assets/vad-<hash>/` from the SHA-256 of both files (dev server middleware; emitted at build). Same one-year `immutable` cache; upgrades never serve stale files. Never use the package-default CDN path. The VAD `AudioContext` resumes only during recording and suspends after.

Segmentation: silence ≥1 s cuts a segment; each segment goes out as 16 kHz 16-bit WAV to `POST /api/stt`; results display in input order; the half-finished segment sends on release; all segments join with spaces into one message. Unvoiced time is not transcribed. The full `MediaRecorder` recording always runs in parallel as the fallback (VAD not loaded / load failure / 3 s startup timeout / no audio processed / any segment failure / VAD attaches ≥300 ms late while already speaking). Fallback covers content loss, not ordering.

## Story sprites (landing)

Pre-rendered WebP sprite sheets in `public/story/` play on `<canvas>`; after replacing artwork, bump `ASSET_VERSION` to invalidate the immutable cache.

## Story sound assets (landing, #128)

All tracks live under `public/sounds/`, wired through the single `SOUND_EFFECTS` map in `apps/web/src/lib/sound.ts` and loaded lazily — the engine constructs `Audio` elements on demand, so a muted first screen issues zero audio requests. Provenance and license status for every file live in `apps/web/public/sounds/ATTRIBUTION.md`; update that table in the same PR that wires or confirms an asset. `tornado_loop.mp3` is generated in-repo with ffmpeg (layered brown/pink/white noise, tremolo gusts, fade seams) and carries no third-party rights; several legacy tracks (BGM, narration, footsteps) predate #128 and their provenance is still `pending` — do not fabricate sources when updating the table.

Engine behavior: scene ambience tracks (`SCENE_AMBIENCE` map) crossfade over 700 ms via the shared `rampVolume` rAF primitive (single source of truth for every fade), BGM fades in over 900 ms, hold loops fade out over 120 ms; `stopAllSounds` and mute cut clones, narration, ambience, and holds immediately and send BGM through a short 150 ms fade-out. Ambience loops are suppressed under `prefers-reduced-motion` (a live listener retires them mid-session) and suspended on `visibilitychange` hidden, resuming on visible through the existing first-interaction unlock queue; leaving the landing route also clears the BGM desire, so backgrounding the tab on any other page never replays the story BGM.

## Voice-path history (why the current shape)

- Web Speech API rejected (#688): Chrome stops returning results after ~20 s of continuous speech, never fires `end`, and discards the trailing preview it also drops — the frontend never receives those words.
- TTS is guaranteed server-side: browser `speechSynthesis` depends on OS-installed voices and varies across platforms. Current model: `xai/grok-tts` (provider facts in the `providers` skill references).
- Melotts (former TTS) was deprecated 2026-11-20 (HTTP 410); grok-tts replaced it in #119.
- Barge-in (#315): mic and read-aloud share one output channel; `VoiceInputController` arbitrates at recording start.
- Avatar states: listening (micro pulse, tracks mic amplitude) / thinking (independent animation) / speaking (tracks TTS amplitude) — a single pulse grammar keeps barge-in visible. Mute instead of pause; interruption requires an explicit tap.
