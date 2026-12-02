# Changelog（變更紀錄）

> 本文件為專案變更紀錄的單一真相（SSOT），採 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/) 版本標題（`## [vX.Y.Z] - YYYY-MM-DD`）搭配 Immich 分類結構。日常 PR 請於 `docs/changelog.d/` 新增獨立 fragment 檔，切版時由 `pnpm changelog:release <version>` 自動彙整寫入，MUST NOT 於日常 PR 直接編輯本檔。

## [v0.2.0] - 2026-11-29

### ✨ Highlights

完成正式上線前的核心產品體驗與安全基礎：個人資料與頭像上傳（R2）、Email 雙信驗證與變更流程、教室行事曆與串文式討論區、單人報告六項思辨力六角圖與群體立場星圖、語音朗讀嘴型同步與 xAI `grok-tts` 遷移、新手教學導覽，以及跨 isolate 限流與登入失敗鎖定。

### 🔒 Security

- Email 註冊與驗證 hard gate：未驗證信箱帳號不得使用系統寫入端點，並補上 `VERIFICATION_BYPASS` method-aware 修正（#259、#437）
- 跨 isolate 精確限流與帳密防護：per-IP 限流遷至 `RateLimiter` DO，新增登入失敗 per-account 鎖定、忘記密碼 per-email 冷卻與密碼變更／綁定解綁 sudo re-auth（#138、#157、#234、#393）
- 密碼找回流程：支援忘記密碼寄信重設與既有 session 撤銷（#230）

### 🚀 Features

- 帳號個資與頭像管理：新增 `GET /api/me/profile`、`PATCH /api/me`、R2 頭像圖床（互動式裁切上傳）、密碼變更與 `pending_email` 雙信驗證換信流程（#234、#463、#477）
- 登入方式管理與 Facebook SSO：擴充 Facebook 登入、帳號綁定／解綁與 `GET /api/auth/providers` 能力探測（#138、#207）
- 教室社群與行事曆：新增教室行事曆週視圖、排程討論活動與串文式教室討論區（#348、#486）
- 報告視覺化與設軸：單人報告新增六項思辨力指標與六角圖、學生認真度三維度；群體報告新增立場星圖與教師自訂分析軸（#78、#79、#159、#255、#267）
- 新手教學與通知中心：首次登入引導左側導覽列（可於設定頁重看）；新增 notifications feed、已讀 watermark 與管理員公告端點（#239、#487）
- 教師 BYOK 額度與警示：老師自帶 API key 支援額度追蹤、警示寄信與 `dragRows` 排序互動（#146、#403）

### 🌟 Enhancements

- 無 mode 帳號模型與導覽重整：退役 capability bit，重構 AppShell side rail、教室雙區展開選單、登入頁卡片與設定頁分類導覽（#178、#179、#181、#184、#210、#408、#411）
- 平台 AI 鏈與語音模型升級：主力模型切至 `@cf/zai-org/glm-5.3`（經 AI Gateway Unified Billing），TTS 改為 `xai/grok-tts`，補上 `class-report` `thinkingLevel: low`（#401、#468）
- 議題生命週期與提示詞收斂：加入議題去重（partial unique index）與 soft delete、單一 visibility 查詢，並將系統 prompt 收斂進 `prompts/` SSOT（#161、#382、#383）
- 工程品質與靜態保證：全面遷移 `zValidator` + 單一 `hc` 通道、TanStack `queryOptions` factory、`useEffect` 禁令與 React Compiler lint、Biome Tier 1／type-aware lint、`noNonNullAssertion` 與 `noUncheckedIndexedAccess` 全面開啟，並將 CI/CD 閘門收斂至共用 composite action（#165、#166、#188、#264、#268、#277、#283、#293）

### 🐛 Bug Fixes

- 修正正式站 `/agents/*` 被靜態資產 SPA fallback 攔截導致對話 WebSocket 握手全失敗（#418）
- 修正正式站 `aiRunOf` 與 `fetch_content` 的 `toMarkdown` 遺失 binding receiver 導致語音、分類器與 websearch 失效（#439、#442）
- 恢復老師端教室 6 碼邀請碼顯示，並以 `parseJoinTarget` 統一邀請碼與連結輸入解析（#459）
- 修正語音朗讀中斷後狀態與嘴型動畫殘留、播放前提前動嘴、音量滑桿無效與無頭像擺動問題（#183、#479、#480、#481、#482、#483）
- 修正對話引擎未注入活動辯題、LLM 失敗回傳假內容、報告與蘇格拉底語言輸出異常，以及 `FACEBOOK_APP_ID` 未帶入 production build 問題（#160、#162、#410）

### 📚 Documentation

- 同步 `docs/oauth.md`（原 `google-oauth.md`，補 Facebook SSO 與 Apple 登入退場決策）、`docs/providers.md`（`xai/grok-tts` 與 `melotts` 下架紀錄）與 `docs/architecture.md`（#207、#410、#468）

## [v0.1.0] - 2026-11-19

### ✨ Highlights

完成系統底層向 Cloudflare Workers + Pi Durable 的全面重構（#48），確立單 Worker（React SPA + Hono API + Durable Objects + D1）架構，並交付核心課堂辯論、無帳號訪客邀請、教師測試模式與 BTW 側邊提問能力。

### 🚨 Breaking Changes

- 全面遷移至 Cloudflare Workers + Pi Durable 單 Worker 全端架構，取代早期多 repo / Docker 佈局（PR #48）
- 帳號與班級資料模型重構：以活動參與者（`activity_participants`）作為對話與報告母體，班級、活動、議題全面解耦（#131、#132、#135、#136）

### 🚀 Features

- 對話核心重建：`Chat` DO + `PiHarness` + WebSocket transport（`view` + `chord` ops 斷線重連快照恢復），掛載 avatar 情緒、judgment 違規偵測與 websearch 查詢擴充（#110、#111）
- LLM Gateway 與跨 isolate 記帳：`providers.config.yaml` 編譯驅動、ZDR 平台鏈與教師自帶 `teacher_keys`（AES-GCM 加密），透過 `RoutingLedger` DO 序列化併發與 cooldown（#82、#196）
- 課堂入場與測試模式：支援活動邀請連結、無帳號訪客入場、教師多槽測試模式，以及本機 review fixture 與 `/dev` 操作台（#130、#133、#134）
- SSO 與側邊提問：支援 Email 自助註冊與 Google SSO，以及對話中不打斷主線的 BTW 側邊提問（#121、#124）
- 視覺系統與 Landing 故事頁：重構內頁視覺系統、對話頁 `SocratesCompanion` 3D 小窗與捲動式故事首頁（#176、#177、#180）

### 🌟 Enhancements

- 依實測調整各對話與報告模式的 `thinkingLevel`，並完成三波架構與安全性深度審查修復（#122）
