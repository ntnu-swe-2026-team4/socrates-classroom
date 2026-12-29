# Asset pipelines (provenance & recipes)

Facts verified against upstream sources; each carries its verification date. Re-verify before re-deriving.

## Fonts (PDF export)

| Asset | Upstream source | Weight | Bytes | cmap code points |
| --- | --- | --- | --- | --- |
| `NotoSansTC-Regular.woff` | [Google Fonts `3be1884`](https://github.com/google/fonts/blob/3be1884c48c3e45b52ecc725676a08f87776373e/ofl/notosanstc/NotoSansTC%5Bwght%5D.ttf) | 400 | 4,277,192 | 20,745 |
| `GenSenRounded2TW-Bold.woff` | [ButTaiwan `d347d3f`](https://github.com/ButTaiwan/gensen-font/blob/d347d3fffcb45e08857052433a0b432ed4f7ace8/otf/TW/GenSenRounded2TW-B.otf) | 700 | 10,406,052 | 35,382 |

Noto Sans conversion (FontTools 4.69.1, verified 2026-12-08): open the source with `TTFont(source)`, call `instantiateVariableFont(font, {"wght": weight}, inplace=True, updateFontNames=True)`, set `font.flavor = "woff"`, `save(target)`. Verify: no `fvar` in the output, `OS/2.usWeightClass` equals the target weight, cmap identical to the source. GenSen Bold is the upstream OTF saved with `flavor = "woff"`, cmap untouched. The SIL OFL licenses ship as `public/NotoSansTC-OFL.txt`, `public/GenSenRounded2TW-OFL.txt`, and `public/Fraunces-OFL.txt`. First full PDF export downloads at most 14,683,244 bytes. WOFF (not TTF) reduces transfer; WOFF2 was rejected because the current pdfmake/fontkit combination cannot effectively glyph-subset it — small text already produced ~19 MB PDFs.

## Fonts (display text)

`--font-serif` in `src/index.css` points at `--font-comic-serif`: Fraunces (`@fontsource-variable/fraunces`), then GenSen Rounded 2 TW 400/700 (v2.100, same upstream commit as the PDF font). GenSen has no npm package and each OTF is ~16 MB, so `src/assets/gensen/` holds WOFF2 slices: the first groups reuse the `unicode-range` partition of `@fontsource-variable/noto-sans-tc`, and every remaining upstream code point goes into 300-character groups, so the union equals the full cmap. `AppShell` aliases `--font-serif` to the sans stack for its chrome and `.ht-theme` restores it, so both assignments must stay. Upstream reserves only the name "Source", so the slices keep the GenSen name.

Regenerate (FontTools 4.60.2 with brotli, verified 2026-12-30) from a directory holding `GenSenRounded2TW-R.otf` and `GenSenRounded2TW-B.otf`:

```bash
python3 .agents/skills/web-assets/scripts/build-gensen.py <otf-dir> apps/web/node_modules/@fontsource-variable/noto-sans-tc/index.css apps/web/src/assets
pnpm exec biome format --write apps/web/src/assets/gensen/index.css
```

## PDF layout

A4, light print palette independent of screen theme, colors read from `index.css` comic tokens and `stance-base-*` tokens (Tailwind `@theme static` keeps them readable from JS). Cluster dots/outlines/centers reuse the shared light-theme base tokens so dark-mode tints never land on white paper. Body 10.5 pt; pdfmake `lineHeight: 1.18` yields ~17.9 pt baseline distance with these font metrics. `pageBreakBefore` keeps labels, explanations, and evidence openings on the same page; the engagement table repeats its header. Each student starts a new document section with an identity header; footers show export kind and file-wide page numbers. PDF export dynamically imports pdfmake and downloads fonts only at export time via Vite asset URL imports (content-hashed `/assets/` URLs, one-year `immutable` `_headers` cache).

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
