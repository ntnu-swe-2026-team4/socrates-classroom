# 新增介面語言（Add a UI Language）

> 對應 issue #786。介面語言的單一來源（SSOT）是 `packages/contract/src/index.ts` 的 `LANGUAGES` 清單；訊息本體的 SSOT 是 `apps/web/messages/{locale}.json`。新增一種語言只需要動資料檔與這份清單，不需要修改任何 component 或 route 程式碼。

## 前置理解

| 檔案                                         | 角色                                                                                                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/contract/src/index.ts` `LANGUAGES` | 語言清單 SSOT：`lang`（API／DB 代碼）、`locale`（locale tag，亦為 Paraglide locale）、`label`（切換器顯示名）、`short`（側欄短標籤）、`promptName`（prompt 內的語言名稱） |
| `apps/web/messages/{locale}.json`            | inlang message format catalog，包含全部 UI 訊息與 `error_*` 後端錯誤訊息                                                                                                  |
| `apps/web/project.inlang/`                   | inlang 專案設定（`settings.json` 的 `locales`、`paraglide.config.js` 的 compiler 選項）                                                                                   |
| `apps/web/src/paraglide/`                    | Paraglide 編譯產物（committed；由 Vite plugin 在 dev/build 時重新編譯）                                                                                                   |
| `packages/lib/src/messages.gen.ts`           | 由 catalog 產生的後端 typed 子集（`error_*` 與 503 shell 文案），`pnpm i18n:gen` 產生、`pnpm i18n:check` 驗證                                                             |

型別強制：`Lang`／`Locale` 由 `LANGUAGES` 推導，因此漏掉任何 `Record<Lang, …>`（Socrates persona prompt、`REPLY_LANGUAGE_LINES`、email 文案、`LANG_NAMES` 等）都會在 `pnpm typecheck` 失敗；`messages.gen.ts` 與 `ErrorCode` 的 parity 由 codegen 驗證。

## 步驟

1. `packages/contract/src/index.ts`：在 `LANGUAGES` 加一筆 `{ lang, locale, label, short, promptName }`。`lang` 用小寫 ISO 639 代碼（`users.lang` 與 `Accept-Language` 的 `normalizeLang` 都以它為準），`locale` 用對應 locale tag。
2. `apps/web/messages/{locale}.json`：複製 `en.json`（或 `zh-TW.json`）為起點，翻譯每一個 key。key 集合必須與其他 locale 完全一致（`apps/web/src/test/i18n.test.ts` 會檢查）。
3. `apps/web/project.inlang/settings.json`：把新 locale 加進 `locales`。
4. 重新編譯 Paraglide 產物：`cd apps/web && npx @inlang/paraglide-js compile --project ./project.inlang --outdir ./src/paraglide`（`pnpm dev` / `pnpm build` 的 Vite plugin 也會自動重編）。
5. `pnpm i18n:gen`：重新產生 `packages/lib/src/messages.gen.ts`。
6. 補齊 `tsc` 指出的其餘 `Record<Lang, …>`：
   - `packages/dialogue/src/prompts/socrates.{locale}.md`（Socrates persona prompt）與 `socrates.ts` import；
   - `packages/dialogue/src/prompts/assemble.ts` `REPLY_LANGUAGE_LINES`；
   - `packages/lib/src/mail.ts` 的各組 email 主旨與內文；
   - `packages/classroom/src/report-pipeline.ts` `EMPTY_CLASS_OVERVIEW`、`src/routes/activity.ts` `SLOT_NAME`；
   - `packages/dialogue/src/routes/lookup.ts` 的 mock 佔位定義。
7. `pnpm format && pnpm lint && pnpm typecheck && pnpm test:unit && pnpm --filter @socrates/server test && pnpm --filter @socrates/web test`，全綠後更新 `docs/reference/features.md` 的 i18n 列並加 `docs/changelog.d/` fragment。

## 設計決策（#786 Design Review）

- **Paraglide JS（compiler-first）**：訊息 key 與參數在編譯期全型別，新增語言＝加一份 JSON。拒絕 react-i18next（runtime 解析、型別靠事後 declaration merging）與 typesafe-i18n（維護停滯）。
- **In-place 切換**：`setLocale(locale, { reload: false })` 是官方對「fully client-rendered real-time workspace」的支援點；strategy 為 `["cookie", "baseLocale"]`（不含 `url`），未開 `experimentalPerLocaleBuild`（與 `reload: false` 不相容）。既有 `useSyncExternalStore` store 負責通知訂閱者並同步 `documentElement.lang` 與 `document.title`。
- **Server 不依賴 Paraglide runtime**：`localize(code, lang)` 本質是純資料查表，由 codegen 產出 `Record<ErrorCode, Record<Lang, string>>`，tsc 強制 catalog 與 `ErrorCode` parity。
- **DB 不再硬編語言清單**：D1（SQLite）無法以資料驅動 `CHECK (lang IN (…))`，且 workerd D1 的 `DROP TABLE` 會觸發 implicit DELETE 連鎖刪除子表資料，無法安全重建資料表。遷移 `041_drop_lang_check_constraints.sql` 移除語言相關 CHECK（保留結構性 CHECK），語言合法性改由邊界 parse-don't-validate：所有寫入路徑經 `LangSchema`，讀取路徑（`coerceLang`、`normalizeLang`）夾回合法值。
