# Changelog（變更紀錄）

> 分支工作定案後記錄於此（標注分支；合併進主分支時更新連結）。格式參考 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)。

## 2026-11-29 — 前端接線：個資卡片接後端 API、互動式裁切、密碼與信箱變更 UI（`feat/234-frontend-wiring`，#477/#234/#463）

### Changed

- `lib/profile.ts` 換層：localStorage mock 退役，`useProfile` 改讀 `GET /me/profile`（react-query、mutation 後 invalidate `me`＋`me/profile`）；`useProfile` 介面形狀不變，側邊欄與帳號選單只換資料層；`ProfileCard` 同捆互動式 cropper 與 API mutation 流程（本層新增功能）
- 頭像上傳：互動式 cropper（canvas 預覽＝所見即所得：拖曳定 focal、滑桿 zoom 1–4×），透明 PNG 先填白底再轉 JPEG（#478 review 建議）；`profile_desc` 三語改為正式行為＋快照不連動說明（#478 review 警告）
- 表單 re-seed 防 race：query 解析晚於使用者輸入時不覆寫（dirty 判準對 seed 比較）

### Added

- `PasswordCard`（`POST /me/password`）：舊密碼 re-verify、其他裝置登出、當前裝置存活
- `LoginMethods` 擴充信箱變更（re-auth 後 `POST /me/email/change`）、`pendingEmail` 顯示與取消（`GET /me/identities`）；`/verify-email` 頁接 `#change=`／`#cancel=` fragment，`email_taken`（409）以專屬文案分流（併發搶註不再誤導為連結無效）
- i18n 新增 29 key × 三語（cropper、密碼卡、信箱變更、verify-email 變更/取消/衝突文案）
## 2026-11-29 — Email 變更：pending_email 雙信驗證（`feat/234-email-change`，#463／#234）

### Added

- `POST /api/me/email/change`＋`POST /api/me/email/change/cancel`＋`POST /api/auth/email/change/verify`（migration 027：`users.pending_email`／`pending_email_at`＋部分 UNIQUE）；GitHub 順序模式：換信期間舊址能力不動、新址點信才原子 promote、舊址收通知信（token 化取消連結，免登入）
- 新 token 用途金鑰 `email_change_cancel`（binding＝舊址＋新址，單次性）；新信件模板兩套三語（驗證信含 display name 防誤綁）
- `signup`／`register`／`/me/identities/email` 的 `email_taken` 判斷含 30 分鐘 pending 佔用窗口（過后失效，不無期堵死真實信箱）
- 測試 `tests/me-email-change.test.ts`（9 案）：雙信、原子 promote／重播拒絕、session 不撤銷、佔用窗口、token 取消、session+reauth 取消、SSO 導向、no-op
- `GET /me/identities` 新增 `pendingEmail` 欄位（換信進行中的新址）——前端「驗證新信箱中」狀態的讀取路徑

## 2026-11-29 — 密碼變更端點（`feat/234-password-change`，#234 D4）

### Added

- `POST /api/me/password {currentPassword, newPassword}`：舊密碼 re-verify→ 換 hash→`session_version + 1`（其他裝置失效）→ 同一回應重發當前裝置 session cookie；清 `socrates_reauth`。純 SSO 帳號 409 `password_not_set`；錯舊密碼 401 `invalid_credentials`；限流 5/min
- 測試 `tests/me-password.test.ts`（7 案）：輪替（當前裝置存活／舊 cookie 失效）、新密碼可登入舊密碼不可、錯誤舊密碼不撤銷、SSO-only 409、弱密碼 422、hard gate、401

## 2026-11-29 — 帳號個資 API：顯示名／語言／頭像（`feat/234-profile-api`，#234）

### Added

- `GET /api/me/profile`＋`PATCH /api/me {name?, lang?, avatar?}`（migration 026 `users.avatar`；`User` 形狀不動）；`avatar` 為前綴 token（`color:` 五色／`image:` 上傳版號／NULL）
- R2 頭像圖床：binding `AVATARS`（bucket `socrates-avatars`）＋`POST /api/me/avatar`（raw JPEG ≤64KB、magic bytes、SHA-256 版本化 key `avatars/<userId>/<version>.jpg`、換圖刪舊物）＋`DELETE /api/me/avatar`＋同源 `GET /api/avatars/:userId/:version`（session-gated、`immutable` 快取、ETag）
- 快照語意（#234 D6）：改名不回填 `members.name`／`activity_participants.display_name`；會更新的是 `GET /me`／帳號選單／join `users` 的教師名
- 測試 `tests/me-profile.test.ts`（15 案）：個資讀寫、驗證、五色 token、R2 上傳／同內容冪等／換圖刪舊物／讀取 401·404／hard gate

### Fixed

- `VERIFICATION_BYPASS` 原為 path-only 比對：新增 `PATCH /api/me` 時會意外繼承 `GET /api/me` 的 hard-gate 豁免——改為 method-aware（`"GET /api/me"`），任何同路徑的新寫入端點不再逃過 gate（#437 語意不變，既有端點行為零變更）

## 2026-11-28 — 恢復教室 6 碼邀請碼 UI 與統一邀請碼／連結輸入解析（`fix/459-classroom-invite-code`，#459）

### Fixed

- PR #329 重寫教室詳情頁為分頁結構時移除了原本顯示班級 6 碼的 `InviteCard`，導致老師端完全找不到 `room.code`／`room.url`，而學生端（故事頁、登入頁、「我選的課」）仍有三處邀請碼輸入欄指向 `/join/$code`
- 恢復老師端 6 碼邀請碼呈現：教室詳情頁 header 顯示 6 碼與一鍵複製按鈕（並附「QR 與連結」入口連至成員分頁）；成員分頁於 `ClassroomInvites` 上方補回完整的教室邀請碼卡片（QR code、6 碼、`/join/{code}` 連結、複製碼／複製連結），並在空教室尚未開主題時顯示既有 `classroom_invite_needs_topic` 提示並引導使用下方邀請連結；「教室管理」列表卡片補顯示 6 碼
- 新增 `parseJoinTarget`（`apps/web/src/lib/joinCode.ts`），統一故事頁、登入頁與「我選的課」三處輸入欄：除支援去空白／轉小寫的 6 碼外，也支援直接貼上完整或相對的 `/join/:code`、`/join/i/:token`、`/join/a/:token` URL 並導向對應路由
- `apps/web/src/i18n/index.ts` 同步新增三語文案（zh-TW／en／es），並於 `classroom-community.test.tsx` 補齊回歸測試

## 2026-11-27 — websearch 工具失效：fetch_content 遺失 binding receiver（`fix/442-websearch-binding-seam`，#442）

### Fixed

- `fetch_content` 的 `ai?.toMarkdown` 與 #309 的 `aiRunOf` 同類：binding method 從 receiver 上拆下後再呼叫，內部讀自身狀態即拋 `TypeError`——readable mode 抓 HTML 頁全數失敗，錯誤被 `fetchPage` 的 `catch` 吃成 `Error fetching …`，正式站上完全看不到原因。修法與 #470 相同：以 arrow wrapper 保住 receiver
- `web_search` 失敗原本只回給模型、不進 Workers Logs，這次排查因此完全無證據可循；現在失敗時 `console.warn("[websearch]", <error code>)` 進 observability
- 測試：仿 `tests/ai-run.test.ts` 的 receiver-dependent fake binding 覆蓋 `websearch`／`toMarkdown` 兩個 seam（fake binding 不依賴 receiver 的話抓不到這類回歸），另斷言失敗時 console.warn
- #442 的另一半（11-24 實測 web_search 全失效）診斷結論：非 code 問題——時間點與 11-23 unified billing 切換吻合（同一 gateway、同一份 credits），2026-11-27 以同一 gateway 實測搜尋成功，credits 現為可用

## 2026-11-27 — providers.md 的 TTS 條目對齊 xai/grok-tts（`docs/468-grok-tts`，#468）

### Changed

- `docs/providers.md` §4 語音模型：TTS 改記現行的 `xai/grok-tts`（#119 起），附 2026-11-27 查證的 ZDR、每字元費率、binding 輸入與回傳形狀及官方來源；註明 ZDR 只在 Unified Billing 代管憑證時適用、不控制 gateway logging
- `@cf/myshell-ai/melotts` 改為下架紀錄：2026-11-05 changelog 宣布、2026-11-20 下架後回 410，保留舊介面形狀
- 待辦新增兩項未查證事項：`default` gateway 的 ZDR 設定、`voice.ts` 送出的 `language: "es"` 不在官方代碼清單
- `docs/architecture.md` 架構圖的 voice 節點與 TTS 路徑說明改為 grok-tts
## 2026-11-26 — 新手教學：逐一介紹左側導覽按鈕（`feat/onboarding-tour`，#487）

### Added

- 帳號第一次進入登入後的頁面時自動出現新手教學（`OnboardingTour`）：一次亮起一個左側導覽按鈕、其餘畫面變暗，旁邊顯示說明；可上一步、下一步、略過，Esc 也可略過
- 介紹範圍：首頁、提問、教室（自動展開「我選的課」「教室管理」）、通知、深淺色切換、帳號；手機寬度下教學期間把導覽列顯示出來
- 設定頁「一般」新增「新手教學 → 重新觀看」
- 「已看過」記在 localStorage（`tour-seen:<userId>`，`lib/tour.ts`），沒有後端欄位，換裝置會再出現一次

## 2026-11-26 — 朗讀狀態與模型動畫修正（`fix/479-speech-playback`，#479 #480 #481 #482 #483）

### Fixed

- 朗讀被中斷（按「停止朗讀」、離開對話頁、另一個朗讀接手）後，「正在朗讀」提示與嘴部動畫不再殘留：`playTts` 在中斷時一律結束並釋放 `AudioContext`，`SpeechArbiter.stop` 同步清掉狀態，不再等播放層回報（#479）
- 瀏覽器不讓聲音播放時（`AudioContext` 維持 suspended）改為回報朗讀失敗並顯示既有的重播提示，不再無限期停在朗讀中（#479）
- 模型嘴部與頭部動作改在聲音實際開始播放時才啟動；音檔合成、下載期間顯示「準備語音…」（`companion_preparing`）（#480）
- 設定頁的朗讀音量套用到播放（`GainNode`），下一次朗讀生效（#481）
- 嘴型開合改由播放中的振幅驅動，停頓時閉上（`visemeSample`），與 docs/feature.md「語音朗讀」的描述一致（#482）
- 朗讀時啟用模型的說話頭部擺動，`prefers-reduced-motion` 下不啟用（#483）

## 2026-11-26 — 個人資料設定：顯示名稱與頭像（`feat/477-profile-settings`，#477）

### Added

- 設定頁「帳號與登入方式」最上方新增「個人資料」卡片（`ProfileCard`）：修改顯示名稱（1–80 字）、上傳圖片當頭像（瀏覽器端置中裁切並縮成 128×128 JPEG）或選名字首字的底色（五種）
- 側邊欄與帳號選單改讀同一份 profile（`useProfile`），儲存後立即同步
- 前端 mock：後端尚無改名／頭像端點（#234），資料暫存 localStorage（`profile-mock:<userId>`），僅本機可見；Email 驗證與 SSO 綁定沿用 #138 的「登入方式」卡片

## 2026-11-26 — 教室討論區改為串文式排版（`feat/486-board-thread-layout`，#486）

### Changed

- 討論區留言（`ClassroomCommunity`）：內文緊接在名字與日期下方，操作列（回覆、刪除）移到內文底下，不再把刪除按鈕放在最右側
- 回覆縮排在該則留言底下，以細線從頭像往下連到回覆區，取代原本的粗左框線；回覆的頭像較小
- 發文與回覆輸入框去掉外層卡片（不再框中框）；回覆輸入框改為單列，送出按鈕在右側
- 每一則回覆都有自己的回覆按鈕：留在同一串裡，輸入框上方顯示「回覆 @名字」，送出時內文帶上 `@名字`，顯示時加粗。巢狀固定兩層（後端的回覆只能掛在主文底下），回覆再多縮排也不會變深
- 展開／收合回覆的按鈕改為只有圖示（`aria-label` 與 `title` 保留文字）
- 名字與內文改用 `wrap-anywhere`：不斷行的長字串、長網址不會把版面撐開；回覆輸入框限制最大高度
- 發文、收合、刪除與權限判斷沿用原邏輯，沒有改 API

## 2026-11-26 — 正式站語音與分類器全失效：aiRunOf 遺失 binding receiver（`fix/ai-run-this-binding`，#439）

### Fixed

- #309 的 typed seam（`pi/ai-run.ts`）把 `run` 方法從 binding 上拆下來回傳（`return (ai as …).run`），呼叫時 receiver 是 `undefined`——binding 的 `run` 內部讀自身狀態即拋 `TypeError`。受害範圍：STT／TTS（`routes/voice.ts`）回 502「語音播放失敗／語音輸入失敗」；violation／emotion 分類器（`judgment/classify.ts`、`avatar/index.ts`）`catch { return null }` 靜默降級——正式站自 2026-11-24 部署起違規標記只剩主模型 `report_violation` 工具來源、表情全落 fallback。websearch 不受影響（`ai.websearch` 一直是 method call）；對話走 agents `createAI` 路徑（內部也是 method call），同樣不受影響
- 正式站證據（Workers Logs）：#309 部署（2026-11-23T23:14Z）前零筆 `binding failed`；之後至 2026-11-26 全為 `[tts] binding failed TypeError`（首筆 2026-11-24 12:29 UTC+8）。錯誤發生在請求送出前，與 AI Gateway credits 餘額無關——「金額用完」對語音不成立；帳號為 Workers Paid
- 修法：`aiRunOf` 改回 method call wrapper（`(model, inputs) => ai.run(model, inputs)`），`AiRun` 的 inputs 型別收斂為 `Record<string, unknown>` 免型別斷言；新增 `tests/ai-run.test.ts` 回歸測試（fake binding 的 `run` 依賴 receiver state，detached 呼叫會 `TypeError`——現有 fake 因 Proxy 與 arrow 不用 `this` 而抓不到此回歸）
- `docs/development.md` 計費表格反映 unified billing（credits），補語音功能的 credits 依賴與 mock 行為（#467）

## 2026-11-24 — 登入方式綁定／解綁與 sudo re-auth（`feat/138-login-methods`，#138）

### Added

- `GET /api/me/identities`（目前登入方式清單）、`POST /api/auth/reauth/password`、`POST /api/auth/reauth/oauth/:provider/start`、`POST /api/me/identities/oauth/:provider/start`、`POST /api/me/identities/email`、`DELETE /api/me/identities/:method`（契約見 `docs/api-contract.md` §2.4）
- `socrates_reauth` 短效 sudo cookie（10 分鐘；`AUTH_SECRET` 推導的獨立用途金鑰、payload 綁 `uid`＋`session_version`）：一般登入不核發、登出同步清除、任何 `session_version` bump 即失效；未通過／過期一律 403 `reauth_required`
- `/settings` 新分區「帳號與登入方式」（`LoginMethods` 元件）：清單、re-auth（密碼或已綁 SSO）、綁定／解綁，以及 OAuth 回跳結果提示（`?linked=`／`?reauth=ok`／`?error=`）；三語文案
- 新錯誤碼 `reauth_required`／`invalid_credentials`／`password_not_set`／`identity_taken`／`provider_already_linked`／`email_already_linked`／`identity_not_found`／`last_login_method`／`last_verified_method`／`reauth_identity_mismatch`（三語訊息）
- `LoginMethods` 帳號區對未驗證 email 提供一鍵重寄驗證信（與 VerifyGate 同文案）

### Changed

- OAuth pending cookie 新增 `intent`（`login`／`bind`／`reauth`）＋`uid`／`ver`／`returnTo`，登入與綁定共用既有 callback URI（Google Cloud Console／Meta App Dashboard 已登錄的 Redirect URI 不變）；bind／reauth 回調以即時 session 再驗 `uid`／`ver`
- SSO 重驗參數：Google `max_age=0`＋`prompt=select_account`（identity 有 email 時帶 `login_hint`）；Facebook `auth_type=reauthenticate`
- 綁定以單句 `INSERT … SELECT … WHERE NOT EXISTS`（同 provider 最多 1 筆），解綁以單句 `UPDATE`／`DELETE` 把「至少保留一種登入方式」檢查與寫入合併——並發解綁不會把帳號鎖死；解綁成功 `session_version + 1`，當前裝置在同一回應換發 `socrates_session`／`socrates_reauth`（不延長 sudo 窗口）
- `session_version` 併入 request context（`c.set("sessionVersion")`），re-auth 守衛免額外 DB 讀取
- **hard gate 對齊為「至少一種 verified method」**（#138 × #437，rebase 設計修正）：帳號有任一 `user_identities`（SSO）或 `email_verified_at` 非 NULL 即放行——SSO 帳號綁了未驗證 email 不會落入 VerifyGate 鎖死；`toUser`／`lookupSession`／`POST /auth/login` 的 SELECT 併入 `EXISTS(user_identities)`
- **方式層：未驗證的 email＋密碼不可登入**——`POST /auth/login` 對「`email_verified_at IS NULL` 且帳號另有 SSO identity」回 403 `email_unverified`（不發 session）；email-only 未驗證帳號維持 session＋VerifyGate
- 解綁守衛從「至少一種登入方式」升級為「至少一種 verified 方式」：SSO 分支要求 `email_verified_at IS NOT NULL` 或另一筆 identity（僅剩未驗證 email＋密碼 → 409 `last_verified_method`，單句 SQL 原子保護不變）
- `?linked=`／`?reauth=ok`／`?error=` 提示只消費一次：beforeLoad 以 replace redirect 清除 URL（重整理／返回不再重複播報），且只在帳號分區渲染
- 文件修正：§10／§2.4 的 `identity_taken` 實際僅於 callback 以 302 `<returnTo>?error=` 回應（非 JSON 409）；`provider_already_linked` 記明 409（bind start）與 302（callback 併發）兩處

### Docs

- `docs/api-contract.md` §1／§2.1／新 §2.4／§10、`docs/accounts.md` §8／§10、`docs/frontend.md` route 表、`docs/feature.md`

## 2026-11-24 — 教室按鈕展開選單：分開「我選的課」與「教室管理」（`feat/408-classrooms-nav-menu`，#408）

### Changed

- 側邊欄「教室」按鈕加上箭頭，按下在原地展開「我選的課」／「教室管理」兩個子項目，再按收合（`aria-expanded`）；進到教室相關頁面時自動展開
- 教室列表頁以 search param `?view=enrolled｜teaching` 分開兩份清單：「我選的課」含邀請碼輸入與我的報告，「教室管理」含開課按鈕；未帶 `view` 時，只有開課的人進「教室管理」，其餘進「我選的課」
- API 與 route 結構不變（同一個 `/classrooms`，以 `role` 在前端分組）

## 2026-11-24 — 登入失敗 per-account 鎖定與 forgot per-email 冷卻（`feat/393-login-lockout`，#393）

### Added

- `RateLimiter` DO 新增 keyed sliding window API（`check`／`record`／`allowKey`／`clear`），以 `sha256Hex(lowercase(email))` 作為 key、`key.slice(0, 2)` 分片成固定 256 shard/scope（DO 名不含 PII、不因隨機 email 灑量無限建 DO），單 shard 超過 1024 entries 時清過期項並依 LRU 封頂；維持純記憶體與 DO 不可用時 fail-open
- `POST /api/auth/login` 在 DB lookup 與 PBKDF2 之前檢查 `login-fail`（10 次失敗 / 15 分鐘 sliding window，存在與不存在的 email 採同一門檻防列舉，超限回既有 `429 rate_limited`、不附 `Retry-After`）；僅 `!row || !ok` 計失敗（密碼正確但停用的 `403 account_disabled` 不計）；登入成功與 `POST /api/auth/password/reset` 成功皆清空計數（DoS 逃生口）
- `POST /api/auth/password/forgot` 加入同一 email 5 分鐘冷卻（`allowKey` 原子判定，冷卻內靜默回 `204` 不寄信、不破壞防列舉契約，不同 email 互不影響）
- 測試補齊：`tests/rate-limit.test.ts`（DO keyed API／shard sweep、多 IP 換源鎖定、大小寫合併、不存在 email 同門檻、成功登入歸零、停用帳號不計失敗、密碼重設解鎖、DO 不可用 fail-open）與 `tests/password-reset.test.ts`（同 email 冷卻、跨 email 隔離、併發只寄一封）

## 2026-11-24 — email 驗證 hard gate：未驗證不得使用系統（`fix/437-email-verify-hard-gate`，#437）

### Fixed

- Email 驗證閘門生效：#259 只追蹤 `email_verified_at` 卻沒有任何地方強制執行，註冊完直接拿到完整 session（`/auth/register` 甚至已寫入 `members` 並建立 participant），登入、所有 API 與 WebSocket 全部可用。現由 `/api/*` middleware 對未驗證 session 回 `403 email_unverified`（僅放行 `/api/me`、login、logout、register、signup、providers、password forgot/reset、email verify、verify/resend），WS authorize（chat／solo／classroom-events）同樣拒絕；前端呈現 VerifyGate 畫面（重寄驗證信＋登出），`/verify-email` 點完連結立即解鎖
- Email 搶註修復（stale takeover）：超過 `EMAIL_VERIFY_TTL_HOURS`（24h）仍未驗證的帳號從未證明信箱所有權，任何人以該 email 重新 `signup`／`register` 會覆寫該帳號的 name／password／lang／`created_at` 並 `session_version + 1`（舊 session 全滅）；已驗證的地址永不適用。`register` 對「stale 帳號已是該教室成員」視為冪等（member row 改名＋更新 `tos_accepted_at`，照回 200），同名搶佔也不會被誤擋 `name_taken`
- Admin 建立帳號（admin 主動發放 credentials，非本人自稱擁有信箱）直接寫入 `email_verified_at`，不受 gate 影響
- `register` 限流由每 IP 每分鐘 30 收緊為 10；`email_unverified` 錯誤碼三語本地化
- 模型與契約更新：`accounts.md` §8、`api-contract.md` §2.1/§2.3/§10、`feature.md`

## 2026-11-24 — 正式站 `/agents/*` 被資產層攔截，WebSocket 全數握手失敗（`fix/418-agents-run-worker-first`，#418）

### Fixed

- `runWorkerFirst` 補上 `"/agents/*"`：array 形式的 `run_worker_first` 會停用 `Sec-Fetch-Mode` 判定（上游文件明載），未命中 pattern 的路徑一律只走 assets 層——`notFoundHandling: "single-page-application"` 回 `index.html`，路徑含 raw `:` 時先被 307 path normalization 改寫（瀏覽器 `WebSocket` 不跟隨 redirect）。`/agents/*`（`chat`／`solo-chat` 的 WebSocket 與 `useBtw`）不在 #140（2026-11-17）引入的清單內，正式站對話頁永遠「連線中斷」；`/api/*`、`/health` 在清單內不受影響。該清單加入前（11-10 WS 上線至 11-17），非 navigation 請求仍會進 Worker，對話原本可用，屬 #140 回歸
- 新增 `cloudflare-config.test.ts`：以 production mode 評估 `cloudflare.config.ts`，斷言 Worker 擁有的三個路徑前綴（`/api/*`、`/agents/*`、`/health`）都出現在 `runWorkerFirst`；Worker 端新增路徑前綴而未同步 assets 設定時 CI 會擋下
- dialogue／btw 的 WebSocket 設 `maxRetries: 10`（partysocket 預設 `Infinity`）：握手持續失敗時，每 3–10 秒（backoff ×1.3）一條 console error 無限增長；10 次（約 77 秒涵蓋常規 deploy 空窗）後停止重試，對話頁的「連線中斷」notice 加上「重新連線」按鈕（`location.reload()`）作為明確的恢復路徑（i18n 三語）

## 2026-11-24 — 登入頁：登入／註冊卡片等高、不再捲動（`fix/411-login-card-stable`，#411）

### Fixed

- 登入與註冊兩個模式的卡片等高：登入模式保留「顯示名稱」「同意條款」兩列的空間（`invisible`＋`aria-hidden`），兩個標題疊在同一格，切換時卡片、送出按鈕與邀請碼框不再位移；「忘記密碼？」移到密碼欄下方
- 矮視窗（`short` variant）下第三方登入按鈕並排、輸入框與標題略縮，註冊模式在 1536×695／1366×768 不再需要捲動
- 移除登入卡片的立體陰影，與邀請碼框一致；移除與 LOGO 重複的「回到故事」按鈕（LOGO 連結加上同文字的 `title`）

## 2026-11-24 — provider 排序互動整個改照 magpie `dragRows`（`refactor/403-magpie-sorter`，#403）

### Changed

- teacher／admin × key／model 四個清單的排序互動統一：拖曳把手（pointer capture、4px 縱向門檻、拖曳列跟隨指標、鄰列讓位、lift 陰影）＋鍵盤 Alt+↑↓ 移一格、Alt+Shift+↑↓ 送頂／送底；model 列由 ↑/↓ 按鈕改為與 key 列相同的把手，全部共用新 hook `useSortableOrder`（兩個元件共刪約 180 行重複排序邏輯）
- 存檔樂觀更新、失敗回滾到 server 順序並顯示錯誤；序號計數器防止較舊的 in-flight 存檔回滾或覆寫較新的移動。API 形狀不變（`order*` 端點照舊收完整 id 陣列）
- 拖曳幾何只吃指標位移（不混用視埠與 layout 座標），清單捲動時仍「列跟隨指標」；`noUncheckedIndexedAccess`（#293 step 4）下以每列 `offsetTop`／`offsetHeight` 快照窄化

## 2026-11-24 — 平台鏈主力切 glm-5.3、class-report 改 low、推論走 AI Gateway（`feat/401-platform-glm-5.3`，#401）

### Changed

- 平台鏈 priority 1：`@cf/zai-org/glm-5.3-flash`（2026-11-20 下架，#399）→ `@cf/zai-org/glm-5.3`（paid；Workers Paid 或 AI Gateway credits）；`@cf/zai-org/glm-4.7-flash` 留第二順位收尾，Free 帳號對 5.3 的 403 由 breaker 降級承接
- `class-report` thinkingLevel high→low（#249 實驗：high 在 39 人班推理超限截斷，low 完成 39／60 人班且落點零左右反轉）；其餘 profile 維持現況
- Workers AI 推論改走 AI Gateway `default`（Unified billing）：付費清單模型 20→50 rpm；`collectLog: false`＋`skipCache: true` 在程式碼層釘死零保留（AI Gateway logs 預設開啟，不依賴 dashboard 手動狀態）

## 2026-11-24 — `FACEBOOK_APP_ID` production 帶入通道＋`google-oauth.md` 改名 `oauth.md`（`ci/deploy-facebook-app-id`，#410）

### Changed

- `deploy.yml` job env 補 `FACEBOOK_APP_ID: ${{ vars.FACEBOOK_APP_ID }}`，與 `GOOGLE_CLIENT_ID` 同通道（repo variable 於 build 帶入 text binding）——此前 production build 永遠拿到空字串，Facebook 登入在正式站無法啟用；未設 variable＝停用，merge 不改變現狀
- `docs/google-oauth.md` 改名 [`oauth.md`](./oauth.md)（純 git mv＋引用同步）：文件標題與內容自 2026-11-21 起已擴域為「第三方登入（SSO）設定」（Google §1–5、Facebook §6、Apple 退場 §7），檔名停在單一 provider 名不符實；§6.2 補 step 4 正式環境帶入點

## 2026-11-23 — TS 靜態保證 step 4：noUncheckedIndexedAccess 全庫開啟（`refactor/293-step4`，#293）

### Changed

- 兩個 tsconfig（`apps/server`、`apps/web`）開啟 `noUncheckedIndexedAccess`：所有 array index 與 index-signature 讀取型別帶 `| undefined`。全庫探針 302 errors（server 112 + web 190）分兩層清零
- **src 層（L1）**：canvas 像素物理迴圈（`StoaField`）以 `?? 0` fallback 逐點窄化；`gateway/router.ts` 以 `def === undefined` 顯式分支取代 `?? {}`（teacher legs 的 provider 不在 config 仍放行，`#keyOf` 容忍缺 def、`#reserve`/`#admit` 的 shard head 顯式守衛）、`routing-ledger.ts` 的 `reserve` 以 `index < 0 ? undefined` 窄化 `findIndex` 結果；`db/d1.ts` 的 `batch` 加泛型參數（`batch<TopicRow>` 取代呼叫端 `as TopicRow`）；`auth.ts` 兩處手寫 timing-safe 迴圈收斂到 `timingSafeEqual`（`charCodeAt` 免索引讀）；`websearch/fetch.ts` IPv6 分類以 `g(index)` accessor 收口；regex `match[1]` 全數 `?.[1]` + 顯式 throw
- **tests 層（L2）**：REST 式回應斷言改走 reader 家族（`str`/`rows`/`field`/`must`）或 zod `Schema.parse`；`handler.mock.calls[i]` 解構改 `lastCallN(i)` helper；vitest 的 `it` timeout 釘回 90s（report 生成實測 >60s，60s 會 flaky）
- 已知極限：TS 的 control-flow narrowing 不追蹤迴圈計數器與 `findIndex` 結果（microsoft/TypeScript#61388、#57847），`for (let i…)` 內的 `arr[i]` 需先讀入變數再判 `undefined`；`StoaField` 熱路徑選 `?? 0` 而非 `.at()`，避免每幀配置
- `noUnnecessaryConditions` 維持 off：flag 開啟後重跑探針 31→46 findings（`--only` 會縫過 override，含 seam 檔案的預期命中），仍以 closure mutation 與 TanStack 判別聯集誤報為主，無 true-positive 家族浮現——上游修復前不重驗
- config 註解清理（依 AGENTS.md no-comments 政策，設計理由留在文件不在程式碼）：`biome.jsonc` 移除 `useAwaitThenable`／`noUnnecessaryConditions` 的 probe-verified 註解（rationale 見下方 2026-11-21 lint 條目的「帶證據的兩個 off」與本條目的重驗記錄）；`.yamllint.yaml`／`prek.toml` 移除檔首說明註解（用途見 AGENTS.md 的 setup 與 lint 段）

## 2026-11-23 — per-IP 限流改走跨 isolate 的 RateLimiter DO（`feat/157-rate-limiter-do`，#157）

### Changed

- `apps/server/src/http.ts` 的 `enforceIpLimit` 不再用 module-level `ipHits`（`Map<string, number[]>`，每 isolate 各一份、滿 10k 條目還得掃表驅逐）：改呼叫 `RateLimiter` DO（`idFromName("<scope>:<ip>")`，單一 actor 序列化 60 秒 sliding window；同 region 個位數 ms）。任一 IP 對任一 scope 的放行量不再隨 isolate 數放大
- 計數只存 DO 記憶體、不落 storage（DO 只在 idle 時 evict，而 idle 期間窗口本來就會過期；同時不把 IP 位址持久化）；DO 不可用時 fail-open（放行 + `console.warn`），與 `#196` RoutingLedger 同一取捨
- 對外介面不變：`enforceIpLimit`／`rateLimit`／guard 順序、`429 rate_limited` envelope、無 `CF-Connecting-IP` 一律放行
- 新 binding `RateLimiter`（`cloudflare.config.ts`、`env.ts`、`index.ts`、`wrangler.vitest.jsonc` 的 migration `v2`）
- `tests/rate-limit.test.ts`：real DO 的跨 caller 共用計數、scope／IP 隔離、窗口過期、HTTP 路徑經 DO、DO 不可用 fail-open
- CF Rate Limiting binding 不採用（per-location、approximate，解不掉跨 isolate 分散繞過）；`#103` 收斂為登入後身分的 per-user 限流，per-account 失敗鎖定拆為 `#393`

## 2026-11-23 — email 註冊後的驗證信（`feat/259-email-verify`，#259）

### Added

- `signup`／`register` 建立 email 帳號後寄三語驗證信（語言依 `users.lang`），連結指向 `/verify-email#token=`；未驗證**不封鎖**任何功能，只是提示（模型語意見 `docs/accounts.md` §8）
- `POST /api/auth/email/verify`（免登入，寫入 `users.email_verified_at`）與 `POST /api/auth/email/verify/resend`（需登入、已驗證不寄、per-IP 限流）；`User` 新增 `emailVerified`（契約見 `docs/api-contract.md` §2.3）
- migration 021：`users.email_verified_at`；驗證 token 沿用 #230 的帳號 token，新增用途 `email_verify`（與 `password_reset` 互不通用，綁定 `users.email`，TTL 24 小時）
- `/verify-email` 頁面與三語文案；dev fixture 帳號視為已驗證

## 2026-11-23 — 六角圖對接單人報告思辨力指標（`feat/78-thinking-hexagon`，#78）

### Changed

- `ThinkingHexagon` 與 `lib/thinking.ts` 改接 `TeacherReport.students[].indicators`／`StudentReport.indicators`（#255）：移除 `sampleThinking` 示意資料與提示列，`indicatorsToGoals` 直接將 `c1..a2` 轉成六條軸；`indicators` 為 `null` 時不顯示六角圖
- 級數對齊後端 0–3 級（未觀察到／初步／部分／達成，三語 i18n），圖上改為四層同心框、右側方塊為三格，並顯示每項的 `evidence` 與 `turns`

## 2026-11-23 — 議題生命週期：dedup 與 soft delete（`feat/383-topic-lifecycle`，#383）

### Added

- 題目身分：同池同 `(…, title, statement, axes)` 即同一題，靠 partial unique index `topics_classroom_content`／`topics_personal_content` 保證；`POST /api/topics`、`POST /api/classrooms/:id/topics`、`POST /api/topics/:id/copy` 對已存在內容回 200 及既有題目（新內容仍 201），既有列的 `prompts`／`summary`／`copied_from` 不覆寫
- `DELETE /api/classrooms/:id/topics/:topicId` → 204：soft delete（`topics.deleted_at`），題目離開所有清單、不能再開新活動，既有活動與歷史頁（`join`／`report`／`live`／班級 `current`）照舊渲染；冪等，刪除後可用同內容重建
- 開活動時改軸的 snapshot 與 `POST /topics/:id/copy` 都走「建立或取回」，同內容同軸不再重複建列
- migration 020：`topics.deleted_at`、`topics.axes` 正規化、既有重複列合併（去重先於 index，`activities.topic_id` 與 `topics.copied_from` 重指到保留列）

### Changed

- `GET /api/topics`、`GET /api/classrooms/:id/topics` 皆排除已刪除題目；`POST /api/topics` 仍為 legacy 入口（web 端無呼叫者）
- 契約見 `docs/api-contract.md` §4，schema 見 `docs/architecture.md`

## 2026-11-23 — 教師報告加上學生認真度（`feat/267-engagement`，#267）

### Added

- `student-engagement` profile 與 `submit_student_engagement` 工具（`report-submit-engagement` extension，只裝在這條呼叫用的 registry）：逐生判斷實質發言／回應追問／切題，與思辨力指標分開呼叫，共用同一套呼叫流程、行號查核與重試，各自失敗（流程見 `docs/architecture.md` ReportRunner）
- `TeacherReport.students[].engagement`、`TeacherReport.engagementVisibility`、`StudentReport.engagement`，以及 `PUT /api/activities/:id/engagement-visibility`（形狀見 `docs/api-contract.md` §7）；認真度上線前存下的報告回 `null`
- migration 018：`activities.engagement_to_class`／`engagement_to_student`（預設 0：只有老師的單人報告看得到）
- 報告頁：老師的勾選列、單人認真度面板、群體報告的假名認真度表；學生本人的報告在老師開放時顯示

## 2026-11-23 — 從教室行事曆開始討論（`feat/348-scheduled-discussions`，#348）

### Added

- 老師可以從議題排定討論，再從原事件開始；學生可加入已開始的討論，活動結束後可回事件查看報告。

## 2026-11-23 — 教室行事曆週視圖與編輯（`feat/348-calendar-controls`，#348）

### Added

- 教室行事曆提供月／週視圖。老師可編輯排程並選填結束時間，成員可看見橫跨多天的事件。

### Fixed

- 行事曆 API 的 `PATCH` 在 D1 內套用變更欄位。兩筆同時修改不同欄位的請求會保留各自的更新。

## 2026-11-23 — 教室行事曆接線（`feat/348-calendar-integration`，#348）

### Changed

- 教室行事曆使用 `calendar-events` API 儲存與讀取排程，老師建立或刪除的事件會同步給教室成員。
- 月曆依瀏覽器的時區查詢月份區間，自動讀取所有 cursor pages，跨日事件出現在與排程區間重疊的日期。

## 2026-11-23 — 教室行事曆前端（mock）（`feat/348-classroom-calendar`，#348）

### Added

- 教室內頁新增「行事曆」分頁（`ClassroomCalendar`）：週一起始的月曆、上／下個月與「今天」、點日期列出當天事件；老師可新增（標題、日期、時間、說明）與刪除事件，學生唯讀
- `lib/calendar.ts`：`monthDays`／`eventsByDay`／`dayKey` 純函式，以及暫時的 `mockCalendar`（`localStorage`，每間教室一份）；查詢走 `classroomCalendarOptions`（key `["classroom", id, "calendar"]`），後端端點定案後只需替換 `queryFn` 與兩個 mutation
- i18n：`room_tab_calendar` 與 `calendar_*` 共 13 個 key（zh-TW／en／es）
## 2026-11-23 — topic 可見性收斂為單一定義（`refactor/382-topic-visibility`，#382）

### Added

- `apps/server/src/services/topic-visibility.ts`：`topicScope()` 是 `(owner_id, classroom_id)` 二維狀態機（`(NULL, NULL)`＝system、`(uid, NULL)`＝personal、`(*, cid)`＝classroom）的唯一定義；對外兩個消費形狀——列表查詢走 `topicPoolSql(scopes, subject)`（scope 集合 → SQL fragment ＋ `$named` params）、單列授權走 `topicVisibleTo()`／`copyableTopic()`
- `apps/server/tests/topic-visibility.test.ts`：狀態機 truth table ＋ 防漂移斷言（`topicPoolSql` 選出的列集合必須等於 `topicVisibleTo` 接受的列集合）；`copyableTopic` 的 404 邊界另測

### Changed

- 四個呼叫點改為消費它，不再各自拼 WHERE 或手寫判斷：`GET /topics`（`routes/topics.ts`）、`GET /classrooms/:id/topics`（`routes/classrooms.ts`）、`POST /topics/:id/copy` 的來源檢查（11 行縮為 1 行）、`topicForActivity`（`services/members.ts`）
- 行為零變更：`GET /topics` 的 predicate 由 `classroom_id IS NULL AND (owner_id IS NULL OR owner_id = $uid)` 改寫為等價的兩個 scope 條件 OR；copy 的 403（目標班級非我帶）先於 404（來源不可讀）不變；API 契約、回應形狀、D1 schema 皆未動，既有 `topics.test.ts`／`rest.test.ts`／`chat.test.ts` 零改動即綠
- `docs/architecture.md` §3 新增「topic 可見性」段：定義所在、「呼叫點不得各自重寫 WHERE」的約束，以及 `topicVisibleTo`／`copyableTopic` 兩個 classroom standing 的差異（前者「來源班級＝目標班級」、後者「來源班級是我帶的」）
- 未納入本單：`seed.ts:163` 的 system-pool dedup lookup 仍手寫 `owner_id IS NULL`，屬 #383（dedup index＋upsert＋backfill）範圍

## 2026-11-23 — prompt 整理：送進模型的文字收進 `prompts/`（`refactor/161-prompt-ssot`，#161）

### Changed

- violation 分類與頭像表情的 Clef 指示和 criteria 從 TS 移到 `prompts/violation-classify.md`、`violation-classify-topic.md`、`emotion-classify.md`（第一段 instructions，其後每行 `- choice: criterion`，由 `pi/clef-prompt.ts` 解析；choice 與 `VIOLATION_TYPES`／emotion 一一對應由 `tests/prompts.test.ts` 檢查，解析不會在載入時丟錯）
- web-content 的 untrusted 外框、`report_violation` 的兩句回覆、lookup 與 topic-gen 的輸入（含「Write in X」）改由 `assemble.ts` 產生（`webContentBlock()`、`violationToolReply()`、`lookupInput()`、`topicGenInput()`），不再在 route／extension 手寫
- 只是整理：送給模型的內容逐字不變。#161 規範 §8 中會改變模型行為的兩項（lookup／topic-gen 改用 md 的 `{{lang}}`、btw 指定目標語言）不在此次，需另行驗證後處理
- 與 #161 規範的差異，留給團隊決定：violation 依有無辯題分成兩份（`violation-classify-topic.md` 不符 §2 的 `<角色>.md`），頭像表情不在 §1 的角色清單；三份 Clef md 沒有 §3 的「輸出格式」一節與 `{{lang}}`（Clef 不呼叫工具、只輸出分類）
- `tests/prompts.test.ts` 補上 btw、lookup、topic-gen 的指示、Clef 題目與其餘外框的快照；既有快照不變

## 2026-11-22 — 單人報告加上六項思辨力指標（`feat/255-thinking-indicators`，#255）

### Added

- `student-indicators` profile 與 `submit_student_indicators` 工具（`report-submit-indicators` extension，只裝在這條呼叫用的 registry）：逐生判斷 C1–A2，與論點總結分開呼叫、各自失敗（流程見 `docs/architecture.md` ReportRunner）
- `TeacherReport.students[].indicators`、`StudentReport.indicators`（形狀見 `docs/api-contract.md` §7）；指標上線前存下的報告回 `null`，不變成 `report_failed`

## 2026-11-24 — TS 靜態保證 step 1b L2：tests 層 unsafe type assertion 真清收回（`refactor/293-step1b-tests`，#293）

### Changed

- tests 層 cast 真清：`apps/server/tests/**` 與 `apps/web/src/test/**` 共 229 處 `as` 斷言退役（探針 @ tip `3bfb75c0`：tests 目錄 236→7，殘留 7 處全在 carve-out 的兩個 helpers 檔）；`biome.jsonc` 的 tests 目錄 override 收窄回 `tests/helpers.ts` 兩檔——收回屬實，carve 面僅剩測試工程本質 cast（`runInDurableObject` 官方 pattern、fake fixture builders、jsdom shim、helpers 自身的 `undefined as never`／worker／registry glue）
- reader 家族承接斷言：`apps/server/tests/helpers.ts`（`str`／`optStr`／`num`／`optNum`／`bool`／`field`／`rows`）與 `apps/web/src/test/helpers.ts`（新檔）——`Reflect` 讀取、fail-fast 帶欄名（缺欄或型別不符即擲錯，取代 cast 後靜默 `undefined` 傳染）；`admin.test` 改走 shared zod schema（`AdminUserSchema`／`ClassroomSummarySchema`），斷言從「宣稱合約」升級為「驗證合約」
- 附帶 src 小改動（測試轉換的必要支撐）：`ws/protocol.ts` 新增 server 端 `parseServerMessage`（`ServerMessage` 五個 variant 對應守衛，與 #309 的 web 端同名函式對稱）與 `conversationIdOf`（runtime safe-integer 驗證取代裸 cast）；`activity-live.ts` 空列時 `finishedAt` 回 `null`（`noUncheckedIndexedAccess` 窄化，語意不變）
- 回應 null 契約的斷言在 cast 退役時一度失守（value 隨 cast 一起被丟掉的 value-loss 模式），本層補回：teacher key echo 的 `monthlyQuotaUsd === null`（`PUT /api/settings/keys/openrouter` 的 rekey 與 keyless 兩處）與 personal topic 的 `classroomId === null`；測試轉換一律單次 `.json()` 讀取、按欄取值

## 2026-11-22 — TS 靜態保證 step 1b L1：src 層 unsafe type assertion 清零（`refactor/293-step1b-src`，#293）

### Changed

- src 層 146 處 `as` 斷言清零（全庫探針 476→351 @ tip `f0756802`，其餘 tests 層由 1b-L2 承接；探針隨 tree 旋轉，覆核時以當時 tip 標注）；探針覆核與 spike 分層提案見 issue 註解。主要族群落地：
  - **WS protocol 雙向守衛**（`ws/protocol.ts` 的 `parseClientMessage` 全驗學生端訊框＋`web/src/lib/wsProtocol.ts` 的 `parseServerMessage` shallow 檢查同源 Worker 訊框；`isEntryId`/`entryIdOf` predicate 處理 branded id）
  - **JWT claims 誠實化**（`openPayload` 回 `unknown`、三種 claims 逐欄位驗證後建構、Google JWKs 逐把 field-validate、8 處 `as BufferSource` 為 legacy 直接移除）
  - **dialogue hooks**：`WindowedEntry` 改 `Pick<EntryRecord, …>`，pi 自身的 `Message[]` 型別直接流動（role 窄化取代 cast）；`textOfContent` 取代偽造 `Message`；fake socket 走 `canSend` shape predicate（test 的 plain-object fake 因此存活）
  - **pi/ai seam**：`ai-run.ts` 單一轉換點承接 workers-types 靜態 catalog vs config 模型 id 的型別斷層（`aiRunOf`＋`readChoiceResult`）；`fail()` 參數收斂為 `FailStatus` union（實測 10 個 status 碼）並以 `httpStatusOf` 窄化進 Hono
  - 其餘：`readViolationType` 供 config 驅動的型別窄化、i18n/stance/DOM/THREE 家族 predicate 化、`transcript()` 的 violations 由源頭窄化為 `ViolationType`
- **凍結面與 carve-out**：頂層 `nursery.noUnsafeTypeAssertion: "error"` 落地（實證此 rule 不在 recommended preset 也非 types domain 成員，先前的「凍結」其實無 gate——review 勘誤），gate 面以雙向 probe 驗證（governed src 插入 probe → `pnpm lint` 紅 → 移除回綠）。例外 override 兩組：(1) 五個型別系統 seam 檔案（`ai-run.ts`／`api/http.ts`／`useSubscription.ts`／`voiceInput.ts`／`wsProtocol.ts`）——静態型別與 config 驅動模型 id／同源 typed payload／vendor DOM ctor／fake 環境 glue 的終端橋，欄位級守衛已覆蓋全部業務值，shape 同 #283 `noConsole` 先例；(2) tests 目錄（`apps/server/tests/**`／`apps/web/src/test/**`／`apps/web/dev/**`）——`runInDurableObject` 官方 pattern、fake fixture builders、jsdom shim 等測試工程本質 cast，由 1b-L2 以 reader 家族逐檔真清收回。註：Biome 2.6.8 的 suppression 註解引擎對有效壓制誤報 `suppressions/unused`（#5503 家族，已驗證 suppression 確實有效），故不走 biome-ignore＋ratchet 白名單路線，待上游修復後可回收為 suppression 流

## 2026-11-22 — TS 靜態保證 step 3：suppression ratchet 白名單凍結（`refactor/293-step3-ratchet`，#293）

### Added

- Ratchet test `apps/web/src/test/review/lint-suppressions.test.ts`：walker 掃全 repo lintable 檔，捕捉 `biome-ignore(-all|-start|-end) lint/<group>/<rule>` 並核對 `(file, rule)` 白名單三態斷言（未列新增→紅、白名單 stale→紅、總數/內容逐條相等→綠）——新增抑制 MUST 改白名單；已插兩隻 negative probe 實證（server 測試檔加抑制→紅、移除 ui.tsx 既有抑制→紅）
- 現存 10 條 `biome-ignore`（5 個 web 檔：DialogueView、ProviderKeys、StanceConstellation×3、ui×3、report.$id）固化為初始白名單

## 2026-11-22 — TS 靜態保證 step 2 L3：noNonNullAssertion 全域凍結 error（`refactor/293-non-null-l3-freeze`，#293）

### Changed

- `style.noNonNullAssertion` 從 `off` 直接翻全域 `error`，L1 引入的 src-scoped override 隨之退役（此時全庫探針為零，凍結不帶任何豁免面）——任何新 `!`（含 tests）即 CI 阻斷；已插 probe 實證測試檔會被擋
- #293 step 2 至此全部落地：L1 清 src 84 處、L2 清 tests 185 處、本層凍結——總量 269→0，規則以 error 級永久凍結

## 2026-11-22 — TS 靜態保證 step 2 L2：tests 層 non-null assertion 清零（`refactor/293-non-null-l2-tests`，#293）

### Added

- `apps/server/tests/helpers.ts` 新增 `must<T>(value, what)`：fixture 窄化 helper——`.find()`／`router.pick()`／`one()`／`headers.get()` 這些「期望存在」的站點統一收斂成 guard-throw，取代「expect(x).toBeTruthy() + x!」反模式（expect 驗證不等於窄化），失敗訊息固定為 `fixture missing: <what>`

### Changed

- tests 層 185 處 `!` 清零：103 處為 baseline 冗贊斷言（mock.calls / 陣列 index / destructure 元素）；82 處以顯式窄化取代——server 側以 `must()` 統一（websocket 升級、find fixtures、regex token、rate-limit 回應），web 側以局部 guard（fake socket 的 listeners get-or-create、`sessionStorage.getItem`、entries frame id、`.at(-1)` mock 取樣），`helpers.ts` 的 joinActivity/participantIdOf 升級為回傳非 optional 型別
- 全庫 `style.noNonNullAssertion` 探針歸零（src @ L1、tests @ 本層）；規則仍在 src-scoped error 凍結，L3 移除豁免翻全域

## 2026-11-22 — CI 閘門收斂共用 composite action（`chore/ci-gate-action`）

### Changed

- ci.yml 與 deploy.yml 重複的六個步驟（install / lint / yamllint / config-drift / typecheck / test / build）收斂到 `.github/actions/gate` composite action——兩個 workflow 引用同一份，新增檢查只需改一處；也移除了兩份手抄清單已經出現的順序不一致
- 兩個 workflow 僅保留各自的差異段：ci 的 secret-drift check ＋ dry-run、deploy 的 D1 migrations ＋ deploy；job id `ci` 不變（branch protection required check 綁在此名）

## 2026-11-22 — TS 靜態保證 step 2 L1：src 層 non-null assertion 清零（`refactor/293-non-null-l1-src`，#293）

### Changed

- src 層 84 處 `!` 清零：75 處為 baseline 冗贊斷言（現行 tsconfig 下 typed-array / string index / regex group / 守衛後陣列元素本就非 nullable，`!` 編譯後擦除、移除零行為差，含 StoaField 的 40 處動畫迴圈）；9 處以顯式窄化取代——pi `runtime.conversation()` 回傳 `ConversationHandle | undefined`（undefined＝invocation scope 已結束）改為守衛後靜默跳過寫入，websearch binding 缺失回 `websearch_binding_missing`，DOM root 缺失即 throw，錯誤 frame 與 resume session 兩處改為局部變數關聯窄化
- `biome.jsonc` overrides：src globs（`apps/*/src/**`、`packages/*/src/**`，排除 test 目錄）凍 `style.noNonNullAssertion: error`——新增 src 違規即 CI 阻斷；tests 層豁免為暫時手段，L2（tests 清零）落地後移除
- 探針覆核：issue #293 記錄的 116 處在今日 tip 為全庫 269（src 84、tests 185）——以今日數字為準

## 2026-11-21 — 對話引擎注入辯題（`fix/162-topic-grounding`，#162）

### Fixed

- 蘇格拉底收得到活動的辯題：Chat DO 從 D1 載入 activity 的 topic，`socrates` extension 新增 `topic` section（`topicBlock()` 輸出，與報告 agent 收到的格式一致）；三語 `socrates*.md` 說明 Topic 段的位置，並要求即使辯題是其他語言仍以介面語言回覆
- btw 側欄同樣收得到辯題：`btw` extension 自帶 `topic` section；`btw.md` 指向 Topic 段
- judgment 分類器的 `on_topic` 改以該活動辯題為準（辯題及其延伸的哲學討論）；與辯題無關的哲學話題記為 `other`，無 topic 時退回原本的泛哲學定義

### Notes

- 不改 WS protocol、API 契約與 PiHarness settings；`report_violation` tool description 與分類器文字搬遷留給 #161，socrates prompt 重寫留給 #75

## 2026-11-21 — 群體報告可依老師的軸與軸數產生（`feat/159-report-axes`，#159）

### Added

- `ReportRunner.startReport` 可帶 `axes`：群體報告改依老師的軸與軸數產生（流程見 `docs/architecture.md` ReportRunner）
- `report-submit-axes` extension 與 `submit_class_axes_report` 工具，只裝在這條路徑用的 registry

### Notes

- 沒帶 `axes` 時群體報告與 main 相同（prompt、工具、輸入逐字不變）；目前沒有後端路由傳 `axes`

## 2026-11-21 — glue 層收斂：violation 收斂移到報告層、TTS race 記為已知限制（`refactor/165-glue-decisions`，#165）

### Changed

- `transcript()` 不再對 `app.violation` 做內容去重：抽 `readTranscript(items)` 純函式負責 scan，回傳 transcript 裡全部的 violation entry——用字串拼出來的身份判斷（`${turn}:${type}:${excerpt}`）退場
- `collapseViolations()` 移入報告層（`do/report-runner.ts`，`transcriptOf` 收斂）：同一輪、同類型、同片段仍只呈現一筆且保留先寫入者——報告形狀、分析輸入、老師報告頁的違規切片完全不變（`test/transcript.test.ts` 五條紅線釘住兩側）
- `docs/architecture.md` §12 風險表新增：TTS 跨分頁仲裁的毫秒級 race 定位為已知限制，附重啟條件
- `docs/api-contract.md` §7：載明 violations 的收斂住在報告層

## 2026-11-21 — query key 全面收斂 queryOptions factory＋TanStack lint 上線（`refactor/277-query-options`，#277）

### Added

- `api/queries.ts`：query options registry——18 個 factory（`classroomsOptions`／`topicsOptions`／`classroomTopicsOptions(id)`／`activityOptions`／`teacherActivityOptions`／`activitySlotsOptions`／`reportOptions`／`joinOptions`／`inviteOptions`／teacher keys 三組／`adminUsersOptions`／`authProvidersOptions`／`notificationsOptions`／`devAccountsOptions`／`termHistoryOptions`／`qrOptions`），`queryFn` 走 `api` facade（同 `me.ts` 先例，保 mock 可測性）；per-call 差異（`enabled`／`select`）以 spread 覆寫於呼叫端
- **Lint 上線**：`biome-plugin-tanstack-query`（`@tanstack/eslint-plugin-query` 的 GritQL port，mirror upstream 5.104.1）掛入根 `biome.json` plugins——`recommended-strict` preset 含 `prefer-query-options`；維持「Biome owns formatting and linting」單一工具鏈政策（ESLint 窄域整合留作 fallback）
- Ratchet test `test/review/query-keys.test.ts`：字面 key（`queryKey: [`／`*QueryData([`／`invalidateQueries({ queryKey: [`）僅允許存在於 `api/queries.ts`／`api/me.ts`——plugin partial parity 的絕對保證（已插探針驗證會抓）
- `apps/web/AGENTS.md` deltas：query key 必經 factory 的規範與執法機制

### Changed

- 39 個字面 key 站點（16 keys、14 檔，含 2 處測試 mock）全數改引用 `*Options`／`.queryKey`——行為零變更：key 陣列內容逐一保持原樣（含 `["classrooms"]` 的 7+ 站點、`["activity", id, "teacher"]` 與 slot variant 的差異鍵、`enabled`／`select`／`retry` 等呼叫端覆寫全部保留）
- `QrBlock` 的 QR 查詢收進 registry（單一規則零例外，ratchet 才能寫死）

## 2026-11-21 — parseBody 全面退役與 transport 誠實性收尾（`refactor/268-parsebody-retirement`，#268）

### Added

- `rest.test.ts` parity 測試沿用 #264 基礎（envelope／guard 順序語意不變）；`api.e2e.test.ts` 新增 `createActivitySlots` raw-count 契約釘（transport 不夾持，server 端 `ActivitySlotCreateInputSchema` 為唯一權威）

### Changed

- 15 條非 param 路由全數自 `parseBody` 遷移 `validateJson`（auth login／register／signup／password forgot／reset、join、topics／topics generate、classrooms POST、admin users POST、admin notifications、lookup、tts、dev login、settings/keys/order PUT）——guard／rate limit 語意順序以 `rateLimit`／`guardUser`／`guardAdmin`／`devGuard` middleware 保序；wire shapes 零變更，server 235 條測試全綠
- `http.ts` 刪除 `parseBody`——server 端輸入驗證自此單一 pattern（`zValidator`）；stt 的 multipart form 解析維持手寫（非 body-json、無契約型別需求）
- `httpApi.createActivitySlots` 移除 transport 層靜默 clamp（原 1–6 夾持會掩蓋 UI 送出的超界值；UI 層 `t.live.$id.tsx` 本有 `planned` 夾持，超界改由 server 422 `validation` 誠實拒絕）
- `dev.accounts.tsx`／`join.$code.tsx` `["me"]` 字面 key 改 `meQueryOptions.queryKey` 共 7 處（join.×2、dev.accounts、AppShell 讀寫×3、join.a 的 invalidate）——#243 慣例單點
- `apps/server/AGENTS.md` module map：`parseBody` → `validateJson`／`validateQuery`／guard middlewares

## 2026-11-21 — server 路由 zValidator 遷移，收斂 web 端單一 hc 通道（`refactor/264-zvalidator-transport`，#264）

### Added

- `http.ts`：`validateJson`／`validateQuery`（包 `@hono/zod-validator`，hook 內 `fail(422, "validation")`——envelope 與 `parseBody` 完全一致）；`rateLimit`／`guardUser`／`guardAdmin` middleware——param 路由上按各路由原本的 guard／rate limit 順序保序（匿名無 body 請求仍 401；rate limit 先於驗證執行——壞 body 無法繞過限流，無效 body 亦計入配額，與 `parseBody` 時代一致）
- `app.ts` `onError`：hono 內部 `HTTPException` 補處理——malformed JSON（`Content-Type: json` 但 body 破損）維持 422 `validation` 而非 hono 原生的 400／500
- shared：`TeacherKeyEcho`／`TeacherKeyModelEcho`（PUT keys echo 的契約型別——補齊 `api-contract.md` L286-287 的 `last4?` optional＋`monthlyQuotaUsd`，終結 web 端 inline 型別的漂移）
- 回應構造補型別（`payload: JoinResult`／`InviteJoined`／`ActivityInfo`／echo 等）：hono client 推導的回應型別自此直接滿足 shared 契約，web 端零 cast
- 測試：`rest.test.ts` 二條 parity（malformed JSON → 422 `validation`；匿名無 body 的 param 路由 → 401）；`api.e2e.test.ts` 一條（`activityInfo` optional query 序列化無殘留）

### Changed

- 10 條 param 路由自 `parseBody` 遷移 `zValidator`（invites join、classrooms topics／activities、topics copy、activities slots、GET activities query、teacher-keys 三條 PUT、admin users PATCH）——wire shapes 零變更，server 既有測試零修改全綠（撰寫時 216 條，rebase 後 head 實測 235 條）
- `apps/web/src/api/http.ts`：`raw()` 手寫 fetch 整支移除，所有 method 收斂 `hc<RpcApi>`＋`unwrap`；`Api` interface 的 teacher-key echo 改用 shared 契約型別
- `GET /activities/:id` 的 `participantId` query 改 `validateQuery`（原先手寫 `c.req.query`）
- 非目標（維持 `parseBody`）：不帶 param 的路由（auth login/signup、topics、classrooms POST、dev、notifications 等）——hc 對其 `json` 寬鬆接受，full retirement 另行評估

## 2026-11-21 — 登入頁重設計：dithered colonnade、provider 探測、開放註冊（`split/178-login-page`，#178）

### Added

- Review suggestion 落實：重設 TTL 單一事實——`PASSWORD_RESET_TTL_MINUTES`（shared）由 server `auth.ts` 與 web 忘記密碼文案（`{minutes}` 插值，三語）共同引用，終結「30 分鐘」兩處維護
- 忘記密碼入口：登入模式表單尾「忘記密碼？」連至 `/forgot-password`（#230 交給本單的接線；`login_forgot` 三語）
- `routes/login.tsx` 重寫為 dithered colonnade 版面（`StoaField` 柱廊背景＋`comic-ground` 點陣）：hero 框、回故事頁連結、方形語言切換、登入／註冊模式切換、密碼直顯表單（顯示／隱藏切換掛 `aria-controls`）、邀請碼虛線表單（導向 `/join/$code`）
- OAuth 按鈕按 `GET /auth/providers` 能力探測渲染（該端點即為本單解鎖，#207）：啟用的 google／facebook 渲染為連結，未啟用渲染虛線停用鈕；`api.authProviders()` 回 shared 契約型別 `OAuthProviders`，enabled set 由頁面端推導
- 公告欄（NoticeBar）消費 `GET /notifications`——feed 免登入為 #158 拍板的登入頁用途；fetch 失敗整條不渲染，日後 feed 語義隨 #187 社群化收緊時零改動退化
- `api.signup({ name, email, password, tosAccepted })`：`tosAccepted` 顯式經呼叫鏈傳遞（對齊 `joinByInvite` 慣例），server 端 `tos_required` 閘門保持有效
- 已登入者 guard redirect（`meOf`；admin 無 `next` 參數導 `/admin`，其餘走 `safeNext`）
- i18n 三語新增：`login_guest_hint`、`login_facebook`
- 測試：`routes.test.tsx` 四條 #178 契約（探測渲染＋無 demo／guest 入口、未設定 provider 與 feed 失敗的退化、admin redirect、註冊模式 name+email+password+ToS 閘門與 POST body）；`api.e2e.test.ts` 三條（`authProviders`／`notifications` 契約路徑、`signup` body＋session announce、`email_taken` 錯誤映射）

### Changed

- 依 #204「設計先行、不照 web-next 分支實作」原則適配 main 帳號模型：登入欄 email-only（main 無 identifier／username 契約，`docs/accounts.md` §5）；註冊模式必填 `name`（`SignupInputSchema`）；錯誤映射同時收 `email_taken` 與 `conflict`
- me query 改用 `meQueryOptions`（#243 慣例），登入成功寫回 `meQueryOptions.queryKey`
- 密碼欄改 `label htmlFor`＋`input id` 分離結構（切換鈕不包在 label 內，accessible name 不受污染）

### Removed

- `landing/LandingChrome.tsx`＋`landing.css`（`/login` 為唯一消費者，#177 時保留至此退場）
- demo 教師一鍵登入按鈕與 `login_demo_teacher` i18n key（dev fixture 登入由 `/dev/accounts` 承接）
- web-next 稿的 `useGuestSessionExpired`／guest 逾期通知（main 訪客 `user:null`、無 guest session 機制）與 login 頁 `storage` 監聽（跨 tab 同步職責屬 AppShell `useSessionSync`，#179）

### Fixed

- `raw()` 補上 204 guard：`DELETE /settings/keys/:provider/models/:model` 回 204 空 body，原實作直接 `res.json()` 會拋 SyntaxError（`unwrap` 有 guard、`raw` 漏同步——雙運輸通道的直接代價）；regression test 於 `api.e2e.test.ts`
- 錯誤解包四份複製（`unwrap`／`raw`／`stt`／`tts`）收斂為單一 `raiseApiError`
- `joinAsGuest` 簽名改顯式 `{ name?, tosAccepted }`：原 transport 層硬編 `tosAccepted: true`，server 的 `tos_required` 閘門從此 client 永不觸發；呼叫端（`/join/$code`）改傳真實 checkbox 狀態

## 2026-11-21 — Email 帳號密碼找回（`feat/230-password-reset`，#230）

### Added

- `POST /api/auth/password/forgot`、`POST /api/auth/password/reset`（契約見 [`api-contract.md`](./api-contract.md) §2.2）：無狀態 token（簽章綁定目前 `password_hash` 與 `email`、依用途推導金鑰、30 分鐘），重設成功 `session_version + 1`；錯誤碼 `reset_token_invalid`（三語訊息）
- 三語重設信模板（`mail.ts`，寄件人沿用 `ALERT_FROM_EMAIL`）；寄信走 `waitUntil`，寄送失敗只記 log
- `/forgot-password`、`/reset-password` 頁面（只用既有 `components/ui`；入口已接線 `/login`，#178）
- `tests/password-reset.test.ts`（17 tests：寄信與不寄信的情況、單次使用、雙連結、並行重設、session 失效、過期、竄改、跨用途、密碼或 email 在別處變更、停用、fail-open、限流）＋ `test/password-reset.test.tsx`（5 tests）

### Changed

- Worker 入口（`index.ts`）把 `ExecutionContext` 傳給 Hono，路由可用 `c.executionCtx.waitUntil`（先前入口沒有傳入，`waitUntil` 無法使用）

## 2026-11-21 — speech 仲裁政策抽離：`SpeechArbiter` 與注入式環境（`refactor/165-speech-arbiter`，#165）

### Added

- `lib/speechArbiter.ts`：`SpeechArbiter` 持有 TTS 單通道的全部自家狀態（意圖序、當前播放、跨分頁播報），依賴經 `SpeechEnv` 注入（transport／mute／speakingSource／跨分頁 announce／字數上限）；`defaultSpeechEnv` 為瀏覽器實作，`dispose()` 退訂跨分頁監聽
- `test/speechArbiter.test.ts`（5 tests，全為 ctor fakes、零 global stubbing）：兩個實例互不干擾、意圖優先序、靜音短路、注入式字數上限的句尾截斷、他分頁播報中斷本頁與 `dispose` 退訂

### Changed

- `lib/speech.ts` 退化為 facade：公開簽名（`markIntent`／`stopSpeech`／`speak`／`speakableText` 與兩個 type）不變，模組級可變狀態（`intentAt`／`sequence`／`active`／`BroadcastChannel`）全數移入 `SpeechArbiter` 實例；`test/speech.test.ts` 既有仲裁迴歸測試在新結構下全綠
- 行為零變更：跨分頁仲裁、打斷／跳過／靜音優先序、句尾截斷與 `TTS_MAX_CHARS` 預算皆與前一版一致

## 2026-11-21 — 帳號接線：meOf guards、join 雙軌、登出清殘留（`split/181-account-wiring`，#181）

### Added

- `api/me.ts`：`meOf` 統一 guard 輔助——identity 查詢失敗 `.catch(() => null)` 視為未登入（redirect 取代 error boundary）；九個 guard 路由全數收斂（home／dialogue／settings／t.setup／t.live／admin.users／classrooms×2／report）
- `/join/:code` 帳號／訪客雙軌（#136 帳號模型接線）：登入直入免填名（`POST /join` 不帶 `name`、join 後落地班級頁）；訪客走選擇卡 → 填名＋ToS；`join_as` 帳號卡＋切換帳號；`JoinResult.user` 寫回 `["me"]` 快取並失效班級查詢
- `routes.test.tsx` F01b／F01c（帳號直入不重填名；POST body 不含 `name`）＋ guard 失敗 redirect 測試

### Changed

- `api.joinAsGuest(code, name?)`／`api.joinByInvite(token, { name?, tosAccepted })` 簽名對齊 server（`JoinInputSchema.name` optional；invite 不再送空字串 name）
- 登出清 `socrates_terms`／`socrates_activity` localStorage 殘留（`clearLocalUserState`）
- `/join`（index）改 redirect `/classrooms`（入場改由班級頁的邀請碼欄）

## 2026-11-21 — 殼層重構：side rail、compact 帳號選單、跨 tab session 同步（`split/179-appshell`，#179）

### Added

- `useSessionSync`：focus／visibilitychange 重查 `me`、`storage` 事件跨 tab 同步（`SESSION_SIGNAL_KEY`）——identity 變更 reload、`isAdmin` 變更更新快取並失效班級查詢；announce 段自 #181 提前（`http.ts` 於 login/logout/devLogin 後寫入，前例：#193 自 #183 提前 speech.ts）
- `test/appshell.test.tsx`（9 tests：store、跨 tab 重查、identity reload、admin 權限更新、rail/選單結構、ht-theme、bare route）＋ announce 契約測試（`api.e2e.test.ts`）

### Changed

- AppShell 重構：halftone rail（品牌塊、Home/Classrooms、admin 桿、主題方鈕、頭像）；drawer／帳號 popover 改走共用 `TrapDialog`（W8 收斂，本地 focus-trap 移除）；帳號選單改 compact popover（名稱／設定／登出——語言切換歸設定頁 #184，admin 連結改 rail 桿）；`ht-theme` 內頁效果層接線（`HALFTONE_MATCH` 路由）；`accountSheet` 改 `useSyncExternalStore`；`__root` 返回鈕邊角對齊
- AppShell 的 `useEffect` 全數退場（render-phase 狀態對照＋`useDomEvent`）——#188 gating 表再退一格

## 2026-11-21 — useVoiceInput controller 重構：環境注入、零 global stubbing（`split/166-voice-controller`，#166）

### Added

- `test/voiceInput.test.ts`（16 tests，依賴全為 ctor fakes、零 global stubbing）：unsupported×2、denied／failed 判別、權限彈窗期間按停、start 重入、`onresult` final／interim 累積、`onerror` 四型別、`onend` 自動收尾、fallback 錄音→stt 恰一次、`onstop` 沉默保險、stt 失敗映射、60 秒自動停、`dispose` 清理

### Changed

- `useVoiceInput` 依賴全面注入：抽 `lib/voiceInput.ts` 的 `VoiceInputController`（`VoiceEnv` 注入 getUserMedia／AudioContext／recognition ctor／MediaRecorder／rAF／lang／stt），hook 退化為薄 state adapter；行為零變更（`voice.test.tsx`／`trace.test.ts` 安全網全綠）；死碼 `startedAt` 欄位移除
- review 建議二項：`stop()` 的 1s 保險計時器改為僅在實際停錄時排程、`onstop` 正常觸發即清除（正常 stop 不再殘留 timer，`vi.getTimerCount` 測試釘住）；hook 移除未使用的 `env` 參數（注入縫在 `VoiceInputController` ctor，`defaultVoiceEnv` 為 hook 唯一環境）

## 2026-11-21 — Notifications feed、已讀 watermark 與 admin 公告端點（`feat/239-notifications`，#239）

### Added

- `GET /api/notifications`：免登入公告 feed（#158 拍板——登入頁維護公告用途）；`{items, unread}`，最新在前、上限 30；`unread` 僅登入帳號回傳，未登入一律 `null`
- `POST /api/notifications/seen`：requireUser，per-user watermark（`users.notifications_seen_at`）設為 now；冪等
- `POST /api/admin/notifications`：requireAdmin 撰寫公告（單語內容；`created_by` FK，帳號刪除時 SET NULL——相容 #233）
- Migration `012`：`notifications` 表＋`users.notifications_seen_at` 欄位；已讀採 watermark 而非 per-notification join 表（unread＝`created_at > watermark`，O(1)）

### 決策記錄

- #158 三項拍板（2026-11-21）：成員移除 cascade 改變→#237；root post CASCADE 維持（門留著）；feed 免登入維持——本 PR 實作其第三項的端點面

## 2026-11-21 — SSO 擴充：Facebook 登入與 authProviders 能力探測（`feat/207-sso-providers`，#207）

### Added

- `GET /api/auth/providers` → `{providers}`——能力探測端點（#204 母單項目 1 缺口，解鎖 #178 登入頁按鈕渲染）：回傳依環境變數啟用的 SSO provider 清單，免 session、不讀 DB；`OAUTH_PROVIDERS` 契約型別入 `packages/shared`
- Facebook OAuth（web code flow）：dialog（state＋`scope=email`）→ server-side 換 token → `GET /me?fields=id,name,email`（帶 `appsecret_proof` hardening）；身分一律 `(facebook, id)`，email 為 informational（Meta 無 `email_verified` 信號，不參與身分判定，缺席照常建帳）；access token 用完即棄不落庫；Graph API pin `v27.0`；資料保留查證入 `google-oauth.md` §6.4
- Migration `011_facebook_identity.sql`：`user_identities.provider` 的 google-only CHECK 移除（provider 詞彙由 shared `OAUTH_PROVIDERS` 型別擁有，schema 不再複製同一事實）；既有 identity 列存活、cascade 保留
- `routes/auth.ts` 的 provider dispatch 抽象（`providerRuntime`）：start/callback 由 provider registry 分派，新增 provider＝一個 config reader＋authorize/profile 兩函數

### Changed

- `google-oauth.md` 擴域為「第三方登入（SSO）設定」（§6 Facebook、§7 Apple 退場指向）

### 決策記錄

- **Apple 登入退場**（`accounts.md` §7，2026-11-21）：Sign in with Apple 僅 Apple Developer Program 會員可設定（US$99／年，官方文件查證），且 web 流程要求 primary iOS/macOS App ID；fee waiver 限法人教育機構——日後條件成立可重開

## 2026-11-21 — Capability bit 退役：無 mode 帳號模型落地（`feat/210-capability-retirement`，#210）

### Changed

- 帳號模型無 mode 定稿（[`accounts.md`](./accounts.md) §7）實作落地：**任何登入 user 皆可建班與開活動**，`requireCapability("manage_classes")` 全數改為 `requireUser`（`POST /classrooms`、`POST /topics`、`topics/generate`、`POST /classrooms/:id/topics`、`POST /classrooms/:id/activities`、`POST /topics/:id/copy`、`POST /activities/:id/invites`、`/settings/keys/*`）；擁有權檢查（`classroomAccess` 的 isTeacher）照舊，非 owner 對他人班級仍 403 `forbidden`
- `User`／`AdminUser`／`DevAccount` 形狀移除 `canManageClasses`；`POST /admin/users` 建立帳號不帶能力欄，`PATCH /admin/users/:id` 僅剩 `{disabled}`（停用／復用，一律 bump `session_version`）——admin 的桿子收斂為帳號層：建立＋停用
- 前端最小接線（同 PR vertical slice）：`t.setup`／`t.live`／`settings` guard 改為登入即入；建班/開活動工具對所有登入 user 顯示；admin 頁「開通/收回權限」UI 退場

### Removed

- Migration `010_retire_capability.sql`：`users.can_manage_classes` 與 legacy `users.role` 欄位一併移除——帳號表不再有任何角色字樣，師生關係只存在於班級關係層；錯誤碼 `capability_required`（`ERROR_CODES`／`messages.ts` 三語）退場
- 錯誤碼清理（#221）：`already_streaming`（「舊客戶端」不存在——單一消費者原子部署）與未接線的保留碼 `llm_rate_limited`/`llm_timeout` 刪除——pi-durable 將上游失敗統一 settle 為 `model_error`，另設碼需解析 pi 內部訊息且 retry/backoff 本屬 pi 範疇（拍板記錄：`providers.md` §上游失敗碼）
- i18n 字典清理（#221）：刪除 82 個無消費 keys（三語）——main 與 web-next 皆零引用的舊稿文案（story_scene/hero_/landing_ 等），以及無 mode 定稿取消的段落詞彙（TeacherMode、teacher_plan/account_kind/plan、admin 教師申請 tab、教師建學生帳號的 students_* 舊稿——窗口拍板取代）；拆分單 #178–#188 的預載詞彙（login/admin/settings/community/chat 等）**保留**

## 2026-11-21 — 語音模式收尾：useVoiceInput effect-free、TTS 字數統一（`split/183-voice`，#183）

### Added

- `test/speech.test.ts`：speech 通道仲裁迴歸釘（打斷/跳過/靜音優先序，自 HEAD port）＋ 4000 字預算句尾截斷測試（TDD）

### Changed

- `TTS_MAX_CHARS` 2000→4000（shared 單點：server `TtsInputSchema` 與客戶端 `lib/speech.ts` 同步生效——#193 預留的「一行 diff」）
- `useVoiceInput` effect-free 重構：`useEffect`→`useLayoutEffect`／`useOnUnmount`、抽出 `startMeter`、去 `useCallback`（外部簽名不變；既有 `voice.test.tsx` 安全網全綠）——`useVoiceInput` 的 useEffect 退場（#188 前置之一）

### Fixed

- `docs/api-contract.md`：`/tts`「無 char boundary」漂移（實際一直有 `TtsInputSchema.max` 驗證）→ 明載 `text` ≤4000；輸入邊界總表補 TTS 上限

## 2026-11-21 — 設定頁重構：分類導覽與對話偏好（`split/184-settings`，#184）

### Added

- 設定頁分類導覽：section list（一般／對話體驗／API keys）＋ content panel，`?section=` deep link、`aria-current` 標示目前區
- 對話體驗區（純 client-side，接 #193 的 companion store）：蘇格拉底 3D 模型開關、語音朗讀、音量與聲線偏好
- `test/settings.test.tsx`：section 導覷切換、deep link、companion 接線、keys 區掛載

### Changed

- 設定頁版面由單欄卡片改為 200px 導覷列＋內容 panel；`ProviderKeys`（含 #146 月配額編輯器）原元件移植進 keys 區 re-skin；keys 區標題由元件自帶的 h2 承擔（不重複區標題）、section 導覽按鈕 focus ring 對齊設計系統（`focus-visible` ember）

## 2026-11-21 — Teacher BYOK 額度與警示 email（`feat/146-teacher-byok-quota`）

### Added

- 每個 teacher key provider 可設**每月額度（USD）**；設定頁 row 顯示本月累計 cost 與 tokens（`GET /api/settings/keys` 新增 `monthlyQuotaUsd`/`monthCostUsd`/`monthTokens`；`PUT` 免重貼 key 可改額度，#146）
- `usage` extension（pi `afterResponse` hook）記帳每個老師鏈 response 的 tokens 與 cost（pi `Usage.cost.total`：billed 優先、否則 catalog 估計；不存對話內容）；Chat DO、ReportRunner、topic-gen 三個 teacher 流程都已掛上
- 額度水位 60/80/100% **inline 檢測**（LiteLLM/Portkey 同款，無 cron）：以 `teacher_quota_alerts` PK 原子去重，同月同水位只寄一次，UTC 月曆跨月重置；寄送失敗自動重臂
- 佔位帶 60s claim lease（`claimed_at`/`sent_at`）：crash 產生的孤兒 pending 佔位會在 TTL 過期後被下一輪水位檢查偷走重寄，不再靜默漏水位
- email 走 Workers `send_email` binding（`ALERT_FROM_EMAIL`＝zone 位址、`ADMIN_ALERT_EMAIL`）；binding 缺失時 log-only fail-open。老師以其 lang 收信（zh/en/es），管理員收 zh 副本
## 2026-11-20 — 單人報告六角圖（前端呈現，`feat/78-thinking-hexagon`，#78）

### Added

- `ThinkingHexagon`：單人報告（老師的單人分頁與學生本人頁）在論點總結上方多一張思辨表現圖。六條軸對應 spec 的六項思辨力目標（C1／C2／S1／S2／A1／A2），每項三級：未觀察到／部分／達成，不是分數；圖右側逐項列出名稱、等級與達成判準
- 軸數跟著資料走（至少 3 項）；不認得的代號直接顯示代號
- 三語 `thinking_*` 字串；`test/thinkingHexagon.test.tsx`

### Notes

- **資料是示意的**：後端的單人分析目前沒有這六項評估。`lib/thinking.ts` 的 `sampleThinking` 以 pseudonym 產生固定的示意等級，畫面上有「示意資料」說明；後端接上後把 `report.$id.tsx` 的資料來源換掉並拿掉 `sample` 即可。預期形狀見 `docs/api-contract.md` §7
- 後端與既有契約零變動；roadmap 的 #78 保留，等分析接上才算完成

## 2026-11-20 — 群體報告立場星圖（`feat/79-stance-constellation`，#79）

### Added

- `StanceConstellation`：老師的群體報告在「立場分佈」文字清單上方多一張立場星圖。每個點是一位學生（顯示假名），座標來自 `classReport.axes[].positions[].at`；勾 0–3 條軸做維度漸展（中間點 → 一條線 → 平面 → 立體），第 4 條會換掉最早勾的那條；立體時可拖曳或用方向鍵旋轉，可重設視角
- 分群：`lib/stance.ts` 的階層式分群（Ward，依 #58 決議）。「自動」在兩群重心距離超過門檻時停止合併，最多 5 群、且不超過人數的一半；老師可改成指定 2–4 群或不分群。圖下方列出各群成員與各軸平均落點
- 沒談到某條軸的學生：放在該軸中間、畫成空心點、不納入分群，圖下有說明；在所選軸上都有表態的學生不到 3 位時不分群並說明原因
- 三語 `stance_*` 字串；分群配色 token `--color-stance-1…5`（淺色／深色各一組），分群同時用形狀區分
- `test/stance.test.ts`（落點合併、layout 補間、投影、分群）與 `test/stanceConstellation.test.tsx`（維度漸展、分群、選點）

### Notes

- 以 SVG 加自寫投影實作，不走 three.js：點數是班級人數等級，SVG 讓 theme token、深色模式與 jsdom 測試都直接可用，也不需要 `useEffect`；動畫走 `createFrameLoop`，尊重 `prefers-reduced-motion`
- values-constellation-3d 的軌跡未移植：報告只有最終落點，沒有逐輪資料
- 後端與 `docs/api-contract.md` §7 的形狀零變動

## 2026-11-20 — 報告與蘇格拉底語言修正（`fix/report-and-socrates-language`）

### Fixed

- 蘇格拉底用學生的語言回答：原本只有一份中文 prompt、沒有指定回答語言，英文學生收到中文（glm-5.3-flash 實測 0/3）。改為中／英／西各一份 prompt（`socrates.md`／`socrates.en.md`／`socrates.es.md`），依學生連線時帶的 `?lang=` 挑選
- 單人報告改用老師的語言（原為各學生自己的語言；老師同時讀單人與群體報告）
- 單人報告引用的 turns 須是學生說過的行號，否則視同格式錯誤重試
- 群體報告落點：模型改給靠哪一端（left／middle／right）與堅定程度 1–5，`end`／`at` 由 server 換算（原本 glm-5.3-flash 把堅定程度寫成落點數字、把 high 讀成「支持題目的行動」，整班放反）

### Changed

- 報告 prompt 依 #161 整理：輸出格式從 `profiles.ts` 移進 `student-report.md`／`class-report.md`，刪去從未被讀取的 user template，語言佔位符改為 `{{lang}}`，輸入外框集中於 `prompts/assemble.ts`；送給模型的內容逐字不變，`prompts.test.ts` 以 snapshot 固定

## 2026-11-20 — LLM 失敗不再回傳假內容（`fix/160-no-canned-llm-content`，#160）

### Fixed

- `POST /api/topics/generate`、`POST /api/lookup`：沒有 `AI` binding 或 pipeline 失敗（lookup 含模型回空白）時回 502 `llm_unavailable`，不再回固定的假題目／假說明（前端原本分不出真假）；固定內容只在 `LLM_PROVIDER=mock` 回傳

## 2026-11-19 — 對話視圖重構：companion 小窗、ChatLayout、btw panel 接線（`split/180-dialogue`，#180）

### Added

- companion 場景層：`SocratesCompanion`（對話頁角落小窗，可拖曳、可關閉、主題切換墨色）、`StoaField`／`DotField` canvas、`lib/companion.ts`、`test/companion.test.tsx`
- 模組級 TTS 單通道 `lib/speech.ts`（跨 tab 仲裁；自 #183 語音單提前，`api.tts` 簽名相容）；`TTS_MAX_CHARS = 2000` 常數入 `packages/shared`（4000 統一待 #183 與後端）

### Changed

- 對話視圖改用 `ChatLayout`（sidebar overlay）；btw panel 接線進對話視圖，走既有 `/agents` WS、零協議變動；`useDialogue`／`useBtw`／`useSelectionPopover` 重構；`routes/dialogue.tsx` 橋接新 props（`threadId`／`userId`／`subtitle`）

### Removed

- `SocratesStage.tsx`（HEAD 終態，由 companion 小窗取代）

## 2026-11-19 — Landing 捲動故事頁（sprite sheet，取代 Lottie）（`split/177-landing`，#177）

### Changed

- `/` 改為捲動驅動漫畫故事頁：47 張 WebP sprite sheet 於 `<canvas>` 播放（視差、人群氣球、眼睛虹彩切換），rAF 走 `createFrameLoop`，尊重 `prefers-reduced-motion`；資產由 repo 外產出（Blender＋Pillow），更換時 bump `ASSET_VERSION`

### Removed

- `lottie-web` 依賴、`src/landing/` 故事實作（`LandAnimation`／`StorySection`／`story`／`useStoryTour`／`lottie.d.ts`）與 `public/landing/*.json`；`LandingChrome` 與 `landing.css` 保留至登入頁單（#178）退場

## 2026-11-19 — 內頁基礎層：視覺系統與 effect-free 架構（`split/176-base`，#176）

### Added

- 內頁視覺系統：`index.css` 的 `@theme`/halftone 變數與效果層
- `components/ui.tsx` primitives 重構：TrapDialog 收斂（ref-counted inert）、focus-trap 基準（`getClientRects` 濾器）、dialog title id 改 `useId()`
- effect-free 共用層：`hooks/useSubscription.ts`（`useSyncExternalStore`）、`lib/frameLoop.ts`（module-scope 共用 rAF loop）、`lib/motion.ts`
- i18n 全量字典（三語；併回 main 專用 key 維持拆分期間 t.setup/live 面板可用）

## 2026-11-17 — 各模式 thinkingLevel 依 #122 實測調整（`feat/122-thinking-levels`）

### Changed

- `PROFILES.socrates.thinkingLevel` 由 `"high"` 改為 `"low"`：#122 實測 high 只多 0.25 分，TTFT p50 卻從 4.5 秒拉長到 11.8 秒（實測結果見 #144 的 `providers.md` §8）
- BTW 不再沿用 root 的 level：`forkBtw` 在 fork 的 agent change 設 `BTW_THINKING_LEVEL`（`"high"`）
- lookup、topic-gen、student-report、class-report 維持 `"high"`
- 只影響新建立的 root conversation：已存在的 Chat DO 在 root 建立時寫入的 `"high"` 不會被改寫

## 2026-11-17 — code review 修復（`136-account-classroom-model`）

### Fixed

- **成員 display_name 優先**（#142 review W1）：訪客搶先以成員姓名入活動後，成員本人 join 原被 UNIQUE(`activity_id`, `display_name`) 擋成 409 `name_taken`；`ensureParticipant` 現在把 account-less 訪客列改名（`原名（訪客）`，再撞則 `（訪客 2）`…）讓成員取名原名
- 已綁帳號 participant 間的撞名改為新參與者加後綴（`原名 2`、`原名 3`…）而非 409；邀請連結加入的 `guest`（已綁 `user_id`）在帳號入班後由 `ensureParticipant` 升級 `kind` 為 `member`
- **slot 名稱撞名回 409 而非 500**（W2）：`POST /api/activities/:id/slots` 建名前先查活動內既有 display_name 跳號（`測試 1`、`測試 3`…）；併發撞 UNIQUE 時經 `uniqueViolationColumns` 轉 409 `name_taken`
- **slot 上限改為 batch 內原子護欄**（W3）：每條 INSERT 以 `WHERE (SELECT COUNT(*) …) < ACTIVITY_SLOT_MAX - i` 條件插入（D1 batch 同一交易，COUNT 含前面已插入列），併發兩次 POST 不再可能超過上限；未足額建立回 409 `conflict`
- ReportRunner 的 pseudonym HMAC secret 改用 `secretOf()`（AUTH_SECRET 缺失即 fail-fast，原 `?? ""` 會靜默退化為固定排序）

### Changed

- Docs：`api-contract.md` §2.1 明寫 `GET /activities/:id` 的 auto-join 寫入副作用、成員 display_name 優先規則與 `guest`→`member` 升級；測試：`invite.test.ts`（搶名回收、同名著被後綴、kind 升級）、`test-mode.test.ts`（slot 跳號）

## 2026-11-16 — #135 班級、活動、議題解耦（`136-account-classroom-model`）

### Added

- Schema `006_topic_classroom.sql`：`topics.classroom_id`（`NULL` = 系統題／個人題，`ON DELETE CASCADE` 隨班級）、`topics.copied_from`（`ON DELETE SET NULL`）、`topics_classroom` index
- `GET/POST /api/classrooms/:id/topics`（#135）：該班議題集；讀取需班級成員，寫入需該班 owner＋`canManageClasses`
- `POST /api/topics/:id/copy` `{classroomId}`：snapshot 成新 id 並歸入目標班級（`copied_from` 記來源）；改任一邊不影響另一邊
- `TopicSchema` 新增 `classroomId`；`TopicDraftSchema`／`TopicDraft` 供 `POST /api/topics/generate` 的未落庫候選（不含 `classroomId`）
- `/t/setup` 改成三步（建教室 → 議題集 → 開活動）；教室頁新增議題集（新增／AI 生成／複製既有）與「開新活動」區塊；`apps/web/src/components/ClassroomTopics.tsx` 為兩頁共用元件

### Changed

- **`POST /api/classrooms` 只建班級**：body 由 `{name, topicId}` 改為 `{name}`，回應由 `{classroomId, code, url, activityId, mode}` 改為 `{classroomId, code, url}`（`ClassroomCreated`）；活動建立移到 `POST /api/classrooms/:id/activities`，其回應獨立為 `ActivityStarted`。空班級（無議題、無活動）是合法狀態，`current` 為 `null`、邀請碼 404 `join_code_invalid`
- `GET /api/topics` 只回 `classroom_id IS NULL` 的系統題與自己的個人題——班級議題集不再混進個人題池；`POST /api/topics` 保留為個人題 legacy 入口
- `POST /api/classrooms/:id/activities` 驗證 `topicId` 屬於該班或為系統題／自己的個人題（其他班級的議題 → 404）
- `current` 語意明文化：指標為「最近一次 `live` 活動」（`test` 不寫入、結束不清除，`current.finished` 區分）；文件見 `api-contract.md` §4
- `activities.topic_id` 的 FK 維持 001 的預設動作：SQLite 的 `NO ACTION`（非 deferrable）與 `ON DELETE RESTRICT` 在本 schema 行為相同，且 topic 刪除不在本批範圍，因此不做 table rebuild
- 測試：`apps/server/tests/topics.test.ts`（空班級、議題集歸屬、權限、`current` 與 `test` 互斥、複製為獨立副本、系統題可用）；既有測試改走 `tests/helpers.ts` 的 `classroomWithActivity`／`startActivity`
- Docs：`api-contract.md` §1.1、§4（改寫）；`feature.md`、`frontend.md`、`architecture.md`（migration 清單）

## 2026-11-16 — #134 教師用測試模式（`136-account-classroom-model`）

### Added

- Schema `005_activity_mode.sql`：`activities.mode`（`live` | `test`，預設 `live`）
- `POST /api/classrooms/:id/activities` 接受 `{topicId, mode?}`：`live` 照舊更新 `classrooms.current_activity_id`，**`test` 不更新**——班級邀請碼、`GET /classrooms` 的 `current` 與首頁都不會看到測試活動
- `GET/POST /api/activities/:id/slots`（老師、該班 owner、僅 `test` 活動）：建立 1–6 個 `kind = 'teacher'`、`user_id` = 老師的 participant slot，伺服器依 `Accept-Language` 命名（`測試 1`／`Test 1`／`Prueba 1`）；回傳 `{activityId, mode, maxSlots, slots: [{id, name, rounds, lastUtterance}]}`，rounds 由 Chat DO transcript 即時彙總。總數上限 6（`ACTIVITY_SLOT_MAX`），超出 409 `conflict`
- `GET /api/activities/:id?participantId=`：老師可指定自己的 test slot，取得 WS thread 名的後半段（非本人 slot → 403）
- 教室頁「換一個主題」新增測試模式勾選（建完直接進 `/t/live/:id`）；`/t/live/:id` 對 `test` 活動渲染 slot 列表、建立數量選擇（含「建立後共 N 份學生分析」成本提示）與每個 slot 的獨立對話視窗；`/dialogue` 接受 `slot` search param
- 錯誤字串 `live_*`／`classroom_mode_*`（zh-TW／en／es）
- 測試：`apps/server/tests/test-mode.test.ts`（test 活動不進 `current`、學生／訪客 403、invite 409、slot 上限與權限、同一帳號 3 條互不干擾的 thread、結束後報告 3 位 pseudonym 且不影響 `live` 的 `current`）

### Changed

- `activityAccess` 對 `mode = 'test'` 的活動只放行該班 owner：`GET /activities/:id`、`/report`、`/slots`、`/invites`、WS 升級全部在源頭擋下（其他人 403／close 1008）
- `POST /api/activities/:id/invites` 對 `test` 活動回 409 `conflict`（測試活動沒有對外邀請入口）
- `ActivityInfo` 新增 `mode`；`ClassroomCreated` 新增 `mode`；`ActivityStartInputSchema` 新增 `mode`（預設 `live`）
- `apps/server/src/seed.ts` 的既有活動走 `mode` 預設值 `live`，fixture 不變
- Docs：`api-contract.md` §1.1、§2.1、§3、§4、§6（改寫）、§7、§12；`feature.md`、`frontend.md`、`architecture.md`（migration 清單）

## 2026-11-16 — #133 活動邀請連結與無帳號訪客（`136-account-classroom-model`）

### Added

- Schema `004_activity_invites.sql`：`activity_invites`（`token` PK、`activity_id`、`created_by`、`created_at`、`expires_at` nullable、`revoked_at`）；token 為 32 hex（128 bits），每個活動只有一條有效邀請
- `POST /api/activities/:id/invites`（老師／該班 owner）→ `ActivityInvite`；`GET /api/invites/:token` → `InviteInfo`（活動已結束仍回 200，前端顯示結束）；`POST /api/invites/:token/join` → `InviteJoined`（`apps/server/src/routes/invites.ts`）
- 獨立 cookie `socrates_participant`（`HttpOnly`、`SameSite=Lax`、7 天；簽章只帶 `aid`／`pid`／`exp`）與 `lookupParticipant`（`apps/server/src/auth.ts`）——**不覆寫 `socrates_session`**
- `/join/a/$token` 入場頁（`apps/web/src/routes/join.a.$token.tsx`）：活動預覽、姓名＋ToS、結束狀態；教室頁新增「活動邀請」卡（`QrBlock` 產生 QR，無新增圖片端點）
- 錯誤碼 `invite_invalid`／`invite_revoked`／`invite_expired`（404／410／410；`messages.ts` 三語同步）
- 測試：`apps/server/tests/invite.test.ts`（邀請穩定性、訪客不建 `users`／`members`、session 不被覆寫、thread slot 擁有權、撤回／過期、活動結束、pseudonym 序號）

### Changed

- **匿名加入不再建 guest user**（`POST /join`）：未登入者取得 `kind = 'guest'` participant 與 `socrates_participant` cookie，`users`／`members` 不新增列；回傳改為 `{user, activityId, participantId, kind}`（`JoinResult`）。已登入者仍走名冊（`kind = 'member'`）
- `GET /api/activities/:id` 接受 participant cookie（訪客只讀自己的 participant）；`GET /api/activities/:id/report` 對訪客一律 403——訪客事後回看報告不在本輪範圍
- WS 授權（`do/chat.ts`、`ws/sockets.ts`）：`SocketIdentity` 改為 `{userId: string | null, participantId, version: number | null}`；`authorize` 同時接受兩顆 cookie，`submit` 的擁有者規則改為「該 participant slot 屬於這條連線」（`user_id` 本人或無帳號訪客的 participant cookie）；reverify／每則 message 的重驗對訪客改讀 participant
- **pseudonym 序號改由 HMAC 決定**（`pseudonymRanks`）：以 `HMAC(AUTH_SECRET, activityId:participantId)` 排序後配 1..n，不再等於報到順序；既有 pseudonym 不變
- `pseudonym 序列依 joined_at` 的舊敘述同步為 HMAC 規則（`api-contract.md` §7）
- `POST /api/auth/register` 不變（帳號註冊仍建 member 與 participant）；`activity_participants` 的 `guest` kind 自本輪開始生產
- Docs：`api-contract.md` §1（cookie）、§1.1 授權矩陣、§2、§2.1、§3、§3.1（新）、§5.1、§7、§10、§12；`feature.md`、`architecture.md`（資料表清單）

## 2026-11-16 — #132 activity participant 成為對話與報告的母體（`136-account-classroom-model`）

### Added

- Schema `003_activity_participants.sql`：`activity_participants`（PK `activity_id` + `id`；`user_id` nullable 且 `ON DELETE SET NULL`、`kind`＝`member`／`guest`／`teacher`、`display_name`、`tos_accepted_at`、`joined_at`；UNIQUE(`activity_id`, `display_name`)）
- Backfill：既有活動以 `members` 建 `kind = 'member'` participant，participant id 即 `user_id`——既有 Chat DO thread（`{activityId}:{userId}`）與既有報告的鍵因此原樣續用
- `services/members.ts`：`participantOf`／`ensureParticipant`／`requireActivityAccess`（回傳呼叫者在該活動的 participant）
- 測試：`apps/server/tests/migrations.test.ts`（backfill 對映、帳號刪除後 participant 與 pseudonym 存活）

### Changed

- **thread name 協定**：`{activityId}:{userId}` → `{activityId}:{participantId}`（`do/chat.ts`：`authorize`／`reverify`／submit 的擁有者比對改讀 participant 的 `user_id`；`ChatSockets` 的 `CanSubmit` 可為 async，每次 submit 重驗）；`docs/api-contract.md` §5.1 與 `apps/server/tests/chat.test.ts` 同步——這是刻意的協定變更
- **報告母體**：`do/report-runner.ts` 改以 `activity_participants` 為母體，且只納入真有對話（transcript 有發言）的參與者——沒進活動的成員、進了活動但一句沒說的參與者都不再拿到空分析（本人報告頁 404）；pseudonym 序列與 `student_reports` key 均以 participant id 為準
- `pseudonyms`：`student_id` → `participant_id`，移除對 `users` 的 FK（改指 participant；訪客消失或帳號刪除都不斷鏈）
- `TeacherReport.students[].studentId` → `participantId`，並新增 `participantName`（`StudentReport` 亦有）：老師的個別頁以真實名稱列人（pseudonym 作為副標），學生自己的報告頁改顯示本人名稱（pseudonym 對學生無定位用途）；`StudentReportEntrySchema.participantName` 為 optional，舊 stored report 回退到 pseudonym
- `ActivityInfo` 新增 `participantId`：`GET /api/activities/:id` 回傳呼叫者在該活動的 participant（活動進行中且是班級成員時必要則建立）；web 的對話頁等它 resolve 後才掛載 WS
- `POST /api/join`、`POST /api/auth/register` 一併寫入 participant（活動進行中才寫）
- Docs：`api-contract.md` §1.1、§2.1（新）、§3、§5.1、§6、§7；`architecture.md`／`feature.md` 的資料表清單

## 2026-11-16 — #131 能力模型取代 role（`136-account-classroom-model`）

### Added

- Schema `002_capabilities.sql`：`users.can_manage_classes`（由 `role = 'teacher'` backfill）、`is_admin`、`disabled_at`、`session_version`
- `GET/POST /api/admin/users`、`PATCH /api/admin/users/:id`（`apps/server/src/routes/admin.ts`）：列表、建立帳號、切換 `canManageClasses`、停用／復用；`is_admin` 只能由 seed 建立
- `/admin/users` 管理頁（`apps/web/src/routes/admin.users.tsx`）與帳號面板的 admin 入口
- 測試：`apps/server/tests/admin.test.ts`（能力即時生效、停用即斷 session、雙重身分、建立帳號、自我停用防呆、`isAdmin` 不可提權）；`chat.test.ts` 新增停用帳號的 WS 拒絕案例

### Changed

- `UserSchema`：`role` → `canManageClasses` / `isAdmin`（`packages/shared`）；web 的 `.role` 讀取全部改為能力判斷（`AppShell`、`home`、`classrooms.index`、`report.$id`、`dialogue`、`settings`、`t.live.$id`、`t.setup`）
- Token 只帶 `uid`／`ver`／`exp`：`requireUser` 的人民讀取改到 middleware（每次帶 session 的請求一次 `SELECT`），能力與停用狀態以 DB 為真相
- `requireTeacher` → `requireCapability(c, "manage_classes")`；`topics`、`teacher_keys`、`POST /classrooms`、`POST /classrooms/:id/activities` 同步換閘
- `GET /classrooms` 改為 owned **UNION** joined：同一帳號可同時是 A 班老師、B 班學生
- `POST /join` 移除 `only_student`：任何已登入身分都可加入班級成為學生（含 `canManageClasses`）
- WS：`do/chat.ts` 的 `reverify` 併入 `disabled_at` 與 `session_version`；另加每則 message 的帳號狀態重驗——停用後連線上的下一個 frame 即 1008 關閉，重連亦被拒
- 錯誤碼：移除 `only_student`，新增 `account_disabled`、`capability_required`（`messages.ts` 三語同步）
- Seed fixture：帳號改帶 `canManageClasses`／`isAdmin`（admin 兩個都有）；`DevAccount` 以能力取代 `role`
- 部署後既有 session 失效一次（舊 token 無 `ver` claim → `session_version` 不符），使用者需重新登入；此後能力／停用變更皆即時生效
- `POST /api/dev/login` 修正 fixture 的 `is_admin` 漂移：舊 seed 建的 row 在 migration 002 後 `is_admin` 仍是 0（migration 只 backfill `can_manage_classes`），管理員一鍵登入會看到 `/admin/users` 被導回 `/classrooms`
- Docs：`api-contract.md` §1（token／每請求 D1 read）、§1.1 授權矩陣（能力欄）、§2 `User`、§3 入場、§4 `GET /classrooms` scope、§5.1 WS 重驗、§9.1 管理員端點、§10 錯誤碼、§11.1

## 2026-11-15 — #130 review fixture 與 dev 操作台（`136-account-classroom-model`）

### Added

- `apps/server/src/seed.ts` 改為固定 fixture：1 管理員、2 老師（陳老師同時是「高二哲學選修 A」的成員）、5 學生；固定 id／名稱／共用密碼 `demo-demo`；3 個系統題、2 間教室（一班 3 位成員、一班空）各含進行中活動；不含任何 transcript
- `GET /api/dev/accounts`、`POST /api/dev/login`（`apps/server/src/routes/dev.ts`）與網頁 `/dev/accounts`：一鍵以 fixture 身分發 session，免密碼
- `ENVIRONMENT` text binding（`cf dev` = `dev`、build/deploy = `production`）：`/dev/*` 與 `/api/dev/*` 在非 dev 環境一律 404

### Changed

- `POST /api/dev/seed` 也受 `ENVIRONMENT=dev` 閘門；回應不再帶隨機老師密碼（fixture 密碼固定）
- `seedDemo` → `seedFixture`（測試同步）；seed 以 id／email／教室名稱冪等 upsert，重跑不改 id
- 測試：新增 `apps/server/tests/dev.test.ts`（fixture 冪等、帳號清單、免密碼登入、非 dev 404）、`helpers.callWith` 可換 env 呼叫 Worker
- Docs：README quickstart、`development.md`（fixture／`ENVIRONMENT`）、`api-contract.md` §11.1

## 2026-11-14 — BTW side session（#121，`feat/121-btw-side-chat`）

### Added

- `btw` extension＋`prompts/btw.md`：副視窗 LLM——可直接解釋定義、思想實驗設定與各方立場，但不替學生下結論、不代寫論證；不帶 tool（與 websearch 分離）
- WS `btw` op：從 root 最新 entry 做 pi fork，該連線改綁 side session；side session 的 entries 不進 root context 與報告（`api-contract.md` §5.4）
- 錯誤 code `NothingToFork`、`UnknownSession`
- 前端「順帶一問」：對話頁頂欄按鈕／輸入框 `/btw 問題` 開 `BtwPanel` 右側欄（與查詢面板互斥）；`useBtw` 另開 WS 綁 side session，只顯示 fork 點之後的 entries，回答以 Markdown 呈現；「新話題」重新 fork；session 存 sessionStorage，重整後接回（失效則自動重開）；三語 i18n

### Changed

- Chat DO `settings.extensions` 改為 getter：已安裝且非 btw 的 extensions（root 行為不變）
- routeSubmit 的 model 快取改 per session；`llm_unavailable` 廣播只送綁定該 session 的連線
## 2026-11-14 — SSO 登入：Email 自行註冊＋Google（#124，`feat/124-sso-login`）

### Added

- `POST /api/auth/signup`：不需邀請碼的 email＋密碼註冊，建獨立帳號（不屬於任何教室、無能力；加入班級後即一般學生）
- Google 登入：`GET /api/auth/oauth/:provider/start`／`callback`（OIDC authorization code＋PKCE S256＋state＋nonce；ID token 以 JWKS 驗簽並驗 `iss`／`aud`／`exp`／`nonce`／`email_verified`）；`src/oauth.ts` 為 provider 共用流程，日後加 provider 只需新增 adapter
- Migration `007_user_identities.sql`：第三方登入身分表（`user_identities`，PK (`provider`, `provider_user_id`)，隨帳號 cascade 刪除）
- 錯誤碼 `oauth_unavailable`／`oauth_state_invalid`／`oauth_email_unverified`／`oauth_failed`（三語）；binding `GOOGLE_CLIENT_ID`（text）／`GOOGLE_CLIENT_SECRET`（secret，留空＝停用）
- 錯誤碼 `email_taken`（三語）：`POST /auth/signup` 信箱重複回 409 `email_taken`，取代語意模糊的 `conflict`；邀請碼註冊 `POST /auth/register` 維持 `conflict` 不變
- `assets.runWorkerFirst: ["/api/*", "/health"]`：SPA `notFoundHandling` 會把瀏覽器 navigation（`Sec-Fetch-Mode: navigate`）直接回 `index.html`，導致整頁跳轉的 `/api/auth/oauth/*` 永遠到不了 Worker
- 新增 `google-oauth.md`（現更名為 [`oauth.md`](./oauth.md)；建立用戶端、本機／正式設定、secret 輪替、常見錯誤）；`.env.example` 補 `GOOGLE_CLIENT_ID`／`GOOGLE_CLIENT_SECRET`
- 測試：`tests/auth-sso.test.ts`（signup、OAuth 成功／state 竄改／簽章偽造／aud・iss・exp・nonce・未驗證 email）、`tests/migrations.test.ts`（user_identities 唯一性與 cascade）

## 2026-11-09 — routing/ 更名 gateway/（`experiment/web-next`）

### Changed

- `apps/server/src/routing/` → `apps/server/src/gateway/`——與業界用語對齊（LLM Gateway／Model Router：LiteLLM、Portkey、Cloudflare AI Gateway 皆稱 gateway），並與 URL routing（Hono/TanStack routes）劃清界線；`routing-schema.ts` → `gateway-schema.ts`、`RoutingLedger` → `GatewayLedger`、`routingConfig` → `gatewayConfig`、`tests/routing.test.ts` → `tests/gateway.test.ts`；docs 對應更新（architecture §5、feature、pi、providers、api-contract、AGENTS.md）；CI/deploy config-drift 路徑跟隨

## 2026-11-09 — 第三波深度審查修復（8 blocking＋MINOR 批次，`experiment/web-next`）

### Fixed

- **dgx 死腿**：Router.chain 先解析 def 級 model 再過 canServe（原 priority-1 免費主力被 `getModel("dgx-spark", "")` 永遠過濾）；DGX_BASE_URL 回歸測試
- **inFlight 洩漏**：routeSubmit submit 包 try/catch → settle＋rethrow（ConversationBusy 常態路徑原每次洩一格）；abort 結算 ok（學生中斷不助攻 cooldown）
- **hibernate 授權**：reattach() 恢復 #authorized（evict 後第一個 frame 原被 1008）；跨 evict 重用測試
- **input 邊界**：WS submit 走 DialogueInputSchema（contract §1 的 2000 字上限原是死碼）；空字串/超長測試
- **fetch_content 收斂（B 定案）**：只准本對話 web_search 結果 URL（store.isSearchHit）——匿名代理與二階 prompt-injection 面收斂；isPrivateIp 補真 IPv6 解析（mapped/fe80::/10 全段/CGNAT/240.0.0.0/4）＋bypass 語料庫測試
- **register ToS**：RegisterInputSchema 加 tosAccepted＋members insert 前閘（原公開端點偽造同意存證）
- **activity_finished 實裝**：routeSubmit 檢查 finished_at（原死碼——結束後對話繼續燒 LLM 且不進報告）
- dgx provider 定義對齊 team lead 的 pi config（model GLM-5.3-Flash、reasoning、compat thinkingFormat: openai 進 YAML，registerDgx 讀定義不再 hardcode）

### Changed

- WS error frame：pi 錯誤名作 code；內部錯誤只回 generic 訊息（不洩 D1/secret 細節）
- YAML schema strict（未知鍵即敗）；openai-completions MUST 帶 baseUrl/baseUrlEnv；死鍵 params 移除
- teacherLegs SQL 收斂 credentials.ts（原三份 byte 相同複本）；TeacherKeyStatus 進 shared（server/web/contract 三份手抄收斂）
- buildModels：mock 只認 LLM_PROVIDER=mock（缺 AI binding 原靜默 fallback faux——生產 misconfig 會演假對話，現 fail-fast）
- runProfile：完成即 ok（退化空輸出不再計入 provider 失敗）；ipHits 真正強制上限；register/join 區分 email vs name 違規
- Rate limit stopgap：lookup 20/min、topics-generate 10/min、stt 20/min、tts 30/min（#103 前的過渡）
- Report alarm watchdog：alarmTimeoutMs 5 分鐘（generate 卡死原永遠 pending）
- settings remove/move 錯誤處理（帳單活躍資源不再靜默失敗）；TrapDialog 焦點圈＋還原＋容器級 Escape
- playTts decodeAudioData 失敗關閉 AudioContext；speak 重疊競態（stale finally 不再吃掉新 controller）；query 錯誤與空教室狀態分流；useSelectionPopover 改掛 ref 不再掃全域 class
- `@ts-nocheck` 移除：avatar.ts/scene.ts 完整型別（159 個錯誤清零）
- DialogueMessageSchema 死型別退役

### Docs

- providers.md 池表對齊實際鏈（dgx→workers-ai×2；opencode-go/OpenRouter 不再是學生鏈）；oneshot 死連結移除；STT 15MB 位元組上限（原寫 60s）；roadmap 已完成項勾選；frontend.md 元件庫實況；CODEOWNERS 移除已刪路徑；deploy gate 補 lint＋typecheck；architecture .env.example 路徑

## 2026-11-09 — 第二波深度審查修復＋teacher keys 服務（`experiment/web-next`）

### Added

- **Prompt 資產接線**（審查 CRITICAL）：profiles instructions 從 placeholder 字串改為真資產——`prompts/*.md` 於 `{{role "user"}}` 切開、前段 `?raw` 注入＋JSON 輸出形狀附錄；report-analyst 拆 student-report／class-report 兩 profile；lookup/topic-gen 新撰資產；`templates/` 重複份刪除。§7 報告在真模型下首次可生產
- **Teacher keys 服務**（#82 定案＋ToS 責任移轉，2026-11-09 拍板）：任意 pi builtin provider＋自選 model（migration 004 `model` 欄）；老師鏈在前、平台鏈墊後；ledger `teacher:<userId>` credential 獨立記帳；Chat DO per-turn pick→setModel→submit→wait 結算；ReportRunner／topic-gen 同接；web 設定頁 provider/model 選單＋責任條款文案（三語）
- **dgx-spark 首次真正可 serve**：buildModels 註冊全部 pi builtin providers（`builtinModels`＋Workers `AuthContext` 注入）＋dgx `createProvider`（keyless）——priority-1 不再是死配置
- WS 逐訊授權回歸測試（拒絕後 close 前逕送 watch → 不給 view）

### Fixed

- **WS 逐訊授權閘門**：onConnect 只驗一次，close handshake 期間的 frame 仍會被 dispatch（跨學生 transcript 競窗）——authorized set 修復
- **guest join 原子化**：batch users＋members、cookie 成功後才發（原 name_taken 競態留下孤兒 session cookie）
- runProfile settle 包 try/finally（inFlight 不洩漏）；lookup/topic-gen 拿到 websearch 工具（原 `_registryFor` 死碼、registry 空）
- 測試 migration runner 收斂 `tests/migrations.ts`（001–004 全套；003 原本沒被套用）

### Changed

- **D1 reset 決策記錄**（2026-11-08）：從未部署，`001_init.sql` 原地重寫 v4 schema 且剝除 create-then-drop 死表（10→7 表）——不做前向 migration；本地 v3 殘留刪 `.cloudflare/state` 重來
- Ledger 種類收斂：pi 無結構化錯誤狀態，刪不可達的 rate/timeout/auth 與 dead 語意；保留 ok/error＋連續 5 error cooldown
- `modelsFor`／`fallbackModels` 死碼刪除；`providers.config.yaml` 增 `teacherChain.maxConcurrency`
- Docs：providers.md 學生 BYOK 殘段（與 #82 定案矛盾）改為 teacher keys 服務定案；architecture §8 CI 更新為實況（Node 26/pnpm）＋header 狀態對齊；api-contract §6 live 改 pi transcript 資料源、§9 keys 帶 model 欄＋providers/models 端點、§7 批次寬度改 Router budget

## 2026-11-09 — 深度審查修復（10 項 blocking＋MINOR，`experiment/web-next`）

### Fixed

- no queue 非談判項 server 端強制：`#dispatch` 寫死 `whenBusy: "reject"`，protocol 移除客户端欄位（#110）
- Secrets fail-fast：`AUTH_SECRET`／`BYOK_ENC_KEY` 移除 `"socrates-dev-secret"` 回退，缺 secret 即 throw；偽造 cookie 不再 500
- teacher-keys：`sort_order` off-by-one（`COALESCE(MAX,-1)+1`）＋重複 `PUT /order` 刪除＋改走 `db/d1.ts` batch
- STT 不再偽造轉寫：mock 值限 `LLM_PROVIDER=mock`；生產缺 binding／失敗 → 502 `llm_unavailable`；result-body log 刪除；judgment sink 只記 type/source（ZDR）
- Routing ledger 生命週期：`getRouter(env)`（WeakMap，isolate 級共享）——cooldown/dead 跨請求生效；`pick()` 加 `canServe` 謂詞（只挑 models registry 可解析的 provider，記帳不再錯配）；`oneshot.ts` 零呼叫者退役
- Websearch：`ResponseStore` 改 per-extension instance（10k 併發下跨 thread 不互逐）；`fetch_content` 逐 hop 重驗 redirect（SSRF）、`::ffff:` IPv4-mapped IPv6、串流限量讀取＋20s timeout
- WS 斷線復原：`onConnectionError` 接線（清 pending、回 idle、呈現錯誤）；重連 `view` 快照偵測孤兒 run 完成併收斂；`reattach` 迴圈全部 sockets
- byok 退役：端點／`byok_keys` 表／settings 頁接線／i18n keys 全數移除（#82 學生無 BYOK 定案）
- login 開放學生（register 建的帳號可登入）；register user＋member 改 batch 原子寫入；新增 register→login 測試
- 10k 併發：report 批次寬度 mock fallback 8（原全班無界並行）；pseudonym 改 `prefix＋序號`（原 %26 撞名）；transcript 取最新 1000 筆（原取最舊）；ipHits 有界清理
- `pnpm seed` 修復（apps/server 補 seed script）；CI `pnpm -r test`（web 測試 34 條首次進 CI）；`frontend-review-tests/` scaffolding 刪除
- `/t/live/:id` gate 到 #73：頁面顯示待上線提示（原每 2.5s 輪詢不存在的端點）；`liveStudents` 客户端方法退役
- 報告頁 `report_pending` 輪詢耗盡後改手動重試（原無限 spinner）；AudioContext 錄音啟動失敗路徑 close（Chrome 上限洩漏）

### Changed

- Docs SSOT 對齊：README（產品段/結構樹/SSE→WS/R2 移除）、feature.md 全文重寫（v3 四階段/題庫/社群/檔案 → v4 現況 25 端點）、architecture（D4/D7 決策更新、violations 表投影移除）、api-contract（§1.1 WS 老師可觀察、限流標為 #103 待辦）、providers（BYOK 三層次標 #82 定案）
- Migration 003：`byok_keys`／`messages`／`violations` 死表退役（pi transcript 唯一真相）

## 2026-11-09 — 後端依 pi 兩原則重建＋前端對齊（`experiment/web-next`）

### Added

- Chat DO（thread 級）：PiHarness 宿主＋WebSocket transport（`view`＋chord ops、`applyImmutable`）；no queue（`whenBusy: reject`）；fallback legs 綁鏈首 model object（`MODEL_OPTIONS` symbol）
- Extensions：socrates（prompt preamble）／avatar（Clef choice → `app.emotion` entry）／judgment（`report_violation` 自報 tool → `app.violation` entry）／websearch（三 tool＋SSRF 防護＋`env.AI.toMarkdown()`）／faux-replay（faux queue 補給）
- Routing：`providers.config.yaml`（唯一配置點，build-time 編譯）＋ledger cooldown（LiteLLM 語意）＋Router traffic class 鏈走訪＋oneshot；程式碼零 hardcoded model id
- Agent profiles（socrates／lookup／topic-gen／report-analyst，#113）——角色欄位，model 依 traffic class 解析
- ReportRunner DO（activity 級，#74）：alarm 驅動（crash-safe，attempts 上限）；Chat DO `/transcript`（pi transcript 唯一真相，violations 不落第二份儲存）
- teacher keys（#82）：一 provider 一把 key（AES-GCM）；PUT order＝gateway provider 鏈序
- `GET /api/classrooms`：角色視角教室列表（code/url 只回老師；PR #108 UI 收編）
- 前端：TanStack file routes、三分頁 AppShell rail、DialogueView（頭像側欄可收合）、教室列表/詳情/首頁、i18n 單一 typed dictionary（tsc 强制三語）
- 契約層 `hc<RpcApi>`：server declarations（`build:types`）→ `@server/*` path；手寫 `types.ts` 退役

### Changed

- 後端依「pi handles everything／everything is an extension」重建；v3 退役：PiAgent/ActivityEvents DO、provider pool/whitelist、四階段 routes、`packages/llm`、web `pages/` 與 mock 引擎
- 對話傳輸 SSE → WebSocket（`/agents/chat/:name`）；`dialogueHistory` 死端點退役
- 表情：`[tag]` 文字解析 → `app.emotion` entry（機率本體）驅動 SocratesExpression（#111/#90）
- 報告：v3 hexagon/arguments → §7 `classReport`/`StudentAnalysis`；學生不拿 classReport（id=pseudonym，#72）
- 報告 prompt 資產收編（PR #109，author shiraga1094；runtime 不移植——pi-durable 內建同等能力）
- Judgment 模型拍板（PR #114 查證，#55 結案）：Clef-flash 主力（ZDR 官方明文）、Clef 備選、Jev 不採用（ZDR 僅 enterprise）；不得經 AI Gateway、不得用 async/batch
- 歷史重整：71 個 atomic commits（逐 commit tsc 驗證）

### Fixed

- `POST /classrooms/:id/activities` 契約偏移：實作誤用 `ClassroomCreateInputSchema`（要求 `name`）→ `ActivityStartInputSchema {topicId}`
- 外部審查 probes 全綠（F01–F22/S01）：inFlightRef、MediaRecorder 生命週期、logout `removeQueries`、`recordTerm` 持久化等
- 註解清理：組織/摘要型註解全數移除；config 註解 English only

## 2026-11-03 — 全面遷移至 Cloudflare Workers + Pi Durable（PR [#48](https://github.com/ntnu-swe-2026-team4/socrates-classroom/pull/48)）

### Added

- 單一 Worker 架構：Hono API + React SPA 靜態資產 + `PiAgent` / `ActivityEvents` 兩個 Durable Objects
- D1 轉接層（`$named` → positional 自動轉換，99 個端點 SQL 不動）、R2 檔案上傳
- Provider pool：ZDR 白名單路由（DGX Spark → OpenCode Go → OpenRouter → Workers AI）＋健康降級＋常駐閘門（併發/RPM 限流）
- BYOK 目錄與 provider 工廠（`byok.ts`；路由串接見 roadmap）
- CI：pnpm workspaces、Biome 2.6、TS 7、Vitest 5（workerd 實機）、yamllint；main 自動 migrations + deploy
- 文件 SSOT 重整（`docs/`：feature / api-contract / architecture / providers / cf / pi / roadmap / changelog）

### Changed

- Bun + SQLite + 手寫 LLM SSE → Cloudflare Workers + D1/R2 + Pi Durable（PiHarness）；SSE 契約 `delta/emotion/done/error` 不變，前端零修改
- npm → pnpm workspaces（cf CLI 需要 per-package `node_modules`）；建置腳本核准改用官方 `pnpm approve-builds`（`allowBuilds`）
- 文件不再包含歷史遷移報告；現況/願景/歷史分離（feature / roadmap / changelog）

### Fixed

- Provider pool 閘門隨呼叫重建導致限流失效（gate 改 module-level 常駐，pool 按 env 簽名快取；mock 模式維持原語意）
- CI：pnpm 12 非互動環境未核准建置腳本導致 `ERR_PNPM_IGNORED_BUILDS`
- 移除 npm lockfile 遺留物與 `package.json` 死欄位 `pnpm.onlyBuiltDependencies`

## 2026-11-21 — useEffect 禁令落地、React Compiler lint 上線（`split/188-use-effect-ban`，#188）

### Added

- **No `useEffect` policy**: `style/noRestrictedImports` errors on the `react` `useEffect` import——apps/web 全量清零（legacy `ConfirmDialog` 退場、`ProviderSheet` focus capture 改 React 19 ref-callback cleanup、`trapDialog.test.tsx` 補回 shared dialog 覆蓋）
- **`nursery.useReactCompiler: error`**：post-pick 程式合規化——StanceConstellation frame loop 改 stage svg ref callback（對齊 DotField/StoaField 慣例）、useVoiceInput controller 改 mount-scoped layout effect（StrictMode 雙呼叫不再漏 dispose）、dialogue refetch 棄手動 memoization
- `@biomejs/biome` 2.6.4 → 2.6.8（#188 pick 參考的 CI 版本；markdown formatter drift + `!apps/server/src/prompts` 排除隨行）
- `apps/web/AGENTS.md` 新增 **No `useEffect`** 條目（helpers：`useSubscription.ts`／`frameLoop.ts`；例外：`useVoiceInput` meter rAF）

## 2026-11-21 — biome Tier 1：domains 明示、邊界禁令與安全規則上線（`chore/283-lint-tier1`，#283）

### Added

- `linter.domains` 明示 `react`／`test` 為 `recommended`（2026 正規寫法；react domain 帶入 useExhaustiveDependencies、useJsxKeyInIterable、useHookAtTopLevel 等）
- `noRestrictedImports` 收斂至 `apps/web/src/**` override，三條禁令：`react/useEffect`（#188 沿用）、`rehype-raw`（Markdown safety）、**web 直匯 server 原始碼**（`**/server/src/**`、`@socrates/server`——R6 契約只准走 `@server/*` dist/types）——已插探針驗證三條皆會擋
- `suspicious/noConsole: error`（apps/server 與 web tests override off——server 的 `wrangler tail` debug 與測試 trace 為合理使用）；`noDebugger: error`；`security/noDangerouslySetInnerHtml: error`——品質閘門 #8 與 Markdown safety 機械化
- `nursery/noUselessTypeConversion`、`nursery/noReturnInFinally` error 級
- **CI 阻斷政策對齊**:warn 級全數升 error（`noUnusedVariables`、`noUnusedImports`、`noArrayIndexKey`、`noExplicitAny`——手寫碼零 `any`，18 處皆在已排除的 `routeTree.gen.ts`）、a11y 四條無理由 off 移除回 recommended；新增共用 `Backdrop` 元件收斂三個 dialog 的 pointer-only 關閉層（抑制集中兩行、理由入註），`Field` 的 wrapping-label 標註理由

### Fixed

- 清除新規則首掃的真問題：`avatar.ts` 的 `console.warn`（品質閘門 #8 違規）、D1 計數欄位的 5 處冗餘 `Number()` 轉換、`speechArbiter.ts` finally early-return 改 if 區塊

## 2026-11-21 — biome types domain 上線：type-aware lint 進 CI（`refactor/293-types-clean`，#293 step 1）

### Added

- `linter.domains.types: "all"`：type-aware 分析進 CI 阻斷級——注意 domain 的 `"recommended"` 值對 type-aware 規則是空集合（規則在 nursery），`"all"` 才是可用形狀
- `useArraySortCompare` error 級：八處 `.sort()` 補顯式 code-unit 比較器（CJK fixture 的確定性排序）
- `#293` spike 三層證據：`noFloatingPromises` 全庫僅 2 個真命中（promise �紀律已達標）、`noUnsafeTypeAssertion` 480 個（step 1b 分批）、`noUncheckedIndexedAccess` 開啟半徑 143 errors（step 4 另案）

### Fixed

- 死防衛清除（信型別）：`sink?.`（非 nullable）、`result?.text`、cast 後 `?.source`、`memberCount ?? 0`（前一 PR）
- env 記錄改誠實型別 `Record<string, string | undefined>`（fallback 守衛變成型別必要）
- `reattach` 的 verify 流重構為 local narrow（analyzer 可解析）

### 帶證據的兩個 off（probe-verified 全誤報，nursery 推論限制）

- `useAwaitThenable`：6/6 誤報——無法解析函式型別參數、narrowed local、overload set
- `noUnnecessaryConditions`：~76%/31 誤報——TanStack 判別聯集 isPending（無 initialData 仍解為 always-falsy）、跨 closure 的 ref/field mutation、index access
