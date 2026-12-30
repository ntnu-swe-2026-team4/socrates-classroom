---
name: providers
description: >-
  LLM provider policy for Socrates Classroom: ZDR admission rules, the 3-layer
  chain (teacher BYOK -> admin BYOK -> platform), provider pricing/ZDR
  verification tables, the voice pipeline upgrade path, Clef judgment
  constraints, tool-support list, and the add-a-provider / rotate-a-key
  runbooks. Use when touching
  `apps/server/providers.config.yaml`, `packages/gateway`, teacher/admin BYOK,
  judgment models, voice input/output models, or anything provider- or
  ZDR-related.
---

# Providers & ZDR policy

Single config point: `apps/server/providers.config.yaml` → build-time compiled to `packages/gateway/src/gateway/config.gen.ts` (`pnpm --filter @socrates/server run gen-config`; CI fails on drift; never edit `config.gen.ts` by hand). Code contains zero model ids. Mechanism SSOT is the code: `packages/gateway/src/endpoint/` (`createEndpoint` single exit), `gateway/ledger.ts`, `gateway/failure-class.ts`, `gateway/tool-support.ts`.

Detailed external-world tables (pricing, ZDR evidence, verification dates, the voice pipeline upgrade path, Clef constraints, cooldown classification, upstream failure codes, sources): [`./references/provider-specs.md`](./references/provider-specs.md).

## ZDR admission rules (hard)

- **Platform chain is all-ZDR**: only 0-day-retention models (e.g. GLM-5.3 / GLM-5.2 / Kimi / Qwen / MiniMax / MiMo). Models that train or retain are banned.
- **Judge/classifier calls (Clef) MUST NOT go through AI Gateway** (logging/caching exemption) and report batch scoring MUST NOT use Workers AI async/batch features.
- **`providers.config.yaml` MUST NOT add Jev** (no ZDR for normal accounts; terms don't cover minors).
- **Guest traffic consumes zero BYOK** (#743): every guest flow — solo trial and `kind='guest'` activity participants — must route via the `platform:<trafficClass>` scope only, never `teacher_keys`/`admin_keys`.
- **Admin BYOK keys serve students only after ZDR attestation** (#357/#389): `adminMembersOf` admits only `zdr_status='approved'` AND `zdr_verified_at ≥ cutoff` (`adminChain.attestationFreshnessWeeks`, currently 4; NULL fails closed). Attestation is key-level: record `retentionSource` (official URL) + `verifiedAt` (YYYY-MM-DD).
- **Teacher BYOK** carries no ZDR promise — data responsibility shifts to the teacher per terms (decided 2026-11-09); the platform only guarantees the platform-chain fallback is ZDR.
- Coding-plan keys are dev/personal only — never a product backend.

## Chain shape (3 layers, fixed order)

1. **Teacher keys** (per provider, AES-GCM in D1, `sort_order` = chain order) — teacher's own money and quota alerts; monthly quota is advisory-only (does not gate).
2. **Admin BYOK** (platform pool keyed members, #354–#360) — monthly quota is a hard stop (skip until the UTC month window resets); cooldowns are per-credential, so teacher and admin keys on the same provider never interfere.
3. **Platform binding members** from YAML availability — disaster fallback, immutable at build time, not editable in any UI.

**Failure to load the keyed candidate list**: group streams and capacity checks keep available platform bindings. Each request reads candidates again. The endpoint warns once per traffic class and error category, without including the teacher ID or error message. A failed key read after selecting a keyed member still fails that call to preserve attribution.

Gateway decides *which members / whose credential / whose ledger*; pi natively owns member trial-and-error (`streamWithFallback`) and retry backoff — never re-implement either side.

The platform layer resolves availability per traffic class: each `trafficClasses.<class>.availability` names either `defaults` or a chain declared under top-level `chains:` in `providers.config.yaml`. `trafficClasses.batch` uses its own lower-concurrency `batch` chain (2/2/2, total 6, plus a per-report batch cap of 4) so report batches cannot exhaust the `interactive` chain's slots (#983, #1074).

## Platform accounting (#211)

Only live platform calls with positive, reported usage contribute to `platform_usage`. Group streams record `done` and `error` usage. Sum `total_tokens` once. Cache reads, cache writes and reasoning fields describe parts of that total. For Clef, record input and output separately when the [binding result](https://developers.cloudflare.com/workers-ai/models/clef-flash/schema-output.json) supplies them. The usage count does not determine the invoice.

This ledger excludes BYOK, mock and unreported usage. Write failures and calls without provider usage make the aggregate a lower bound. Use real classroom samples to calibrate limits before setting a budget.

For a platform stream, the gateway settles the lease and writes usage concurrently. It waits for both bounded operations before delivering the terminal event. Classifiers also wait for bounded accounting. Keyed streams record usage before settlement so their cost reserve covers the write.

The `(teacher_id, created_at)` index supports per-teacher time ranges. Before adding scheduled reports for #211, check `EXPLAIN QUERY PLAN` on the actual time window and grouping. Compare [D1 read and write costs](https://developers.cloudflare.com/d1/best-practices/use-indexes/) before adding a cross-teacher index.

## Runbooks

- **Add a platform provider member**: edit YAML (provider + credential env name + availability/traffic class, in `defaults` and/or a named `chains:` entry) → `gen-config` → commit YAML + `config.gen.ts` together. If it needs a secret: declare `bindings.secret()` in `apps/web/cloudflare.config.ts`, feed via `--secrets-file`, and add a dummy value to the dry-run step in `.github/workflows/ci.yml` (missing dummies cause perpetual CI `::warning`).
- **Verify a new provider/retention claim**: record provider, ZDR/retention evidence (official URL), pricing, channel binding, and the verification date (YYYY-MM-DD) in [`./references/provider-specs.md`](./references/provider-specs.md). A month-only stamp or "recently" is not a date.
- **Rotate Google/Facebook OAuth secrets**: see the `accounts` skill ([`../accounts/references/sso.md`](../accounts/references/sso.md)).
- **New model that might not support tools**: check/extend `packages/gateway/src/tool-support.ts` — tool-less models fail *silently* (no conclusion, no violation reports, no report submission). The list is empirical (tested against real endpoints, 2026-12-04); a model page's schema is not evidence. BYOK model entries pointing at listed models get `422 byok_model_no_tools`; YAML platform members fail the config schema at gen time.
- **Upstream failures are never new API error codes** (#221): everything reaching the API layer is `llm_unavailable` (REST 502 / WS error frame). Cooldown failure classification (credit/quota/rate_limit/general with magpie-style rest ladders) lives in `packages/gateway/src/gateway/failure-class.ts`.

- **Violation classifier**: decode choices with `ViolationChoiceSchema` from `@socrates/contract`. Only the seven canonical `VIOLATION_TYPES` (`on_topic`, `off_topic`, `injection`, `profanity`, `harassment_hate`, `unsafe_content`, `self_harm`) produce a flag; legacy stored labels (`math`, `coding`, `other`) upcast to `off_topic` through `normalizeViolationType`. The fallback for a missing or invalid model score is zero.
