# 本地開發（Local Development）

> 本地開發流程、指令、前置需求與 dev 環境模擬行為的 SSOT。架構見 [`architecture/overview.md`](../architecture/overview.md)；cf CLI 與完整 secrets 規範見 [`deployment.md`](./deployment.md)。

## 前置需求與啟動

最小啟動指令見 [README](../../README.md#quickstart)（`pnpm install` → `pnpm dev`）。本文件記本地開發完整細節：

- **Node.js 26** 與 **pnpm ≥ 12**（`corepack enable` 或 `npm i -g pnpm`）：Node 26 由 root `package.json` 的 `devEngines` 保證，`pnpm install` 會自動下載對應 runtime；shell 互動（直接呼叫 `node`／`cf`）建議用 [fnm](https://github.com/Schniz/fnm) 等 version manager（`eval "$(fnm env --use-on-cd --shell zsh)"`）
- `pnpm dev` 啟動單一全端 dev server（`http://localhost:5173`，SPA HMR + Worker + 本地 D1），啟動時**自動套用 D1 migrations**（vite `configureServer` 跑 `pnpm migrate`，冪等約 1s）；手動 `pnpm migrate` 等價

## 環境設定與 Secrets（`.env.local`）

沒有任何設定檔也能啟動 UI 與 landing（預設 `LLM_PROVIDER=mock`，離線 faux 模型）。若要測試**登入**（`/login`、`/dev/accounts`、`/admin`）或 **teacher keys**，MUST 建立 `apps/web/.env.local` 並填入對應 secret：

```bash
cp apps/web/.env.example apps/web/.env.local
openssl rand -base64 32     # 貼進 .env.local 的 AUTH_SECRET=
```

| Secret         | dev 缺值的後果                                             | 何時必填          |
| -------------- | ---------------------------------------------------------- | ----------------- |
| `AUTH_SECRET`  | 登入、註冊、任何發 session 的路徑全部 500 `internal_error` | 要登入就必填      |
| `BYOK_ENC_KEY` | 只有 `/settings/keys*` 相關端點 500                        | 要測 teacher keys |

- 其餘 text bindings 與 override（`ENVIRONMENT`、`LLM_PROVIDER`、`SEED_TOKEN`、`PUBLIC_BASE_URL`…）見 [`apps/web/.env.example`](../../apps/web/.env.example) 註解
- 改完 `.env.local` 後 MUST 重啟 `pnpm dev`（server 僅在啟動時載入一次）；缺 secret 時 `pnpm dev` 啟動會直接印出警告
- 若本地存在 `apps/web/.dev.vars`，dev 會整檔以該檔為準並忽略 `.env.local`——兩條通道 MUST 二擇一，完整 secrets 清單與優先序見 [`deployment.md`](./deployment.md#secrets)

## 本機 Workers Tracing

要在本機驗證 Agents SDK 的 OpenTelemetry bridge，請在執行 `pnpm dev` 的 terminal 暫時設定 `SOCRATES_LOCAL_TRACES=true`。僅限 `development`、`ENVIRONMENT=dev`、`LLM_PROVIDER=mock` 且未開啟 `CF_REMOTE_AI`。請用合成帳號和測試內容，測完移除該環境變數並重啟。不要把開關寫入 `.dev.vars` 或共用環境。

開啟時，Worker 省略 AI binding，在 module 初始化時呼叫 `experimental_registerOpenTelemetry()`。註冊失敗只輸出固定警告，請求仍可執行。設定採樣率為 1、遮蔽 query string、停用 trace persistence 且不設定 export destination。採樣會增加執行成本，URL path 與 Durable Object ID 仍可能出現在 span attribute。預設開發、preview、共用 dev 和 production 都不開啟 traces。

執行 `pnpm --filter @socrates/server exec vitest run tests/tracing.test.ts` 可檢查 workerd 內的註冊與請求處理。本機測試無法確認 Cloudflare Dashboard 的 span 顯示。欄位範圍見 [Workers Spans and Attributes](https://developers.cloudflare.com/workers/observability/traces/spans-and-attributes/)。

## 常用指令

以下指令皆於專案根目錄執行：

| 指令              | 作用                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| `pnpm dev`        | 單一全端 dev server（SPA HMR + Worker + 本地 D1，`:5173`）                                               |
| `pnpm test:unit`  | 7 個 packages 的純 Node 單測（turbo，秒級、不啟動 workerd；單包用 `pnpm --filter @socrates/<pkg> test`） |
| `pnpm test`       | 全測試圖經 Turborepo（packages 單測 + server 真 workerd/D1/DO + web jsdom；mock provider）               |
| `pnpm typecheck`  | 全 workspace TypeScript 檢查（turbo）                                                                    |
| `pnpm lint`       | Biome 檢查（`pnpm format` 自動修）                                                                       |
| `pnpm docs:check` | 文件樹一致性檢核（SSOT map、內部連結／anchor、舊路徑禁令、`AGENTS.md` 純英文）                           |
| `pnpm migrate`    | 套用本地 D1 migrations                                                                                   |
| `pnpm seed`       | 灌示範資料（需 dev server 運行中）                                                                       |
| `pnpm deploy`     | 部署到 Cloudflare（`apps/web`）                                                                          |

## Git Pre-commit Hooks（選配）

需先安裝 [prek](https://github.com/j178/prek)（`pipx install prek` 或 `uv tool install prek`）：

```bash
prek install
```

Hook 設定見 [`prek.toml`](../../prek.toml)（含 Biome、yamllint、YAML 檢查與行尾空白修正）。

## 不需要 Cloudflare 帳號

預設情況（`CF_REMOTE_AI` 未設）**整個開發流程不需要 CF 帳號**：

- D1 / R2 / Durable Objects 都是本地模擬，資料存在 `apps/web/.cloudflare/state/`
- 對話功能：`CF_REMOTE_AI=true`＋非 mock `LLM_PROVIDER` ＋ `cf auth login` → 本地 workerd 的 AI binding 打真實 Workers AI（ZDR ✓）

只有 `CF_REMOTE_AI=true`（用 Workers AI 作對話）時才需要 `cf auth login`。

## 本地資料庫

- Schema 的 SSOT 是 `apps/server/migrations/*.sql`——production 由 CI 套同一批檔案
- `pnpm migrate` = `cf d1 migrations apply <DB_ID> --local --persist-to .cloudflare/state`——`--persist-to` MUST 對準 dev server 的 state 目錄（否則會寫到 `~/.config/cloudflare/state`，dev server 看不到）
- `<DB_ID>` 是 `cloudflare.config.ts` 裡 `bindings.d1({ id })` 宣告的固定 UUID，與指令保持一致
- **Persistence scope 陷阱**：改 `cloudflare.config.ts`（bindings、compat date、flags）會讓本地資料「消失」——這是 scope 隨 config hash 變化的正常行為，重啟 dev（自動 migrate）或手動 `pnpm migrate` 即可

## Fixture 與 dev 操作台（#130）

另開終端機灌示範資料（需 dev server 運行中；`SEED_TOKEN` 自動讀 `apps/web/.env.local` 或環境變數）：

```bash
pnpm seed
```

- `apps/server/src/seed.ts` 定義 8 個**固定 id、固定名稱、共用密碼 `demo-demo`** 的帳號（1 管理員、2 老師、5 學生，陳老師同時是「高二哲學選修 A」的成員），以及 2 間教室（「高二哲學選修 A」3 位成員、「倫理學讀書會」空班級）。每間教室各有一個進行中的活動，以固定 id 引用 D1 migration 提供的[預設系統題](../reference/api-contract.md#4-老師議題集與開課77135)
- `pnpm seed` → `POST /api/dev/seed`（需 `SEED_TOKEN`＋`ENVIRONMENT=dev`，與 LLM 模式無關）：冪等 upsert（以 id／email／教室名稱找既有 row），重跑不會改 id、不會動既有對話資料；fixture 不含任何 transcript
- `/dev/accounts`：列出 fixture 帳號，每列「以此身分開啟」（`POST /api/dev/login` 發 session，不需密碼）與班級／邀請連結入口。切換會覆蓋目前 session；要同時扮演多個角色請開無痕視窗
- 管理員帳號帶 `is_admin`（僅 seed 建立，#136/#210）：在 `/admin` console（#185）可建立帳號、停用／復用（停用對已登入的 session 立刻生效——下一個請求即 403）、發系統公告；無 mode 定稿後沒有班級管理權限可切
- `POST /api/dev/login` 會把 fixture 的 `is_admin` 校正回 spec（舊 seed 建的 row 在 migration 002 之後是 0，`/admin` 會被擋）。要整份重來就是 `pnpm seed`

### `ENVIRONMENT` binding

`/dev/accounts` 與 `/api/dev/*` **只在 `ENVIRONMENT=dev` 時存在**，其餘環境一律 404（dev 契約 handler 的 `isDev` 逐一閘門）。`cloudflare.config.ts` 的預設：`pnpm dev` = `dev`、build/deploy = `production`；`.env.local` 可覆寫（空值視同未設）。因此 production dry-run（`cf build`）可用來確認 dev 端點不存在。

## 對話功能（LLM）在本地

`.env.local`（gitignored，範本見 `.env.example`；僅 dev 讀取——build/deploy 用 config 預設，生產設定走 `cf deploy --secrets-file`）。預設 `LLM_PROVIDER=mock`（離線 faux 模型，零帳號）——要真對話，選擇方式如下：

| 方式          | 設定                                      | 費用                                                          |
| ------------- | ----------------------------------------- | ------------------------------------------------------------- |
| 離線 mock     | 預設（`LLM_PROVIDER=mock`，無需設定）     | 0 元（faux 腳本回覆，非真 LLM）                               |
| CF Workers AI | `CF_REMOTE_AI=true`（需 `cf auth login`） | AI Gateway credits（unified billing；費率見 providers.md §4） |

都不設真 LLM 時用 mock；`pnpm seed` 只要 `SEED_TOKEN` 與 `ENVIRONMENT=dev` 成立就可用（與 LLM 模式無關）。

- **fixture 帳號被改壞** → 重跑 `pnpm seed`：fixture 帳號（含密碼 `demo-demo`）與教室會被 upsert 回固定值，id 不變

### 語音功能（TTS/STT）在本地

- **mock（預設）**：TTS 回本地合成音檔、STT 回固定 transcript（`packages/dialogue/src/orpc/voice.ts`）——離線可測 UI 接線，非真語音
- **真語音（`CF_REMOTE_AI=true`＋非 mock `LLM_PROVIDER`）**：TTS／STT 都從 unified billing credits 扣款（模型與費率見 providers.md §4）——帳號缺 Workers Paid 或 credits 為零時固定 502（前端「語音播放失敗」／「語音輸入失敗」）；`CF_REMOTE_AI=true` 只保證免費對話成員，不涵蓋語音

## 常見問題

- **Safari 在本機登入後，教室或個人資料回 401** → 確認執行目前的 `pnpm dev`，再由 `/dev/accounts` 或 `/login` 重新登入。[Safari 不支援 HTTP localhost 的 `Secure` cookie 例外](https://bugs.webkit.org/show_bug.cgi?id=232088)；本機開發使用的 cookie transport policy 見 [API 慣例](../reference/api-contract.md#1-慣例)。

- **登入回 500 `internal_error`（`/login`、示範教師按鈕、`/auth/register` 全都一樣）** → `.env.local` 沒有 `AUTH_SECRET`（空值與未設等價）。`packages/lib/src/session.ts` 的 `secretOf()` 對它 fail-fast，回應固定 `{ "code": "internal_error" }`、server log 印 `AUTH_SECRET is not set`。請依 [§ 環境設定與 Secrets](#環境設定與-secretsenvlocal) 補上 `AUTH_SECRET` 並重啟 dev（若存在 `.dev.vars` 則改補於該檔）。

- **`pnpm dev` 啟動即退出「Port 5173 is already in use」** → port 5173 是固定契約（Google OAuth 的 redirect URI `http://localhost:5173/...` 逐字比對，見 [`sso.md`](./sso.md)），`strictPort` 讓 port 被占時 fail fast 而不是靜默改聽 5174 導致 OAuth mismatch；關掉占用 5173 的舊 process 再啟動即可

- **`pnpm dev` 要求 Cloudflare 授權** → 有人設了 `CF_REMOTE_AI=true` 或 shell 有殘留 env；unset 即可
- **seed 失敗「找不到 SEED_TOKEN」** → `.env.local` 不存在或沒有 `SEED_TOKEN` 行；**改了 `.env.local` 要重啟 dev**（server 只在啟動時載入）
- **seed「連不上」** → dev server 沒起來（`pnpm dev` 先跑）；或 seed 跑在 dev 前面
- **改 config 後資料不見** → 見上「Persistence scope 陷阱」
- **報告部分成功變成 failed（本地）** → 舊版五支 migration 時代的本地 DB 還留著舊 CHECK（cf 以檔名記帳，合併後的 `001_init.sql` 會被跳過）；刪除 `apps/web/.cloudflare/state/` 重來即可。production 不受影響（從未用舊 migration 建過）
