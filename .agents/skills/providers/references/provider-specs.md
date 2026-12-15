# Provider specs & verification tables

External-world facts that cannot be derived from code. Policy and runbooks: [`../SKILL.md`](../SKILL.md). Historical measured data: [`../scale-design/references/provider-benchmarks.md`](../../scale-design/references/provider-benchmarks.md). Verify pricing/retention against the linked sources before relying on any row; record every new verification with a YYYY-MM-DD date.

## Platform pool (current, YAML `availability`)

| Role | Provider | Model | ZDR |
| --- | --- | --- | --- |
| Dev-only | GLM Coding Plan Global (`zai`) | GLM-5.3 / GLM-5.4 (plan-gated); YAML `glm` provider serves glm-4.6 / glm-4.7 / glm-5.3 / glm-4.5-air | ✗ (and terms forbid product backends) |
| Production head (priority 1) | CF Workers AI (`AI` binding) | `@cf/zai-org/glm-5.3` | ✓ (official Zero retention + No training) |
| Relay (priority 2, #708, added 2026-12-06) | CF Workers AI | `@cf/deepseek-ai/deepseek-v4.1-flash-1017` | ✓; 1,048,576 window so overflow-prone turns don't fall to the 131k member; $0.30/$1.20 per 1M |
| Last resort (priority 3) | CF Workers AI | `@cf/zai-org/glm-4.7-flash` | ✓; free neurons, 300 rpm, 131,072 window |

Student (production-chain) traffic is all-ZDR; the Coding Plan never touches student data. The retired self-hosted DGX Spark head left the product line 2026-11-10 (unstable hardware, not temporary). A future self-hosted endpoint needs a runtime admin-configured custom URL — a different mechanism from build-time YAML compilation, tracked separately. The head is the same z-ai GLM-5.3 family as the first fallback for tone continuity (#401); a 131k-window overflow failure costs more than one brain switch.

## CF Workers AI facts (verified 2026-11-05 / 2026-11-27)

- Free tier: **10,000 Neurons/day** (Free and Paid, resets 00:00 UTC); beyond that $0.011/1k Neurons (Workers Paid required). **Local dev (remote binding) inference counts against the same limits.**
- Paid-model list (needs Workers Paid or prepaid AI Gateway credits): `@cf/zai-org/glm-5.2`/`glm-5.3`/**`glm-5.3-flash`**, `@cf/moonshotai/kimi-k2.6`/`kimi-k2.7-code`, `@cf/deepseek-ai/deepseek-v4*`. **`@cf/zai-org/glm-4.7-flash` is NOT on the list (free neurons).** `glm-5.3-flash` remains on Cloudflare's paid list but is NOT usable in BYOK since pi-ai 1.9 trimmed it from its cloudflare-workers-ai catalog (#657): the admin-key model whitelist (`keyableProvider().getModels()`) no longer offers that id, and the repo's zdr test fixture moved to `@cf/zai-org/glm-5.3`; platform routing via `providers.config.yaml` is unaffected.
- Rates: text generation default **300 req/min**; paid-list models: standard billing **20 req/min**, prepaid credits **50 req/min** (per account per model).
- AI Gateway credits (Unified Billing, 2026-11-05): prepaid only, no monthly free tier, 5% purchase fee (card only), pass-through inference pricing. **Unified billing switched on 2026-11-23**: `createAI` routes Workers AI inference through gateway id `default` (same gateway/balance as websearch), so paid-list models get the 50 rpm tier. Gateway logging/caching stays off (ZDR baseline). **`402 web_search_payment_required` = zero credits.**
- ZDR: `@cf/` models are officially "Zero data retention" + "No training". Exception: enabling AI Gateway logging/caching stores content — never for student traffic.

### Voice models

- STT: `@cf/openai/whisper-large-v3-turbo` (ZDR yes, $0.0005/audio-min ≈ 46.63 neurons); binding input is a base64 string (`audio: string | {body, contentType}`).
- TTS: `xai/grok-tts` (YAML `voice.tts`), third-party via AI Gateway Unified Billing (Cloudflare-managed xAI credentials, credits-funded), model page marks Zero data retention: Yes, **$0.000015/char**, xAI Terms of Service. Binding input (pass the object directly, no `input` wrapper): `text` (1–15000 chars) + `language` (**required**, BCP-47 or `auto`; 20 languages + `auto` incl. `zh`, `en`, `es-MX`, `es-ES` — no plain `es`) + `voice_id` (default `eve`; built-ins eve/ara/rex/sal/leo; voice.ts pins `rex`); output MP3 24 kHz/128 kbps by default. `env.AI.run` returns `.result.audio` = presigned URL; the server fetches and streams it. Unified Billing ZDR covers Cloudflare-managed credentials only, not BYOK, and does not control gateway logging.
- `@cf/myshell-ai/melotts` was deprecated (HTTP 410, error 5028, from 2026-11-20); replaced by grok-tts in #119 (2026-11-10). Its zh output had English-accented gibberish.
- Upgrade path, trigger conditions, and candidate-model inventory (flux / smart-turn-v2 / grok-voice / Azure Neural TTS etc., #752): [Voice pipeline upgrade path](#voice-pipeline-upgrade-path-752-verified-2026-12-07--2026-12-14) below.

## Voice pipeline upgrade path (#752, verified 2026-12-07 / 2026-12-14)

Observation record and upgrade path, **not scheduled work**: the current voice pipeline (`POST /voice/stt` push-to-talk ≤ 15 MB → `@cf/openai/whisper-large-v3-turbo`; `POST /voice/tts` → `xai/grok-tts`, specs above) stays unchanged; MUST NOT migrate before an observed failure. Prices and terms are whatever each vendor's page says on the day.

### Trigger conditions and scope boundaries

- **Upgrade trigger**: grok-tts zh-TW quality (`voice_id: "rex"`) is unmeasured; test it once before a public demo or real classroom use, and only start a TTS replacement (candidates below) on an observed quality failure (misread characters, wrong accent). No pre-migration. STT stays as long as the current model works.
- **No full-duplex realtime voice**: push-to-talk is deliberate classroom-order design (40 simultaneous full-duplex voices is a noise disaster); speech-to-speech models stay inventoried only, never on the product line.
- **No self-hosted GPU node pool**: the T3-style self-hosted full-duplex pipeline (Silero VAD + Smart Turn ONNX + self-hosted ASR/TTS GPU node pool) has been commoditized by the CF catalog (mapping below — only the VAD/segmentation/barge-in design semantics keep reference value); self-hosted stays out of production (the DGX Spark head left the product line, see the platform-pool section; #49's old DGX leg is gone).

### T3 self-hosted → CF hosted mapping

| T3 self-hosted | CF counterpart | Price | ZDR |
| --- | --- | --- | --- |
| Self-hosted ASR node pool | [`@cf/deepgram/flux`](https://developers.cloudflare.com/workers-ai/models/flux/) (WS streaming conversational ASR for voice agents, `EagerEndOfTurn`/`TurnResumed` turn events; official docs demo opening the upstream socket from a Durable Object) | $0.0077/audio-min (websocket) | ✓ (official) |
| Silero VAD + Smart Turn | [`@cf/pipecat-ai/smart-turn-v2`](https://developers.cloudflare.com/workers-ai/models/smart-turn-v2/) (native audio turn detection, returns `is_complete`/probability) | $0.000338/audio-min | ✓ (official) |
| In-house Realtime-compatible WS | [`xai/grok-voice`](https://developers.cloudflare.com/ai/models/xai/grok-voice/) (full-duplex speech-to-speech, WS `input_audio_buffer.append` events) | $0.05/audio-min + $0.004/text message | ✓ (third-party, xAI Terms of Service) |

### Candidate models

- **STT (zh-capable)**:
  - Current: `@cf/openai/whisper-large-v3-turbo` (specs in Voice models above).
  - Streaming upgrade first choice: `@cf/deepgram/flux`; general realtime ASR: [`@cf/deepgram/nova-3`](https://developers.cloudflare.com/workers-ai/models/nova-3/).
  - Keyed-leg immediate fit (OpenAI-compatible): [Groq](https://console.groq.com/docs/speech-to-text) `whisper-large-v3` ($0.111/hr) and `whisper-large-v3-turbo` ($0.04/hr); OpenAI [`gpt-realtime-whisper`](https://developers.openai.com/api/docs/models/gpt-realtime-whisper) (streaming STT, $0.017/audio-min, billed by audio duration).
- **Turn detection**: `@cf/pipecat-ai/smart-turn-v2` (table above).
- **TTS (zh-TW quality ranking)**:
  1. **Azure Neural TTS** — quality ceiling: native Taiwan-accent trio (`zh-TW-HsiaoChenNeural` / `zh-TW-HsiaoYuNeural` / `zh-TW-YunJheNeural`, [voice list](https://learn.microsoft.com/azure/ai-services/speech-service/language-support)); F0 tier 500k chars/month free, $15 per 1M chars. Wiring = a new gateway provider kind (Azure Speech is SSML/REST, not OpenAI-compatible) + keyed leg, ledger as usual.
  2. [Gemini TTS](https://ai.google.dev/gemini-api/docs/speech-generation) (Taiwan accent setting, natural-language style control); Google Cloud TTS `cmn-TW` ([6 voices](https://cloud.google.com/text-to-speech/docs/voices), accent acceptable, no Chirp3-HD expressive tier).
  3. Current `xai/grok-tts` (specs in Voice models above; zh-TW quality unmeasured = the trigger condition).
  4. MiniMax `speech-2.8-hd` / `speech-2.8-turbo` (zh strength: [`language_boost: "Chinese"`](https://platform.minimax.io/docs/api-reference/speech-t2a-http), pinyin/IPA pronunciation overrides inside half-width brackets, `<#x#>` pause control — misread polyphonic characters can be pinned directly); own API, needs a provider kind.
  5. [ElevenLabs](https://elevenlabs.io/docs) (most expressive; zh still leans China-accented).
  - The CF catalog has no other zh TTS: only grok-tts (`@cf/myshell-ai/melotts` deprecated, see Voice models above); `@cf/deepgram/aura-2-en` / `aura-2-es` have **no Chinese**.
- **Full-duplex speech-to-speech (out of scope, inventory only)**: `xai/grok-voice` (table above); OpenAI [`gpt-realtime-2.1`](https://developers.openai.com/api/docs/models/gpt-realtime-2.1) (audio $32/1M input, cached $0.4, $64/1M output, 128K context, adjustable reasoning effort).

### Wiring notes

- CF's official voice-agent reference loop: `Flux (STT) → LLM → Aura (TTS)` with the relay layer pointing straight at a Durable Object — same shape as this repo's DO architecture (semantics reference only; actual wiring stays gated by the trigger condition).
- Groq/OpenAI STT are OpenAI-compatible: the keyed leg (`openai-completions` kind) plugs in directly; Azure Speech and MiniMax are proprietary APIs — both wire as a new gateway provider kind (Azure also has an AI Gateway path to investigate).

## OpenCode Go (first overflow option)

- pi builtin `opencode-go` (env `OPENCODE_API_KEY`); endpoint `https://opencode.ai/inference/go/…`.
- Quotas (per-model request estimates): Go $10/mo: GLM-5.3-Flash 6,320 req/5h · 15,790/wk · 31,580/mo, GLM-5.3 220/5h; Go Plus $40/mo: Flash 18,960/5h, GLM-5.3 1,760/5h; Go Teams $20/person/mo (≈ Go +5% each).
- Concurrency: unpublished; multi-session by design — requires self-reported user-agent + a fixed `x-opencode-session` per thread (prompt-cache node affinity). Client requirements: `User-Agent: socrates-classroom/1.0` (never a generic SDK name).
- ZDR (official per-model privacy table): GLM-5.3-Flash/5.3/5.2, Kimi, Qwen, MiniMax, MiMo = training: Not used + retention **0 days** ✅. ⚠️ Grok / GPT Luna / Claude Haiku = 30 days; Muse Spark / Iceman **train on data** (never in fallback); DeepSeek = 0 days per the same table, but the agreement's monthly renewal window lapsed 2026-11-30 — treat DeepSeek ZDR as expired/unverified until re-verified against the live table.
- Terms: no hard "in-product only" clause ("designed for OpenCode and other coding agents…"); third-party clients have official Harness docs. Being a non-coding agent is a gray area — **email them before production use**.

## GLM Coding Plan Global (dev-only)

- pi builtin `zai` (env `ZAI_API_KEY`); OpenAI-compatible endpoint `https://api.z.ai/api/coding/paas/v4` (also Anthropic `/api/anthropic`, Responses `/api/v1`). Plan-gated models now include GLM-5.3 and GLM-5.4; the repo's YAML `glm` provider (dev traffic) serves glm-4.6 / glm-4.7 / glm-5.3 / glm-4.5-air — reconcile with `apps/server/providers.config.yaml` before adding a plan model.
- Usage: 5-hour + weekly dual windows, credits: Lite 2,000/5h · 10,000/wk; Pro 12,000 · 60,000; Max 28,000 · 140,000; off-peak half price, peak (Mon–Fri 14:00–18:00 UTC+8) Flash 0.4× / 5.3 1.2× / 3×.
- Concurrency: officially unpublished (Max > Pro > Lite, dynamic); community measurements Lite/Pro ≈ 1, Max dynamic ≈ 30, with a 5→2→1 tightening precedent (zai-org/GLM-4 #802).
- Terms: ⚠️ "officially supported tools and product environments only" (ZCode/Claude Code/Cline/Roo Code/Kilo/Goose/OpenCode…) + "no account sharing / multi-user" → **never a classroom product backend**; dev and teacher personal assistant only.
- Error codes (cooldown classification uses HTTP response status; upstream numeric business codes do not drive it): 1302/1305 rate-limit overload; 1308/1310/1316/1317 window exhausted; 1313 fair-use throttle; 1309 subscription expired.

## OpenRouter (aggregator / BYOK routing)

- pi builtin `openrouter` (env `OPENROUTER_API_KEY`); also on Cloudflare AI Gateway's provider-native list.
- GLM pricing (2026-12-15 spot check — prices vary per upstream provider, verify live before relying): `z-ai/glm-5.3-flash` ≈ $0.0356/M in · $0.0815/M out via Relace, $0.0375/$0.125 via Fireworks Spot (1M ctx, cheaper than the Workers AI glm-4.7-flash rate); `z-ai/glm-5.3` ~$0.07/$1.40; `GLM Flash Latest` auto-follows; batch cheaper. 35+ providers auto-failover.
- Rates: no fixed account RPM for paid models (global capacity scheduling, per model); free `:free` models 20 RPM · 50–1000 req/day.
- ZDR: account/guardrail/per-request `zdr: true` routes only to 0-day endpoints, failing closed. OpenRouter stores no prompts/responses unless you opt into logging or trade data use for a 1% discount — **keep both off**. Training opt-out is account-level (paid/free separate).
- BYOK: 60+ providers; free-tier allowance measured in list-price inference value (PAYG $25k/mo, Enterprise $200k), 5% beyond; optional failover back to OpenRouter routing when a key's quota is spent.

## BYOK layers (decided #82)

| Layer | Mechanism | Applies |
| --- | --- | --- |
| AI Gateway BYOK | key lives in the CF gateway; Worker never touches it; provider-native list only (**no Z.AI**) | unified observability/billing with list-only providers |
| OpenRouter BYOK | 60+ providers, one API, analytics; free under $25k/mo then 5% | your own Z.AI/other key with OpenRouter routing/failover |
| **Product teacher keys (#82, shipped)** | one key per provider per teacher (AES-GCM in D1, `sort_order` = chain order); students have no BYOK entry and always ride the platform chain | student-traffic compliance single-sourced (platform chain all ZDR); the byok REST endpoints were retired |

## Judgment models (per-turn violation & emotion classification)

Both use `@cf/cloudflare/clef-flash` via the injected `ClassifierRun` port (`packages/dialogue/src/extensions/avatar/index.ts`, `extensions/judgment/classify.ts`). Violation classification reads student speech → same ZDR hard gate as generation. Candidates:

| Candidate | Provider | Model | ZDR | Input price | Verdict |
| --- | --- | --- | --- | --- | --- |
| Clef-flash | CF Workers AI (`AI` binding) | `@cf/cloudflare/clef-flash` (9B) | ✓ (official) | $0.038/M · 3,455 neurons/M | primary (YAML `classifiers`) |
| Clef | CF Workers AI | `@cf/cloudflare/clef` (27B) | ✓ (official) | $0.240/M · 21,818 neurons/M | backup (unset) |
| Clef-2 / Clef-Omni / Clairic / Clairic-flash | CF Workers AI | `@cf/cloudflare/{clef-2, clef-omni, clairic, clairic-flash}` | ✓ (official) | see model pages | newer variants, unevaluated — re-test before adopting |

Account-level rate limit: the Clef family shares **System One — 500 rpm** (verify current value on the Workers AI limits page before load planning).
| Jev (direct) | TypeSafe (`api.typesafe.ai`) | `jev-latest` | ✗ (no ZDR for normal accounts) | $0.042/M | rejected |
| Jev (via OpenCode / Workers AI) | OpenCode Zen / CF | `jev-1.13*` / `typesafe/jev*` | ⚠️ unverified | $0.042/M | rejected |

Clef specs & constraints (verified 2026-11-08):

- Context window: `clef` 65,536 tokens, `clef-flash` 24,576; output is unbilled; both share the account-level 10,000 Neurons/day free allowance. Newer variants (clef-2, clef-omni, clairic, clairic-flash) have their own windows — check the model pages.
- Question type is `choice`: violation options = `ViolationType` (`packages/contract/src/index.ts`), fed only the student's latest sentence truncated to 2,000 chars (no history); emotion options `happy`/`angry`/`confused`/`neutral` (assistant reply text).
- ZDR constraints: MUST NOT route through AI Gateway; report batch scoring MUST NOT use Workers AI async/batch; MUST NOT add Jev to YAML.

## Reasoning effort & search providers

- Current effort config (blind-test data in the benchmarks reference): main session (`PROFILES.socrates.thinkingLevel`) and `class-report` = `"low"`; BTW (`forkBtw` override), `lookup`, `topic-gen`, and remaining report profiles = `"high"`.
- `glm-5.3` on Workers AI accepts `low`/`high`/`max` (default `max`); `off` omits `reasoning_effort` and falls back to the model default `max` — **MUST NOT use `off`** to disable reasoning.
- Search: current default is the Cloudflare Web Search API → Ceramic (official ZDR marker); Serper measured better for zh/en but ZDR is not confirmed in writing. Details in the benchmarks reference §3.

## Tool-support list (#670)

Socratic dialogue, reports, and judgment all rely on tool calls (`propose_conclusion`, `report_violation`, `web_search`, `submit_*`). Tool-less models fail **silently**: no conclusion, no violation reports, endless report generation.

- List: `packages/gateway/src/tool-support.ts` — currently only Workers AI `@cf/openai/gpt-oss-20b` (pi's `cloudflare-workers-ai` uses that id; `cloudflare-ai-gateway` prefixes `workers-ai/`; both blocked).
- Evidence is empirical (2026-12-04): 3 runs each of a no-arg conclude scenario and an arg'd get-weather scenario against `/ai/run` (plain + streaming) and the BYOK `/ai/v1/chat/completions` — gpt-oss-20b: weather 9/9, conclude 0/9 (it prints the JSON as plain text). gpt-oss-120b, llama-4-scout, and control glm-4.7-flash: 9/9 both.
- A model page's schema is not evidence: gpt-oss-120b and llama-4-scout lack `tool_choice` in their input schema yet return `tool_calls`. Untested schema-less models (`granite-4.0-h-micro`, `llama-3.3-70b-instruct-fp8-fast`, `mistral-small-3.1-24b-instruct`, `qwen3-30b-a3b-fp8`) are not blocked; add them if they fail in practice. pi's catalog has no tool-capability field — the list is hand-maintained; re-test when onboarding new models.
- API-callable ≠ stable in conversation: llama-4-scout passed 9/9 but #670 reports it not proposing conclusions in-app (long-prompt behavior; a static list cannot catch this).
- BYOK: `GET .../providers/:provider/models` hides listed models; `PUT .../models` adding one returns `422 byok_model_no_tools`. Platform chain: `GatewayConfigSchema` rejects YAML availability members pointing at listed models (config load fails in CI). Pre-existing `teacher_key_models`/`admin_key_models` rows are not blocked at runtime (known gap).

## Upstream failure codes (#221, decided 2026-11-21)

Upstream rate limits/timeouts never become new API error codes: pi-durable settles all upstream failures as `model_error` + free-text detail, and upstream member trial-and-error/retry backoff is pi's domain — anything reaching the API layer is `llm_unavailable` (REST 502 / WS error frame). The reserved `llm_rate_limited`/`llm_timeout`/`already_streaming` codes were deleted from `ERROR_CODES`/`messages.ts`.

## Cooldown failure classification (#473, updated #709, 2026-12-13)

`groupStream` records each response status from Pi's `StreamOptions.onResponse` by model id, then classifies only the status reported for the model that emitted the error. A previous fallback leg's status cannot classify a later leg that failed without a response. The callback is still forwarded to the caller. Upstream `errorMessage` embeds provider response bodies and may echo user input (for example, OpenRouter moderation `metadata.flagged_input`), so body text and status-like strings MUST NOT promote a failure class.

| HTTP status | Class and retry hint |
| --- | --- |
| `402` | `credit`, regardless of body |
| `429` | `credit` if the body says insufficient credits/balance; `quota` if it says quota/billing; otherwise `rate_limit`. Parse supported body retry hints. |
| `503` | `general`; parse supported body retry hints. |
| Other status, no response, or mid-stream failure after `200` | `general`; ignore body hints. |

The callback exposes response headers, but the current cooldown path only parses retry hints from the error message body. Rest ladders (magpie `restAfterMarked`-style):

| Class | Rest |
| --- | --- |
| `credit` (`402`; or `429` with insufficient credits/balance) | 30 min fixed |
| `quota` (`429` with quota/billing wording) | 15 min fixed |
| `rate_limit` (other `429`) | 60 s doubling per consecutive failure, cap 30 min; honored body retry hint within cap |
| `general` | 60 s doubling, cap 10 min; `503` body retry hint honored within cap |

Base 60 s matches #99's platform cooldown map; the 5-consecutive-failure threshold predates #473, ladder exponent `failures - MAX_FAILURES_FOR_COOLDOWN`. Rest state persists via write-through snapshots into DO storage (hydrate on rebirth, prune after 24 h) — never D1 (hot-path latency, single-fact-source philosophy). No quota re-read / background probe in phase 1 (≤30 min rests make one real provider call per resting member uneconomical; revisit with #80 healthchecks).

## Sources

- OpenCode Go: https://opencode.ai/docs/go/ · pi × OpenCode: https://opencode.ai/v2/docs/console/harnesses/pi/
- Z.AI Coding Plan: https://docs.z.ai/devpack/overview · usage policy: https://docs.z.ai/devpack/usage-policy · tools: https://docs.z.ai/devpack/tool/others · error codes: https://docs.z.ai/api-reference/api-code
- Workers AI limits: https://developers.cloudflare.com/workers-ai/platform/limits/ · privacy (ZDR/no training): https://developers.cloudflare.com/workers-ai/platform/privacy/ · pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/ · catalog: https://developers.cloudflare.com/workers-ai/models/
- Workers AI data usage (ZDR exceptions / third-party models): https://developers.cloudflare.com/workers-ai/platform/data-usage/
- OpenRouter GLM: https://openrouter.ai/z-ai/glm-5.3-flash · BYOK: https://openrouter.ai/docs/guides/overview/auth/byok · ZDR: https://openrouter.ai/docs/guides/features/zdr · limits: https://openrouter.ai/docs/api-reference/limits
- Clef announcement (ZDR): https://blog.cloudflare.com/clef-decision-models/ · changelog: https://developers.cloudflare.com/changelog/post/2026-10-01-clef-workers-ai/ · Clef-flash weights: https://huggingface.co/Cloudflare/clef-flash
- Clef model pages / schemas: https://developers.cloudflare.com/workers-ai/models/clef/ , .../clef-flash/ , .../clef-omni/ , .../schema-input.json , .../schema-output.json
- grok-tts: https://developers.cloudflare.com/ai/models/xai/grok-tts/ (schemas: .../schema-input.json , .../schema-output.json) · xAI TTS languages: https://docs.x.ai/developers/model-capabilities/audio/text-to-speech
- AI Gateway Unified Billing (ZDR scope): https://developers.cloudflare.com/ai-gateway/features/unified-billing/ · binding methods: https://developers.cloudflare.com/ai-gateway/usage/worker-binding-methods/
- Workers AI 2026-11-05 deprecations (melotts): https://developers.cloudflare.com/changelog/post/2026-11-05-planned-model-deprecations/
- TypeSafe: https://typesafe.ai/ · Jev models/prices: https://docs.typesafe.ai/models.md · legal/ZDR-enterprise-only: https://docs.typesafe.ai/legal.md · privacy: https://typesafe.ai/legal/privacy · DPA: https://typesafe.ai/legal/data-processing · trust center: https://trust.typesafe.ai/subprocessors
- OpenCode Zen (Jev): https://opencode.ai/docs/zen/
- pi-ai builtin classifier models (#55 comment, 2026-11-07): https://github.com/ntnu-swe-2026-team4/socrates-classroom/issues/55#issuecomment-6709993905
- Voice upgrade path CF pages (#752): flux https://developers.cloudflare.com/workers-ai/models/flux/ · smart-turn-v2 https://developers.cloudflare.com/workers-ai/models/smart-turn-v2/ · grok-voice https://developers.cloudflare.com/ai/models/xai/grok-voice/ · nova-3 https://developers.cloudflare.com/workers-ai/models/nova-3/
- Voice upgrade path keyed-leg STT (#752): Groq speech to text https://console.groq.com/docs/speech-to-text · OpenAI gpt-realtime-whisper https://developers.openai.com/api/docs/models/gpt-realtime-whisper · gpt-realtime-2.1 https://developers.openai.com/api/docs/models/gpt-realtime-2.1
- Voice upgrade path TTS vendors (#752): Azure language support https://learn.microsoft.com/azure/ai-services/speech-service/language-support · Azure Speech pricing https://azure.microsoft.com/en-us/pricing/details/speech/ · Google Cloud TTS voices https://cloud.google.com/text-to-speech/docs/voices · Gemini speech generation https://ai.google.dev/gemini-api/docs/speech-generation · MiniMax T2A https://platform.minimax.io/docs/api-reference/speech-t2a-http · ElevenLabs https://elevenlabs.io/docs
