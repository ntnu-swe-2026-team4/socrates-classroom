# Changelog（變更紀錄）

> 本文件為專案變更紀錄的單一真相（SSOT），採 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/) 版本標題（`## [vX.Y.Z] - YYYY-MM-DD`）搭配 Immich 分類結構。日常 PR 請於 `docs/changelog.d/` 新增獨立 fragment 檔，切版時由 `pnpm changelog:release <version>` 自動彙整寫入，MUST NOT 於日常 PR 直接編輯本檔。

## [v1.0.0] - 2026-12-08

### ✨ Highlights

Socrates Classroom 正式發佈 v1.0.0：首頁新增零摩擦「一鍵試用」訪客模式，補齊對話結束與唯讀回顧、瀏覽器 VAD 分段語音轉文字、多語系統預設題自動翻譯、群體與個人報告 PDF 匯出、跨裝置帳號介面偏好同步、管理員稽核日誌與 LLM 用量觀測，以及產品內更新通知；底層同步完成報告生成遷移至 Cloudflare Workflows、對話紀錄 CQRS Read Model、WebSocket RPC v2 與 edge 認證上收，以及全系統狀態機與 API 契約（OpenAPI / AsyncAPI）收斂。

### 🔒 Security

- ZDR attestation 保鮮期：`adminChain.attestationFreshnessWeeks`（YAML 必填，現值 4 週）定 cutoff，過期或缺少 `verified_at` 的 admin key 成員 fail-closed 退出平台鏈；管理面板以 `zdrStale` 標示並引導重核可（#357）

### 🚀 Features

- 一鍵試用與訪客模式：首頁新增零摩擦「一鍵試用」入口與訪客試用頁（`/try`），同步提供 Google／Facebook 登入；對話頁、即時面板、報告頁與 PDF 皆清楚標示訪客身分，且訪客流量一律走平台預設模型，不消耗教師或管理員 BYOK 金鑰（#743）
- 對話結束流程與唯讀回顧：蘇格拉底於收尾階段提議結束，學生點擊〔結束討論〕後鎖定為唯讀（教室、測試模式與單人共用）；教師即時面板與測試模式同步標示「已結束」與「已提議結束」並調整排序；活動結束後學生可從教室頁「回顧對話」檢視唯讀紀錄（#433、#666、#679）
- 分段語音輸入轉文字：切入語音模式時按需載入瀏覽器端 Silero VAD，邊講邊分段送 `POST /api/stt` 轉寫並依序顯示於輸入區，放開即串接送出；VAD 載入或單段失敗時自動改送整段 `MediaRecorder` 錄音，解決 Chrome 內建 `SpeechRecognition` 斷句與截斷問題（#688、#758）
- 多語系統預設題與自動翻譯：正式站內建三道預設系統題，建題後自動補齊繁中、英文與西文譯文讓同班學生依介面語言閱讀；管理員可於後台維護系統題、檢視翻譯進度並重試失敗項目（#630、#631、#632）
- 報告 PDF 匯出：報告頁支援下載群體報告、個人報告與全班逐生合併 PDF
- 跨裝置帳號介面偏好同步：新增 `GET/PATCH /api/me/preferences`，主題、朗讀、音量、聲線、音效、版面、查詢紀錄、新手教學與介面語言隨帳號同步，登入後透過 SPA shell bootstrap injection 於首次 paint 即套用；教室視角（`enrolled`／`teaching`）由 `localStorage` 按裝置記憶並於設定頁提供切換（#213、#664、#677、#678、#720）
- 教師即時面板強化：學生狀態下方顯示最近一句發言語氣（投入、平穩、困惑、敷衍）與最後發言時間；全班摘要新增「閒置」統計與可展開的狀態判定說明（#73、#620）
- 對話思考中指示器與多軌音效引擎：等待回覆時顯示「思考中…」三點動畫（支援 `prefers-reduced-motion`）；新增預設靜音的多軌音效引擎，串接首頁故事線旁白／BGM／環境音、全站按鈕點擊音與多語音效切換鈕（#128、#129、#438）
- 產品內更新通知與版本紀錄：建置期直讀 `docs/changelog.md`，版號推進時登入自動彈出增量變更，並於帳號選單與設定頁提供目前版號、完整歷史與 GitHub Release 連結（#547）
- 管理後台稽核日誌與 LLM 用量觀測：admin console 新增可依時間與對象篩選的「稽核日誌」分頁並收斂各項管理寫入（#359、#658）；教師與管理員新增 LLM 用量時間序列、總花費／tokens 切換、歸屬排行與請求級明細（分列 cache read/write、reasoning tokens 與 unpriced 標記）（#474、#625、#626、#627）
- Gateway 失敗分類與分級退避：依錯誤類型（rate-limit／quota／credit／general）進行分級 cooldown 退避並寫入 DO storage 持久化，期滿自動回場（#473）

### 🌟 Enhancements

- 報告生成遷移至 Cloudflare Workflows 與非同步輪詢：以 `ReportWorkflow`（step-level checkpoint 與原生 retry）＋純 `pi-ai` structured call 取代舊 `ReportRunner` DO；`POST /activities/:id/finish` 改回 `202 Accepted`，`GET /activities/:id/report` 回傳五態 discriminated union（`pending`／`generating`／`ready`／`partial`／`failed`）供前端輪詢切換（#531、#638）
- 對話紀錄 CQRS Read Model：每輪 settled turn 以 versioned event 投影至 D1 `chat_turn_events`（不受 auto-compaction 截斷），教師即時面板、測試模式與報告輸入改直讀 D1，移除逐 DO RPC 掃描（#534）
- WebSocket RPC v2 與 Edge 認證上收：升級 `socrates.v2` 子協定（typed Request/Response/Event 信封、per-watch seq 序號自動重同步與過期重載提示）；WS 升級認證授權上收至 edge Worker，並改為 push-based session revocation，改密碼、解綁或停用帳號時即時斷線（#533、#639、#640）
- 長對話自動摘要與模型鏈演進：context 超限時自動摘要較早內容續聊不中斷（#680）；availability chain 加入 `deepseek-v4.1-flash`（1M context）中繼（#708）；退役自架 DGX Spark 成員（#548）；升級 `pi-durable`（`~1.6.1`）與 `agents`（`^0.34.1`）並重構後端 AI 路由架構（#498、#535）
- 契約 SSOT、規格生成與 D1 Stored JSON 版本化：API／WS 契約全面收斂為 tagged unions（#604）；新增 `pnpm specs:gen`／`specs:check` 自動產出並驗證 `openapi.json` 與 `asyncapi.json`（#641）；報告與稽核 JSON 統一以 versioned `{ v: 1, data }` envelope 儲存（migration 035 冪等回填）並嚴格驗證讀寫邊界（#637）
- 全系統隱式狀態機收斂：將 `lib`、`auth`、`gateway`、`agent`、`classroom`、`dialogue` 的核心生命週期、併發閘門與資料轉移收斂為顯式狀態機與原子操作，含 `RateLimiter` 閘門原子化、`teacher_keys` 停用狀態分離、OAuth 原子解綁與 `runProfile` typestate handle（#587–#598、#601、#603）
- 管理後台金鑰管理體驗改善：併發上限與每月額度改為單一編輯工作階段，驗證錯誤由草稿即時推導（#360）
- 雙環境 CI/CD 與發佈管線：建立隔離的遠端 dev 環境（`dev.socrates.g36maid.dev`＋`noindex`），拆分 `dev` 自動部署與 `production` Release PR 管線，導入 `docs/changelog.d/` fragment 機制，並以 Turborepo + workerd sharding 重構 CI 使整合測試加速約 10 倍（#544、#545、#546、#583、#700）

### 🐛 Bug Fixes

- 修正中文對話回覆語言與無議題開場：以記憶體層語言提示收斂為台灣繁體中文與台灣用語並支援切換介面語言即重連套用；單人無指定議題改依學生開場引導或提供多個方向，不再一律拋出電車難題（#429、#633）
- 修正空白回覆卡死與不支援 tool calling 模型問題：模型結束該輪無文字輸出時改報 `llm_unavailable` 供重送，不再停在「思考中…」；過濾實測不支援 tool 的 Workers AI 模型（如 `gpt-oss-20b`），避免結束討論與報告生成靜默失敗（#593、#634、#670）
- 修正語音朗讀與收音衝突：對話頁語音模式朗讀中按住說話時先終止朗讀再收音，避免錄進蘇格拉底自己的語音（#315）
- 修正頭像上傳與顯示失效：設定頁上傳頭像補上實際圖片 request body（修正 422），並修正讀取網址多餘 `.jpg` 副檔名導致 404 的問題（#676）
- 修正行動裝置與介面細節：Android 觸控選字時查詢定義按鈕避開系統文字選單；蘇格拉底頭像小窗（companion overlay）於側邊面板開合後重新對齊；API key 輸入欄 placeholder 改為通用多語提示（#427、#471、#515）
- 修正認證、Safari 本機登入與 dev 白畫面：修正 Safari 本機登入回傳 401；過期 `pending_email` 一律隱藏並禁止 promote（#602）；`runWorkerFirst` 排除 Vite dev protocol 路徑修復 `pnpm dev` 白畫面（#733）
- 修正報告重跑與加入活動併發競態：報告重跑以 `run_episode` CAS 防止過期生成覆寫；加入活動帶 `finished_at IS NULL` 原子條件防止學生加入已結束活動（#599、#600）
- 修復對話引擎與 Gateway 邊界缺陷：修正 btw 副視窗記帳歸屬與跨池燒 key、sweep 後遲到 verdict 漏計 cooldown、慢思考模型遭 60s 逾時誤殺、quota alert 未送出誤標終態與多餘寫入、空白 API key 未快速失敗，以及 WS rebind／watch 亂序與 deadline 孤兒 job 問題（#356、#590、#591、#592、#595–#598、#606）

### 📚 Documentation

- 依 Diátaxis + ADR 結構重整 `docs/`（`guides/`、`architecture/`、`reference/`、`decisions/` 與 `docs/README.md`）與全庫分層 `AGENTS.md`，新增 `pnpm docs:check` 納入 CI gate（#549）
- 精簡 `CONTRIBUTING.md` 為人類導向協作指南，將組織看板管理規格與 CLI/GraphQL 流程抽離為 `.agents/skills/org-board` skill 並於 `AGENTS.md` 連結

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
