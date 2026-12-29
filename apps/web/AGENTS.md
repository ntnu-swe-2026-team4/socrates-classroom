# AGENTS.md — apps/web (React SPA & Deployable Full-Stack Project)

React 19 + TanStack Router / Query + Tailwind CSS v4 SPA, **plus** the Cloudflare Workers deployment root: `cloudflare.config.ts` (Worker name, bindings, DO exports, and `assets.notFoundHandling: "single-page-application"`) and `vite.config.ts` (`@cloudflare/vite-plugin`) live here. Worker source stays in `apps/server` and is bundled via `entrypoint: ../server/src/index.ts`.

## Commands

```bash
pnpm dev                         # single full-stack dev server (SPA HMR + workerd + local D1/R2/DO) -> :5173
pnpm build                       # tsc + vite build (emits .cloudflare/output with client assets + worker bundle)
pnpm exec cf deploy --prebuilt   # deploy the recorded build (or root `pnpm deploy`)
pnpm typecheck
pnpm test                        # vitest (jsdom + ratchet tests)
pnpm test:e2e                    # Playwright e2e across chromium/firefox/webkit: builds and serves vite preview with zero Cloudflare credentials (reuses a running pnpm dev locally), guards every feature & past bug fix (see e2e/)
pnpm test:e2e -- --project=chromium   # fastest local loop: Chromium-only e2e (other engines run in the CI matrix)
pnpm test:e2e:strict             # strict CSP shell policy build served by vite preview (chromium; CI runs it on the chromium e2e shard 1)
```

- Run all `cf` commands (`cf dev`, `cf build`, `cf deploy`, `cf d1 ...`) from `apps/web` so Vite resolves `cloudflare.config.ts` and `.cloudflare/` output from this root.
- Local dev bindings/secrets live in `apps/web/.env.local` (gitignored; template in `.env.example`). If `apps/web/.dev.vars` exists, it takes full precedence over `.env.local` (`dev-deploy` skill). `CF_REMOTE_AI` is read from the shell environment. `aiBindingFor` in `cloudflare.config.ts` omits the unsimulatable `AI` binding in offline local dev, so `pnpm dev` and the CI e2e shard run with zero Cloudflare credentials (`src/test/cloudflare-config.test.ts` pins the truth table).

## Contract & architecture boundaries

- **Frontend contract channel (R6, Biome-enforced)**: `apps/web/src/**` may import ONLY `@socrates/contract` (shared Zod schemas, types, WS message types + `parseServerMessage`, and the oRPC contract at `@socrates/contract/orpc`). Direct imports of `@socrates/{server,lib,gateway,agent,auth,classroom,dialogue}` or relative paths into `apps/server/src` / `packages/*` are lint-banned (`biome.jsonc` `style/noRestrictedImports`).
- **No `useEffect`** anywhere in `src/` (Biome-enforced `style/noRestrictedImports` + ratchet test `use-effect.test.ts`). Use effect-free helpers in `src/hooks/useSubscription.ts`; share animation rAF loops via `src/lib/frameLoop.ts` (`createFrameLoop`), except `useVoiceInput`'s meter which owns a per-recording rAF.
- **Query key factories**: always reference `queryOptions` factories in `src/api/queries.ts` or `src/api/me.ts` and their `.queryKey` (enforced by `biome-plugin-tanstack-query` + ratchet test `query-keys.test.ts`).
- **API layer**: all HTTP calls go through `src/api/` — `client.ts` builds the typed oRPC client (`OpenAPILink` + `createORPCClient` over `@socrates/contract/orpc`; its `customErrorResponseBodyDecoder` throws `ApiError` natively), `session.ts` owns the login/signup/logout side effects, `voice.ts` owns STT/TTS; components call `client.<domain>.<procedure>` directly with no facade or `unwrap`. Offline dev uses server-side `LLM_PROVIDER=mock`; there is no client-side mock mode.
- **E2E harness (`e2e/`)**: one shared policy per concern — `utils/axe.ts` (serious/critical gate shared with the jsdom `jest-axe` tests, `axe-core` pinned by the workspace override), `utils/api.ts` (typed REST facade, every response parsed with `@socrates/contract` schemas), `utils/fixtures.ts` (logged-in `teacherApi`/`adminApi` request fixtures), `utils/server.ts` (seed, fixture accounts, sessions with normalized account language + tour opt-out), `utils/navigate.ts` (`goto()` helper — raw `page.goto(` is banned by `e2e-hygiene.test.ts` so superseded navigations retry identically on every engine). Specs wait on behavior only — `src/test/review/e2e-hygiene.test.ts` bans `waitForTimeout`, raw `setTimeout`, `networkidle`, `page.pause`, and CSS class/id selectors; each spec owns its resources via `utils/isolation.ts` so `fullyParallel` stays on. Coverage need follows the test-coverage SSOT in the root `AGENTS.md`.
- **WebSocket dialogue transport**: `/agents/chat/:name` and `/agents/solo-chat/:name`; message types and `parseServerMessage` live in `packages/contract/src/ws.ts`, server protocol in `packages/dialogue/src/ws/protocol.ts`, mechanics in the `pi-durable` skill (`.agents/skills/pi-durable/`). Always apply chord ops with `applyImmutable` — never hand-roll a delta applier.
- **Styling**: Tailwind v4 utilities with CSS variables (`@theme` in `src/index.css`) — never hardcode color values, and spacing (padding/margin/gap) always steps on the token scale (the `--spacing` grid or semantic `@theme` tokens; bare px/pt spacing is ratchet-banned by `src/test/review/spacing.test.ts`).
- **Secrets**: NEVER put any key in `VITE_*` variables.
- **Sync skills on structural changes**: when adding an asset pipeline or a non-obvious voice/font/3D decision, extend the `web-assets` skill (`.agents/skills/web-assets/`); deploy bindings are covered by the `dev-deploy` skill. Frontend craft references: new screens or redesigns start from the `frontend-design` skill (`.agents/skills/frontend-design/`), component/API architecture from `vercel-composition-patterns` (`.agents/skills/vercel-composition-patterns/`), React performance from `vercel-react-best-practices` (`.agents/skills/vercel-react-best-practices/`), and route/list animations from `vercel-react-view-transitions` (`.agents/skills/vercel-react-view-transitions/`).

## Quality gates (verify before merging)

1. **Critical user paths**: student `/ -> /join/:code (name + ToS) -> /dialogue?activityId=...`; teacher `/login -> /classrooms (New class dialog) -> /classrooms/:id -> /t/live/:id -> /report/:id`; guards redirect on direct URL hits.
2. **RWD**: 2560 / 1280 / 768 / 390 across every route, zero horizontal overflow; inspect 2560 and 390 visually.
3. **i18n**: message keys and parameters are fully typed via the compiled Paraglide catalog (`src/paraglide/`, gitignored build output regenerated from `messages/{locale}.json` on install/dev/build); route every visible string and `aria-label` through `t()`; keep `<html lang>` synced; every locale's key set must match (adding a language: the `i18n` skill).
4. **A11y & dark mode**: keyboard navigation, focus management, `aria-busy` / `aria-live`, `prefers-reduced-motion`, dark contrast (audit with the `a11y` skill).
5. **Interaction edges**: abort -> resend, double-submit, interrupt, join `draft` race, long content and CJK wrapping.
6. **Load perf**: route payloads, lazy loading, heavy asset weight (`public/story/`, `src/lib/socrates/socrates.glb`) — audit with the `web-perf` skill.
7. **Cross-browser**: Firefox is the dev default; re-verify voice paths and three.js on Chrome and Safari.
8. **Console**: zero console calls/errors/warnings in production code (Biome-enforced `suspicious/noConsole` on `apps/web/src`).
9. **Markdown safety**: `react-markdown` only — never add `rehype-raw` (Biome-enforced `noRestrictedImports`).
