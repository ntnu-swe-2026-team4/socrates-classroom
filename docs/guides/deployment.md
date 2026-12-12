# Cloudflare CLI（cf）參考

> cf 是 Cloudflare 的新一代 CLI（beta），取代 wrangler：設定檔為 `cloudflare.config.ts`（TypeScript），指令輸出以 JSON 為主。
> 全端專案（vite root + `cloudflare.config.ts`）在 `apps/web/`——所有 cf 專案指令都在該目錄執行；Worker 原始碼在 `apps/server/`（由 entrypoint 指回）。

## 目錄

- [安裝與登入](#安裝與登入)
- [常用指令](#常用指令)
- [cloudflare.config.ts（本專案實際使用的鍵）](#cloudflareconfigts)
- [開發（cf dev）](#開發cf-dev)
- [建置與部署](#建置與部署)
- [D1 migrations](#d1-migrations)
- [Secrets](#secrets)
- [workspaces 限制（重要）](#workspaces-限制重要)
- [與 wrangler 的關係](#與-wrangler-的關係)
- [CI/CD](#cicd)
- [遠端 dev server 與 Cloudflare Access](#遠端-dev-server-與-cloudflare-access)
- [網域與第三方子網域（Cloudflare for SaaS）](#網域與第三方子網域cloudflare-for-saas)
- [疑難排解](#疑難排解)

## 安裝與登入

```bash
npm install -g cf      # 需要 Node ≥ 26.12（devEngines 使 pnpm 指令自動用 Node 26；cf 本身不吃 Bun）
cf auth login          # 瀏覽器授權；與 wrangler login 的憑證互相獨立
cf --version
```

- **Bun 不能載入 `cloudflare.config.ts`**——cf 指令 MUST 以 Node 執行
- CI／無人環境用 `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`（不吃 `cf auth login` 的憑證）

## 常用指令

| 指令                                      | 作用                                                        |
| ----------------------------------------- | ----------------------------------------------------------- |
| `cf dev` ＝ `pnpm dev`                    | 單一全端 dev server：SPA HMR + Worker + 本地 D1/R2（:5173） |
| `cf build`                                | 建置一次，產出標準 Build Output（`.cloudflare/output/v0/`） |
| `cf deploy --prebuilt`                    | 部署先前建置的產物（配合 build-once 流程）                  |
| `cf deploy --dry-run`                     | 驗證建置，不上傳、不需要金鑰（fork PR 安全）                |
| `cf previews deploy`                      | 以分支名部署 Worker Preview（PR 預覽）                      |
| `cf d1 migrations apply <DB> --dir <DIR>` | 套用 D1 migrations（預設遠端；`--local` 本機）              |
| `cf d1 execute <DB> --local --file <SQL>` | 本機執行 SQL                                                |
| `cf cli search "<描述>"`                  | 用自然語言找指令                                            |

指令太多記不住時：`cf cli search "create a D1 database"`。

## cloudflare.config.ts

`apps/web/cloudflare.config.ts`——TypeScript 設定，取代 `wrangler.jsonc`。本專案使用的鍵：

| 鍵                                                                           | 本專案值                                                                                                                                                                             |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `worker.entrypoint`                                                          | `../server/src/index.ts`（Worker 原始碼在 apps/server）                                                                                                                              |
| `worker.compatibilityDate / Flags`                                           | `2026-11-01` / `nodejs_compat`                                                                                                                                                       |
| `worker.env.DB`                                                              | `bindings.d1({ name: "socrates", id: <固定 UUID> })`                                                                                                                                 |
| `worker.env.AI`                                                              | `bindings.ai({})`（dev 設 `CF_REMOTE_AI=true` 時 `dev.remote: true`）                                                                                                                |
| `worker.env.Chat / SoloChat / ClassroomEvents / RateLimiter / RoutingLedger` | `bindings.durableObject({ worker, exportName })`                                                                                                                                     |
| `worker.env.REPORT_WORKFLOW`                                                 | `bindings.workflow({ name, worker, exportName: "ReportWorkflow" })`                                                                                                                  |
| `worker.exports`                                                             | `exports.durableObject({ storage: "sqlite" })`＋`exports.workflow({ name })`——**取代 wrangler 的 migrations**                                                                        |
| `worker.exports.ReportRunner`                                                | `exports.durableObject({ state: "deleted" })`——退役 tombstone（#531），刪除舊 DO namespace 與其 storage；namespace 清空後 cf 會在 reconciliation 輸出標註 stale、可從 `exports` 移除 |
| `worker.env.*`（text/secret）                                                | vars 與 secrets 宣告（dev：`.dev.vars` 存在時整檔優先，否則 `loadEnv` 讀 `.env.local` override——見下方 §Secrets）                                                                    |

注意：

- `cf` 搜尋「目前目錄往根目錄」**最近的** `cloudflare.config.ts`——在 `apps/web/` 下執行就會找到它
- 檔案內容透過 `mode` 區分三種執行環境：

### 多環境資源對照（`--mode`）

| 項目                              | `development`（本機 `pnpm dev`）             | `dev`（遠端 dev server）                                 | `production`（正式站，預設）                         |
| --------------------------------- | -------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------- |
| Worker name                       | `socrates-classroom`（本地模擬）             | `socrates-classroom-dev`                                 | `socrates-classroom`                                 |
| D1 (`DB`)                         | `socrates`（本地 `.cloudflare/state`）       | `socrates-dev`（`e4fed291-86f6-4d49-a505-ee0b736fac0c`） | `socrates`（`722c35f0-eceb-4ce4-9fea-a265852d71ac`） |
| R2 (`AVATARS`)                    | `socrates-avatars`（本地模擬）               | `socrates-avatars-dev`                                   | `socrates-avatars`                                   |
| Durable Objects（6 個）           | 本地模擬                                     | `socrates-classroom-dev`（自動隔離 namespace）           | `socrates-classroom`                                 |
| Custom Domain / `PUBLIC_BASE_URL` | `http://localhost:5173`（`.env.local` 覆寫） | `https://dev.socrates.g36maid.dev`                       | `https://socrates.g36maid.dev`                       |
| `ENVIRONMENT` / `LLM_PROVIDER`    | `dev` / `mock`（可由 `.env.local` 覆寫）     | `dev` / `""`（走真 LLM 鏈）                              | `production` / `""`                                  |
| OAuth secrets                     | optional `text`（`.env.local`）              | `bindings.secret()`（`CLIENT_ID` 非空時）                | `bindings.secret()`（`CLIENT_ID` 非空時）            |
| `X-Robots-Tag`                    | `noindex, nofollow`（Worker）                | `noindex, nofollow`（Worker ＋ 靜態資產 `_headers`）     | 無                                                   |

## 開發（cf dev）

`cf dev` = Vite（`@cloudflare/vite-plugin`）+ 本地 workerd：D1/R2 是本地模擬、`AI` binding 以 `dev.remote` 打真實 Workers AI。

- 單一 server：`http://localhost:5173`（SPA 與 `/api` 同源，workerd 跑在 vite 內）
- 需要示範帳號與教室時，依[開發指南](development.md#fixture-與-dev-操作台130)執行 `pnpm seed`
- `cf dev` 會偵測 `cloudflare.config.ts` 的變更

## 建置與部署

官方「建置一次、部署同一產物」流程（也是本專案 CI 的做法）。指令一律在 `apps/web/` 下執行（`pnpm deploy` ＝ `pnpm --filter @socrates/web deploy` 等價）：

```bash
cf auth login                                  # 一次性（CI 用 API token，見下）
cf build                                       # 產出 .cloudflare/output（client assets + worker bundle）
cf d1 migrations apply $D1_DATABASE_ID --dir ../server/migrations   # 遠端 D1（未套過才需要）
cf deploy --prebuilt --mode production --secrets-file .env.production.local
```

- `--mode` 配 `cloudflare.config.ts` 的 `switch (ctx.mode)`：staging／production 各自的資源
- `--secrets-file`（dotenv 格式）是 secrets 的唯一通道——首次部署 MUST 先備妥（見下方 Secrets），否則 `AUTH_SECRET` 未設，登入/對話全部 500；cf 會對值做 `$VAR`/`${VAR}` 環境變數展開，secret 值請避免含 `$`
- dry-run 驗證（免憑證，fork PR 安全）：`cf deploy --prebuilt --mode production --dry-run`
- 前端是同一 Worker 的 Static Assets——不需要另外的靜態部署
- 團隊日常部署走 CI（push main）；手動 deploy 僅用於緊急修補——先確認本地 HEAD 與 main 一致
- **退役 Durable Object class（#531）**：`exports` 是宣告式對帳——namespace 已 provision 但 `exports` 無對應 entry 時，deploy 會以 `orphaned_provisioned_namespace` 拒絕；`deleted` tombstone 才會刪除 namespace（**永久銷毀其 storage，不可回滾**，rollback 不能跨 lifecycle change）。#531 的 `ReportRunner` tombstone 首次 deploy 即套用：其 DO storage 只持有 run 機器（episode／attempts／axes 快取），報告本體一直在 D1 `reports`，刪除不失資料；tombstone 變 stale 後依 reconciliation 輸出移除 entry

## D1 migrations

```bash
# 本機（dev server 的本地 D1；pnpm dev 已自動套）
pnpm migrate     # = cf d1 migrations apply <固定 DB_ID> --local --persist-to .cloudflare/state
# 遠端（production；CI 的 deploy.yml 會做）
cf d1 migrations apply $D1_DATABASE_ID --dir ../server/migrations   # 在 apps/web/ 下執行
```

Schema 的 SSOT 是 `apps/server/migrations/*.sql`（`001_init.sql` 起依序前向套用）；本地與遠端由同一批檔案驅動。production 已部署（2026-11-10 起），schema 變更一律新增前向 migration，不得改寫已套用的檔案。D1 不允許關閉 foreign keys，`DROP TABLE` 父表會觸發 `ON DELETE CASCADE`——重建被參照的表須先備份、由葉節點往上 drop、重建後依序回填（`tests/migrations.test.ts` 驗證資料不流失）。

## Secrets

本專案 secrets（`cloudflare.config.ts` 宣告為 `bindings.secret()`）：

| Secret                 | 用途                                                                                                              | 產生方式                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `AUTH_SECRET`          | HMAC session cookie 簽章（必填，缺了 fail-fast）                                                                  | `openssl rand -base64 32`           |
| `BYOK_ENC_KEY`         | teacher keys 的 AES-GCM 金鑰（必填，缺了 fail-fast）                                                              | `openssl rand -base64 32`           |
| `SEED_TOKEN`           | `POST /api/dev/seed` 閘門（production 留空即可禁用）                                                              | 任意亂數                            |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret（只在 `GOOGLE_CLIENT_ID` 非空時宣告；未宣告＝Google 登入停用，回 `oauth_unavailable`） | Google Cloud Console → OAuth 用戶端 |

新增無條件 `bindings.secret()` 時，須同步核對 `deploy.yml`「cf deploy」step 的組裝清單並在 GitHub 設定對應 repo secret（見下方 Secrets 注入），且在 [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) 的 dry-run step 為該 binding 加入 dummy 值；若漏加 dummy，後續 PR CI 會持續發 `::warning`。dummy 值不可用於 production。

### dev 通道與優先序（`.dev.vars` vs `.env.local`）

dev 的 vars／secrets 取值只有一條規則：`apps/web/.dev.vars` 存在時，本地 bindings **整檔以它為準**（`@cloudflare/vite-plugin` 的 `loadDevVars`）——`.env`／`.env.local` 與 process env 一律不讀，且沒有任何遮蔽警告；沒有 `.dev.vars` 的機器（fresh clone 的預設）才由 `loadEnv` 讀 `.env.local`。兩條通道 MUST 二擇一：本地若留有早期 setup 產生的 `.dev.vars`，刪除它、或把它當唯一通道維護——`pnpm seed`（`apps/server/scripts/seed.mjs`）與 dev 啟動的 missing-secrets 警告（`apps/web/vite.config.ts`）都照同一條優先序取值。`--mode` 變體 `.dev.vars.<mode>` 存在時會取代 `.dev.vars`（官方行為，本專案未使用）。

Google／Facebook 登入另需 text binding `GOOGLE_CLIENT_ID`／`FACEBOOK_APP_ID`（`cloudflare.config.ts`：dev 由 `.env.local`，production 由 repo variable 於 build 時帶入），並在 Google Cloud Console／Meta App Dashboard 登錄 redirect URI `<PUBLIC_BASE_URL>/api/auth/oauth/<provider>/callback`；本地開發需在 `.env.local` 設 `PUBLIC_BASE_URL=http://localhost:5173`。建立用戶端、正式環境設定與 secret 輪替步驟見 [`sso.md`](./sso.md)。

```bash
# 一次上傳（dotenv 格式；.env.production.local 不會進 dev/git）
cf deploy --prebuilt --mode production --secrets-file .env.production.local
```

平台 LLM 憑證不在 secrets——provider 憑證走 `providers.config.yaml` 宣告的 env 名（`packages/gateway/src/endpoint.ts` 的 `envSecretOf` 只解析 YAML 裡宣告的名字）；teacher keys 是老師自填、加密落 D1。**注意**：`--secrets-file` 只上傳 secrets，不設 text bindings——text bindings 的 production 值來自 config 本身（預設空＝該成員跳過）。完整規則與新增 provider 成員的步驟見 [`reference/providers.md`](../reference/providers.md#10-設定與運維)。

## workspaces 限制（重要）

cf（beta）在 **npm/pnpm workspace 子目錄**的依賴解析有限：「Worker package 自己的 `node_modules`」才算數，**hoisted 到 workspace root 不算**。

- 本專案的解法：**pnpm workspaces**——pnpm 的 per-package node_modules（symlink 隔離）讓各 package 自然擁有自己的依賴；worker 打包時 vite 沿著原始碼位置（`apps/server`）解析模組
- 這也是 Cloudflare 官方 monorepo 文件以 pnpm workspaces 為首的原因
- 附帶症狀：cf 會警告「No lock file has been detected in the current working directory」——可忽略（lockfile 在 repo 根）

## 與 wrangler 的關係

- `wrangler.jsonc` / `wrangler.toml` **不再使用**；設定一律寫在 `cloudflare.config.ts`
- wrangler 仍是 devDependency，角色有二：
  1. cf 在「非 Vite 專案」的內建打包後端（本專案已改走 Vite，不經此路）
  2. `npx wrangler tail socrates-classroom`（cf 尚無法看即時 log）

secrets 管理一律走 `cf deploy --secrets-file`（見上方 Secrets）——wrangler 的 `secret put` 是備用通道。

## CI/CD

見 [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)、[`deploy.yml`](../../.github/workflows/deploy.yml) 與 [`release.yml`](../../.github/workflows/release.yml)：

- **PR CI（`ci.yml`）**：並行閘門（`static`：lint / yamllint / config-drift / changelog / docs / turbo typecheck；`packages-unit`：7 包純 Node 單測；`web`：apps/web vitest → production secret-drift 與 `--dry-run`，再建置 `--mode dev` 驗證 dev secret-drift 與 `--dry-run`，全程免憑證，fork PR 安全；`server-integration`：workerd sharding，僅 PR 且全數變更為 apps/web/docs 時跳過）。
- **遠端 dev 自動部署（`deploy.yml` on `workflow_run`）**：push main 觸發 `ci.yml`（push 到 main 時 `TURBO_FORCE=true` 全量重跑不吃快取）完成全套驗證；`deploy.yml` 以 `workflow_run`（`CI` completed、`branches: [main]`、conclusion 必須 `success`，否則不部署）接手，`verify` job 在此路徑跳過——驗證才剛由觸發的 CI run 完成，不重複執行 → 進入 GitHub Environment `dev`，checkout 觸發 run 的 `head_sha` → `cf build --mode dev` → 由建置產物 `worker.config.json` 讀出對應的 D1 UUID 套用 migrations（杜絕跨環境誤刷正式庫）→ `cf deploy --prebuilt --mode dev --tag dev-<shortsha>` 部署至 `dev.socrates.g36maid.dev`。
- **正式站發佈（`release.yml` → `deploy.yml` via `workflow_call`）**：合併標題以 `chore(release): vX.Y.Z` 開頭的 Release PR 進 `main`（使 `release.yml` 在 `push` 到 `main`、即 `refs/heads/main` 上觸發，以滿足 `production` environment 只允許 `main`／`v*` 部署的保護規則）或手動 `workflow_dispatch` 後，於同一 workflow 對該 commit 建立 annotated SemVer tag `vX.Y.Z` 與 GitHub Release，再透過 reusable `workflow_call`（避開 `GITHUB_TOKEN` 推 tag 不觸發下游 `push` workflow 的限制）進入 GitHub Environment `production`（經 Required Reviewers 核准）執行正式站 D1 migrations 與 `cf deploy --prebuilt --mode production --tag vX.Y.Z`。既有 SemVer tag 亦可直接透過 `deploy.yml` 的 `workflow_dispatch`（指定 `target: production` 與 `ref: vX.Y.Z`）重新驗證並部署。
- **緊急 hotfix**：手動推送 `vX.Y.Z` tag 亦可直接觸發 `deploy.yml` 的 `production` 部署。
- **GitHub Environments 與 Secrets 隔離**：Secrets 分別設定於 `dev` 與 `production` Environments（`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、`AUTH_SECRET`、`BYOK_ENC_KEY`、`SEED_TOKEN`、`GOOGLE_CLIENT_SECRET`、`FACEBOOK_APP_SECRET`；`dev` 應使用獨立於正式站的 `AUTH_SECRET`／`BYOK_ENC_KEY`／`SEED_TOKEN`），`GOOGLE_CLIENT_ID`／`FACEBOOK_APP_ID` 設於各 Environment variable 於 build 時帶入。`deploy.yml` 以 `--secrets-file` 注入並將每個版本標記 `--tag`，可於 Cloudflare Dashboard 即時回滾至任意舊版。

PR CI 只檢查當次 build output 實際宣告的 binding。若 conditional secret 在 PR CI 未啟用、遠端環境才啟用，PR CI 不會警告；仍須由 Deploy preflight 確認對應 Environment secret 已設定（fail-fast binding 缺值會 `::error` 中止部署）。

## 遠端 dev server 與 Cloudflare Access

遠端 dev server 掛在 Custom Domain `dev.socrates.g36maid.dev`（Worker `socrates-classroom-dev`），與正式站完全隔離 D1／R2／DO（見上方[多環境資源對照](#多環境資源對照--mode)）。Cloudflare Workers Custom Domain 會自動為多層子網域簽發專屬 Edge Certificate（無需付費 Advanced Certificate Manager），且不與本 zone 的 `*.g36maid.dev` tunnel wildcard 衝突；MUST NOT 另外加 `*/*` Worker route。

dev server 保留 `ENVIRONMENT="dev"`（供團隊使用 `/dev` 操作台與 `SEED_TOKEN` 閘控的 `/api/dev/seed` 重置測試資料），因此對外存取 MUST 由 **Cloudflare Zero Trust Access** 保護，同時於建置期靜態 `_headers` 與 Worker 回應加上 `X-Robots-Tag: noindex, nofollow` 防搜尋引擎收錄：

1. **建立 GitHub OAuth App（供 Zero Trust Access IdP）**：
   - 於 GitHub（建議建於 `ntnu-swe-2026-team4` org Settings → Developer settings → OAuth Apps）建立 OAuth App：
     - Homepage URL：`https://g36maid.cloudflareaccess.com`
     - Authorization callback URL：`https://g36maid.cloudflareaccess.com/cdn-cgi/access/callback`
2. **將 GitHub 登錄為 Cloudflare Zero Trust IdP**（Zero Trust Free plan 免費含 50 seats，2026-12-01 查證）：
   - 於 Cloudflare Dashboard（Zero Trust → Integrations → Identity providers → GitHub）或執行 `cf zero-trust identity-providers create --body '<json>'`（結構見 `cf schema zero-trust identity-providers create`），填入 OAuth App 的 Client ID／Secret。
3. **為 `dev.socrates.g36maid.dev` 建立 Self-hosted Access Application**：
   - 使用 Dashboard 或 `cf zero-trust access applications create --body '<json>'` 建立對應 `dev.socrates.g36maid.dev` 的應用程式。
   - **Policy 1（團隊成員，Allow）**：`Include → GitHub Organization: ntnu-swe-2026-team4`。
   - **Policy 2（自動化腳本／CI，Service Auth）**：以 `cf zero-trust access service-tokens create` 產生 Service Token，於自動化請求（如遠端 `/health` 檢查或 `POST /api/dev/seed`）附帶 `CF-Access-Client-Id` 與 `CF-Access-Client-Secret` header。
4. **已知排解（加入 org 前誤登快取）**：若成員在加入 `ntnu-swe-2026-team4` org 之前就嘗試登入 Access，Cloudflare 會快取拒絕狀態；加入 org 後須至個人 GitHub Settings → Applications → Authorized OAuth Apps 撤銷該 Cloudflare OAuth App 授權再重新登入。

## 網域與第三方子網域（Cloudflare for SaaS）

對外入口由 `PUBLIC_BASE_URL`（`https://socrates.g36maid.dev`，Worker 的 Custom Domain）決定。要再加一個**他人 zone 底下**的網址（例：`socrates.ntnu.cc`，`ntnu.cc` 由第三方維運、只提供 DNS 面板）時，MUST 用 Cloudflare for SaaS 的 custom hostname 接入，MUST NOT 直接把 CNAME 指向 `socrates.g36maid.dev`：

| 做法                                           | 結果                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| CNAME 橘雲（Proxied）→ `socrates.g36maid.dev`  | Error 1014 CNAME Cross-User Banned（跨帳號指向 proxied hostname）        |
| CNAME 灰雲（DNS-only）→ `socrates.g36maid.dev` | 解析到 Cloudflare anycast，但 edge 沒有該 hostname 的憑證 → TLS 握手失敗 |
| custom hostname（Cloudflare for SaaS）         | edge 持有專屬憑證，流量進本 zone 後由 ruleset 決定行為                   |

### 現行設定（`socrates.ntnu.cc`，2026-11-24 驗證）

| 資源                  | 值                                                                                                                                                                                           |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DNS record（本 zone） | `saas.g36maid.dev` `AAAA 100::` Proxied——fallback origin 用的 originless 空殼，MUST NOT 刪除                                                                                                 |
| fallback origin       | `saas.g36maid.dev`                                                                                                                                                                           |
| custom hostname       | `socrates.ntnu.cc`（DV、`txt` DCV、Google Trust Services；`status` 與 `ssl.status` 皆 `active`）                                                                                             |
| redirect ruleset      | `Redirects`（phase `http_request_dynamic_redirect`）：`http.host eq "socrates.ntnu.cc"` → 301 `concat("https://socrates.g36maid.dev", http.request.uri.path)`，`preserve_query_string: true` |

第三方端（ntnu.cc 面板）需要三筆紀錄：`_cf-custom-hostname` TXT（hostname ownership）、`_acme-challenge` TXT（certificate DCV）、`CNAME @ → saas.g36maid.dev` **DNS-only（灰雲）**。TXT 的值 MUST NOT 寫進 repo——那是維運狀態、續簽時可能輪替；現值看 Custom Hostnames 頁的 `ownership_verification` 與 `ssl.validation_records`。

建立指令（在 `apps/web/` 執行）：

```bash
cf dns records create --zone g36maid.dev --body '{"type":"AAAA","name":"saas","content":"100::","proxied":true}'
cf custom-hostnames fallback-origin update --zone g36maid.dev --origin saas.g36maid.dev
cf custom-hostnames create --zone g36maid.dev --hostname socrates.ntnu.cc --ssl-method txt --ssl-type dv
cf rulesets create --zone g36maid.dev --body '{"name":"Redirects","kind":"zone","phase":"http_request_dynamic_redirect","rules":[…]}'
```

- `cf rulesets create`／`cf rulesets entrypoint update` 的個別 flag 會要求 `--id`（entrypoint ruleset 尚未存在時沒有值可給），MUST 改用 `--body` 傳 raw JSON
- 本 zone 有 `*.g36maid.dev → <tunnel-id>.cfargotunnel.com` 的萬用 proxied record，故 MUST NOT 為 custom hostname 加 `*/*` Worker route（會把 tunnel 的子網域流量全部搶進 Worker）；301 由 ruleset 回應，Worker 不需要 route
- zone 未啟用 Cloudflare for SaaS 時 API 回 `[1456] Access to configure this resource has not been granted for this zone. This feature is available with SSL for SaaS.`——Dashboard → SSL/TLS → Custom Hostnames → Enable（非 Enterprise zone 需帳務資料；前 100 個 hostname 免費）

### 為何是 301 而不是直接提供服務

`PUBLIC_BASE_URL`、Google／Facebook 的 redirect URI、session cookie（host-only）都綁在 `socrates.g36maid.dev`：在第三方 host 上直接跑 SPA 會讓登入導回 canonical 網域、`OAUTH_COOKIE` 對不上而失敗。因此第三方網址只當入口，301 保留 path 與 query string；要改成 canonical 需同步換 `PUBLIC_BASE_URL`、OAuth redirect URI 與部署設定（見 [`sso.md`](./sso.md) §3）。

### 憑證續簽

SaaS 自動續簽（目前 Google Trust Services，2027-02-22 到期）。`_acme-challenge` TXT 續簽前可能要求新 token：到 Custom Hostnames 頁取新的 `ssl.validation_records` 值更新面板即可，不需重建 hostname；要免手動可改用面板提供的 delegated DCV（`CNAME _acme-challenge → <hostname>.<hash>.dcv.cloudflare.com`）。

### 驗證

```bash
cf custom-hostnames get <custom-hostname-id> --zone g36maid.dev   # status 與 ssl.status 皆須 active
curl -sI "https://socrates.ntnu.cc/classrooms/abc?x=1"            # 301，location 保留 path 與 query
curl -sI https://socrates.g36maid.dev/                            # 200，canonical 站台不受影響
```

## 疑難排解

| 症狀                                                   | 原因／解法                                                                       |
| ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `cloudflare.config.ts loading is not supported on Bun` | 用 Node ≥ 26.12 執行 cf（`npx cf`、不要 `bun cf`）                               |
| `wrangler is declared … but is not installed`          | 專案依賴沒裝：`pnpm install`（在 repo 根）                                       |
| `No lock file has been detected …`                     | workspace 提醒，可忽略（lockfile 在 repo 根）                                    |
| `More than one account available …`                    | 設 `CLOUDFLARE_ACCOUNT_ID` 或 config 的 `accountId`                              |
| 部署後 AI 沒回應                                       | secrets 未上（`wrangler secret list` 檢查）或 pool 全段 429                      |
| `[1456] … This feature is available with SSL for SaaS` | zone 未啟用 Cloudflare for SaaS：Dashboard → SSL/TLS → Custom Hostnames → Enable |

## 來源

- cf CLI（beta 公告、指令總覽）：https://blog.cloudflare.com/cloudflare-cf-cli-launch/ 、https://developers.cloudflare.com/cf/
- cf 在 CI：https://developers.cloudflare.com/cf/ci/
- `cloudflare.config.ts` 參考：https://developers.cloudflare.com/cf/projects/cloudflare-config/
- cf for Wrangler users（遷移對照）：https://developers.cloudflare.com/cf/wrangler/
- Workers Custom Domains（多層子網域自動憑證，2026-12-01 查證）：https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
- Cloudflare Zero Trust Access GitHub IdP（2026-12-01 查證）：https://developers.cloudflare.com/cloudflare-one/identity/idp-integration/github/
