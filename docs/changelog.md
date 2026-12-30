# Changelog（變更紀錄）

> 本文件為專案變更紀錄的單一真相（SSOT），採 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/) 版本標題（`## [vX.Y.Z] - YYYY-MM-DD`）搭配 Immich 分類結構。日常 PR 請於 `docs/changelog.d/` 新增獨立 fragment 檔，切版時由 `pnpm changelog:release <version>` 自動彙整寫入，MUST NOT 於日常 PR 直接編輯本檔。

## [v2.0.0] - 2026-12-30

### ✨ Highlights

Socrates Classroom v2.0.0：全新品牌視覺與三端響應式導覽上線——換上新 Enji 標誌、源泉圓體與 Fraunces 字型、深藍灰深色主題與個人化按鈕色盤、3×3 點陣載入指示器，以及手機底部／平板頂端／桌面左側三種導覽版面與學習／管理／系統身分切換。帳號與課堂體驗全面升級：新增免登入匿名試用帳號與無縫綁定轉正流程（7 天自動清理）、班級與即時活動兩層 6 碼邀請與行動端／投影 QR 彈窗、教師個人題目庫、空班兩步引導、每活動自訂閒置逾時門檻，以及管理員後台提權／降權與最後管理員原子保護。報告、對話與安全品質再進化：課堂違規標籤升級為七類互斥分類（含自我傷害關懷與舊資料向後相容）、報告自動發掘新興立場軸並可展開引用對話與 PDF 附錄、立場星圖防標籤裁切、提升蘇格拉底主動 SVG 示意圖出現率並為深色模式加上淺色底板；同步修復頭像拖曳裁切、討論區與名冊頭像、改名同步與帳號刪除 Durable Object 競態，並大幅加速 CI 與免追蹤 Paraglide 編譯產物。

### 🚀 Features

- 管理員可於後台搜尋使用者並提權／降權（`PATCH /admin/users/{id}/admin`）：提權與降權皆寫入稽核日誌，降權即時失效對方 session；最後 1 位 active admin 受原子 SQL 保護不可被降權、停用或刪除（`409 last_admin`，四語系錯誤訊息）；維持平權 `users.is_admin` 模型、零 migration 且不提供 God Mode（#798、#799）
- 對話開場改由蘇格拉底靜態呈現題目內建的引導題（prompts[0]），旁附「換一個問題」按鈕在既有引導題間切換，不再把哲人提問當成學生訊息送出；學生送出第一則回覆時，當下顯示的開場提問會帶入對話脈絡（#805, Refs #974, #922）
- 教師個人題目庫：新增獨立題目庫頁面管理可跨班共用的個人題目（建立、編輯、刪除），教室頁可從個人題目庫單題或批次帶入題目（#978）
- 報告生成保留預先設定的價值軸作為基準，並額外從實際對話即時發掘活動中浮現的價值軸；報告儲存格式新增 emergentAxes（teacher_report codec v2，向後相容既有 v0/v1 報告），報告頁與 PDF 分組呈現預設軸與即時發掘軸（#981）
- Activities expose a per-activity student idle threshold (default 5 minutes, 1–120) configurable at creation or from teacher settings, and live idle status reads it (#982).
- Anonymous temporary accounts with seamless claim and unified login entry (#979)
- 課堂違規標籤升級為七類互斥分類（合乎主題、偏題／作業濫用、指令干擾、粗俗髒話、騷擾或仇恨、不當／危險內容、自我傷害關懷），Clef 分類器與 `report_violation` 工具同步更新，既有 `math`／`coding`／`other` 舊標籤讀取時向後相容轉為 `off_topic`；即時面板、報告頁與 PDF 以四語標籤呈現並區分高嚴重度與自我傷害關懷，服務條款更新課堂行為規範（#431、#1029）

### 🌟 Enhancements

- 共用邀請碼彈窗（教室與即時活動）改為行動裝置底部抽屜與桌面投影版面，支援系統分享按鈕與螢幕閱讀器複製提示，並修正重複標題（#1003，感謝 @Eason777777 與 #1017）
- 調整介面配色：深色模式改用深藍灰底色（#181f2a），教室卡片封面改為素淨的淺灰底，並在設定中新增按鈕顏色調色盤，可點選色票、使用取色器或輸入色碼與 RGB，預設維持金色，設定會跟著帳號同步。
- 決策分類（emotion／violation）統一改走無狀態 judgment gateway：題型 schema 置於 `@socrates/contract`，模型由 `providers.config.yaml` 的 `classifiers` 決定並經 Router 的 `judgment` traffic class 計量；僅使用專用決策模型，不退回主 LLM（#102，Refs #115）
- 提升對話中 SVG 示意圖的出現率：Socrates 會在抽象概念、關係、比較、取捨、時間線與思想實驗等場合主動以精簡示意圖輔助說明（#1025）
- 重組左側導覽列為學習／管理／系統身分切換，將教室設為預設首頁並把個人報告獨立為 `/reports`，把背景任務與通知、聲音、亮暗模式整合進底部帳號選單，並將管理後台標題改為麵包屑（#1049、#1044）
- 標題與學生發言改用源泉圓體，英文與西文搭配 Fraunces；蘇格拉底的回覆改用黑體，報告 PDF 標題同步更換（#1050）
- 導覽依螢幕寬度分成三種版面：手機（小於 768px）在底部、平板（768–1023px）在頂端、桌面維持左側欄。手機把「學習／管理／系統」放在頁面上方，平板放在頂端列；背景任務、通知、聲音、亮暗模式與帳號收進「更多」。手機進入單一對話時隱藏底部列並改用返回鍵；教室頁可左右滑動切換「學習」與「管理」，切換頁面時左右平移，導覽按鈕只在按住時下沉。三種版面的「學習／管理／系統」切換都改為立體按鍵（#1052）
- 站內標誌與瀏覽器、手機主畫面圖示換成新的 Enji 標誌，取代原本的「詰」字方塊。
- 對話開場依有沒有訂辯題分開處理：訂了辯題時，學生只打招呼也會直接帶入辯題；沒訂時，舉例後請學生提出想討論的題目（#805）
- 首頁結尾改用炭黑筆觸背景，保留朱紅色試用按鈕，調整頂欄配色並修正捲動進度條。手機版統一首屏與頁尾的登入、試用順序，縮小按鈕字級並柔化結尾插圖邊角（#997）
- Speed up CI and trim runner footprint: server integration sharded 5 to 2, packages unit folded into static, strict CSP folded into Chromium E2E shard 1, Chromium-only PR E2E with a full cross-browser matrix on main and forced runs, conditional formal verification, one consolidated security scanners job, and E2E on vite preview with 4 workers and idempotent fixture language normalization.
- 將對話思考中、報告生成與全站載入指示器升級為 3×3 點陣方格動態（`DotMatrixLoader`）：AI 推論與報告生成採用 `sparkle` 節奏，一般按鈕與頁面載入採用 `spiral` 節奏，全程以純 CSS 動畫實作並支援 `prefers-reduced-motion`。
- 新增多語系「操作指南／User guide」外部連結：首頁頁尾與登入後側欄（含行動版抽屜）皆可開啟官方指南，新視窗開啟並帶 noopener noreferrer。
- 個人報告可展開引用輪次，查看蘇格拉底的提問與學生原話。匯出 PDF 時，每位學生的附錄會依序收錄引用的對話。
- Stop committing compiled Paraglide output; generate apps/web/src/paraglide automatically on install, dev, build, and CI so PRs no longer hit _shard_* merge conflicts.

### 🐛 Bug Fixes

- 修正網頁與匯出 PDF 的立場星圖軸標籤被裁切、單軸學生姓名與軸線重疊的問題。長標籤依圖內空間換行，完整描述保留在立場分佈中（#1005）
- 違規判斷與報告共用相同的分類，避免接受清單以外的標記。
- 為對話中的 SVG 示意圖加上固定淺色底板與高對比配色指引，確保深色模式下透明背景的圖仍清晰可讀（#1026）
- 修正成員在設定更改顯示名稱後，教室成員列表與活動即時名冊仍顯示舊名稱的問題：帳號名稱更新與名冊快照同步寫入並處理重名後綴，前端同步失效教室快取並推送教室變更事件（#1035）。
- 修正設定頁裁切頭像時圖片無法跟著拖曳的問題。可搭配縮放、方向按鈕或重新裁切來調整構圖，儲存結果與預覽一致（#1038）。
- 讀取教師與平台的模型清單失敗時，對話與判斷任務仍可使用可用的 Workers AI binding，下一輪會重新讀取清單。
- 教室與活動兩層 6 碼加入（#569）：classrooms 新增 join_code_enabled（migration 054），live 活動自動產生不與教室或其他活動衝撞的 6 碼並保存於 activities.join_code；`/join/:code` 與 `POST /api/join` 先解析活動碼直接進入指定活動（訪客與已登入學生皆可），找不到才解析啟用中的班級碼；空教室不再回 404，已登入學生可用班級碼加入 members（classroom_only），未登入訪客看到登入或活動碼引導；活動結束後活動碼回 409 activity_finished 且教師端不再顯示；教師可在成員頁看到「班級邀請碼」重置、停用與投影模式 QR 投影，live 看板可開啟「活動邀請碼」投影視窗與複製連結
- 教師進入新教室後，確認沒有議題與活動紀錄時，才會看到新增或複製第一個議題的兩步引導。教師也可略過引導，直接使用系統題。
- 修正帳號刪除時對話 Durable Object 仍有執行中回覆而殘留 SQLite 資料或 alarm 的競態：中止進行中的 Pi 執行、停用生命週期 alarm、封鎖銷毀後的排程與寫入，確保 Chat 與 SoloChat 儲存完全清空。
- 討論區貼文、回覆與教室成員名單會顯示已儲存的頭像，沒有照片時則使用名字的首字。
- 修正 CI 的 Playwright 安裝腳本：系統套件快取命中但瀏覽器快取未命中時仍會安裝瀏覽器執行檔，避免 E2E 因缺少執行檔而失敗。

**Full Changelog**: https://github.com/ntnu-swe-2026-team4/socrates-classroom/compare/v1.1.0...v2.0.0

## [v1.1.0] - 2026-12-29

### ✨ Highlights

Socrates Classroom v1.1.0：教師即時面板新增「全班蜂巢牆」，以雙聯六角蜂巢同時呈現全班狀態與蘇格拉底模式；蘇格拉底模式改為 Sticky Skill + Hook 並成為教室與單人對話預設，`set_mode` 宣告即時投影換格；全站留白統一為 5 級語意間距並加上響應式回歸閘門；介面 i18n 改採 compiler-first Paraglide JS 並新增日語，支援四語（繁中／英／西／日）；單人報告加入字數上限讓老師一次讀完全班、報告生成補上失敗重試與逾時回收；Gateway 為批次流量開啟獨立低併發分鏈，批次報告生成不再佔滿即時對話的併發名額；語音新增按住說話壓放提示音與更可靠的全域點擊音效。安全面修復未驗證信箱可佔用或接管帳號的漏洞（先驗證再綁定），新增 Semgrep SAST／pnpm audit SCA／Gitleaks 弱點掃描管線與 Dependabot 群組更新，並清除剩餘 CodeQL 高嚴重性警報。

### 🔒 Security

- 所有 Worker 回應與靜態資產加入安全回應標頭：CSP（inline theme-bootstrap 以固定 sha256 hash 允許，偏好注入改為 CSP 豁免的 JSON data island）、X-Content-Type-Options: nosniff、Referrer-Policy: strict-origin-when-cross-origin 與 frame-ancestors 'none'（#739）
- Password hashing trade-offs formally disclosed in the accounts skill: PBKDF2-SHA256 100k iterations vs the OWASP 600k baseline (workerd WebCrypto hard cap, Argon2id/scrypt infeasibility, mitigating factors, anti-timing dummy-hash guarantee with test backing), quotable into the Final Report Security chapter (#756)
- Added the security scanning workflow with Semgrep SAST, pnpm audit SCA, and Gitleaks full-history secret scanning, plus weekly grouped Dependabot updates for pnpm and GitHub Actions (#965).
- 修補剩餘 CodeQL 高嚴重性警報：語言守衛改用線性 trimEnd 去除尾隨空白、間距檢查 CSS 屬性正則改為線性且無災難性回溯、CI checkout 改用事件提交 SHA 並移除可注入任意 ref 的 workflow_dispatch 輸入以消除快取投毒風險（Refs #965）
- 未驗證的信箱不再能佔用或接管帳號：SSO 帳號「加上 Email＋密碼」改為先寄驗證信、點連結後才寫入登入信箱與密碼（30 分鐘內有效，逾時或取消即作廢）；待驗證的信箱不再擋別人註冊或更換信箱，由先完成驗證的一方取得；註冊時的「逾期未驗證接管」不再接手已綁定第三方登入的帳號，這類帳號上逾期未驗證的舊信箱改為在有人認領時釋放；變更或重設密碼會一併作廢待驗證的信箱（#942）

### 🚀 Features

- 首頁故事音效補完：新增沙地與龍捲風場景環境音，並接上按住龍捲風、拖曳人物、抓起工程師的互動音；各幕環境音進出場景時以淡入淡出交叉切換、BGM 起播淡入，不再突然切換；`prefers-reduced-motion` 下不播場景環境音迴圈，分頁轉背景時自動暫停所有迴圈、回前景恢復；龍捲風音檔為 repo 內程序產生，授權來源記錄於 `apps/web/public/sounds/ATTRIBUTION.md`（#128）
- 修復場景音效跨頁殘留：場景切換或卸載中斷播放造成的 AbortError 不再被誤判為自動播放受阻而排入待解鎖佇列，離開首頁也不會在其他頁面的首次互動重播腳步聲等環境音；離開首頁時同步釋放 BGM 期望值，切換分頁不會在 `/join`、`/try` 等頁面重播故事 BGM；按住與場景環境音同名的音效（龍捲風、沙地腳步）改為暫時拉高原音軌音量，不再疊雙層播放（#128）
- 設定頁「語音朗讀」新增試聽按鈕：不用進對話就能以當前所選聲線（長者／自然）朗讀一段範例句，再按一次停止、切換聲線自動停止、失敗時顯示提示。
- 設定頁新增「模型路由（Routing）」分區：可把自備金鑰的 model 腳位組成路由群組（order 策略：成員依序嘗試、第一位能回答就一直使用、回應開始前失敗進冷卻由下一位接手），並為互動／判斷／批次三種 traffic class 各自綁定一個群組；未綁定的類別沿用 API keys 頁的 key 順序，平台鏈仍是最後防線；移除 key 或其 model 時會同步自群組移除該成員（#472）
- 教師即時面板新增課堂範圍的系統與 LLM／BYOK 健康狀態：平台池或本班老師金鑰持續失敗時顯示易懂的降級提示（含受影響 provider 與預計恢復時間），BYOK 金鑰額度觸及 80% 警戒或用盡時顯示額度提示；訊號取自 RoutingLedger cooldown 與教師金鑰本月用量對額度的比值，只在 platform 與本班老師的 shard 上讀取，成功回覆、cooldown 到期或跨月後自動收斂回正常，不洩漏其他班級、金鑰內容或學生對話（#624）
- 新增課堂討論系統題「作業與考試的 AI 使用」（#629）：探討業界已整合 AI 共同協作的背景下，是否應允許學生運用 AI 工具完成作業與考試。題目含提問與價值軸，並提供繁體中文、英文、西班牙文三語內容，登入後即可於議題池選用、複製到班級或直接開活動。
- 教師即時面板新增「全班蜂巢牆」：以產品自身的漫畫墨線語彙（comic-ink 粗邊框、comic-paper 紙面、comic-ochre 芥黃、vermilion 朱紅）繪製雙聯六角蜂巢——「班級狀態」（還沒開口、近期有發言、閒置、已提議結束、已結束、同步中）與「蘇格拉底模式」（追問、懷疑、確認、陪想、總結、查證）——每位學生是一顆手繪墨點，同時落在左右兩幅蜂巢的所屬蜂格（模式未宣告者集中於未宣告格），狀態或模式改變時墨點即時滑位、人數變動時彈跳計數，並提供非視覺可讀清單與 prefers-reduced-motion 支援。
- 蘇格拉底模式即時投影：set_mode 工具宣告時寫入 app.socrates_mode 事件、投影進 chat_turn_events 與即時快照（StudentLive.mode，最新一次宣告）。教師即時面板的蜂巢牆右聯可見「蘇格拉底模式」蜂巢：set_mode 宣告後墨點立刻換格，與左聯班級狀態並列對照；蜂格填面採網點、斜線與赭色淡染等漫畫網點印刷手法，各模式配專屬符號，支援 reduced-motion 與非視覺清單。
- A classroom can run multiple live and test activities at once, with explicit activity selection when joining by code
- 使用者可於設定頁自助刪除帳號（#233）：re-auth 後 DELETE /api/me，session 全滅、cascade 依 D1 FK 定案（擁有班級一併刪除、participant/報告留存）、Chat/SoloChat DO transcript 清零、R2 頭像刪除；新增 /data-deletion 免登入說明頁解除 Meta Data Deletion Instructions URL 待辦。 隱私權政策「資料刪除」章節與 /data-deletion 說明同步更新為指出設定頁自助刪除流程與 operator 聯絡信箱（三語）。
- OpenAPI 文件改由 oRPC contract 單一來源生成（`@orpc/openapi` `OpenAPIGenerator` + Zod 4 `z.toJSONSchema`），刪除 1,485 行手寫 `http-manifest.ts`；`/api` 前綴、`x-socrates-auth`、security、tags、summary、success status 全部由 contract route metadata 與 `RestMeta` 推導（#810）
- 新註冊使用者自動進入預設教室（#797）：signup 與首次 SSO 登入即加入 demo seed 標記的預設教室並落地教室頁；帶 `next`（邀請連結等）註冊仍以原目的地為準，無可用教室時落地 /home
- 蘇格拉底對話新增示意圖：說明難以只用文字呈現的結構或對比時，agent 可在回覆最後附上 ```svg 圍欄區塊；對話頁經 allowlist sanitizer 淨化後以 inline SVG 呈現（移除 script/style/class/event handler 與外部 URL、重寫 id 引用與重複 id、每則回覆上限 4 張／200KB 原始碼以內），語音朗讀與報告 transcript 自動略過 agent 圖區（學生貼的 svg 圍欄屬其發言原文，原樣保留；未關欄的圍欄在朗讀與報告 transcript 都不會外洩原始碼）（#434）
- 介面語言改為 compiler-first i18n（Paraglide JS）：新增語言只需加一份 messages/{locale}.json 與 contract 語言清單一筆資料；後端錯誤訊息與 503 頁改由同一份 catalog 供給，並新增日語（ja）介面
- Hono 全面退役：84 個 REST 端點改由 oRPC contract 提供，server shell 改為 plain fetch handler（#730）

### 🌟 Enhancements

- App icon 落地：瀏覽器分頁、手機主畫面與 Web manifest 改用真正上傳的 Enji「詰」字標誌圖示（favicon.ico、SVG、PNG、apple-touch-icon、maskable 變體），不再依賴內嵌 data URI 或瀏覽器自行以字型描繪文字
- AI 生成主題先比對預設系統題：輸入方向命中預設題時直接回傳該題（含價值軸），未命中才由 topic-gen prompt 生成
- 介面音效補完：送出訊息、收到回覆、成功與錯誤提示音，設定頁新增音效開關與音量（uxSoundVolume，跟著帳號同步），蘇格拉底朗讀期間 UI 音效自動靜音不蓋台；新增音檔為 repo 內 ffmpeg 程序產生（#129）
- 老師和學生可在教室的活動紀錄中查看各場已結束活動的報告產生進度。
- 報告生成進度可視化：`generating` 狀態附 0–99 的 `progress` 百分比（完成後進度欄位歸零；ReportWorkflow 隨 step 推進寫入 D1 `reports.progress`），報告頁與教師即時面板在生成中顯示進度條（#435）
- 語音輸入的轉寫結果不再直接送出：放開收音後完整文字會放入訊息輸入框（自動切回文字模式並聚焦），使用者可先確認、修改再送出；Socratic 對話與 solo 提問列皆適用（#440）
- 教師設定頁的 API keys 分頁新增「本月花費」卡片：以 UTC 月曆呈現當月記在教師帳上的 LLM 總花費、請求數與 tokens（#446）
- 準備活動時的價值軸設定收斂為單一入口：統一在開活動流程設定，預設帶入題目既有軸、可當場調整（另存題目副本）；新增議題不再出現價值軸表單（#447）
- 額度限制更細緻（#476）：老師與 admin 的 provider key 除了每月額度外，可改用「每週」（ISO 週，週一起算）或「7 天滾動」窗口，水位警示（60/80/100%）跟著所選窗口計算與通知
- 併發下不再超賣額度：進行中的請求會先以該模型近期的平均花費預先佔用額度水位，請求結束後歸還；admin 額度觸頂的模型在窗口滑出後自動回到可用鏈上
- 每個模型列新增兩個上限（留空＝不限）：每分鐘請求數（RPM，於聯絡供應商前擋下）與單月花費上限（USD）；未設定時行為與之前完全相同
- 教師即時面板的語氣訊號更完整：每位學生列都會呈現語氣標籤，尚無語氣訊號或還沒發言時以明確的空狀態標示，老師不再需要猜測缺漏是還沒分類還是尚未發言；語氣與進度僅以結構化欄位同步，面板不攜帶對話原文（#621）
- 教師即時面板的同步狀態更清楚：背景更新失敗時以警示標示並保留最後一次的名單與時間，旁邊提供〔重新載入〕；網路離線時另外說明恢復連線後會自動更新；無權查看名單時提供〔回到教室列表〕（#623）
- 測試模式的 slot 列表每 5 秒自動更新，學生結束討論後老師不需重新整理就能看到「已結束」（#667）
- 報告生成失敗時，老師可在報告頁區分逾時與其他失敗原因，並一鍵重新產生報告。重複按下不會同時啟動多次生成。學生仍會看到通知老師的提示，老師重試成功後，學生重新開啟報告頁就能看到最新結果。
- 為 `packages/auth` 補上首個純 Node 單元測試套件（`packages/auth/test/`）：直接覆蓋 `verifyGoogleIdToken` 的簽章驗證、issuer／audience、nonce、時鐘偏移與 algorithm confusion 分支、`readOAuthPending` 解析、Google／Facebook profile 換取流程、`unbindDecision` 全轉移表，以及 RateLimiter DO 的 allow／gate／release／allowKey／clear 契約與 Map 層 eviction（過期條目優先淘汰、LRU 淘汰）（#738）
- 全產品 E2E 防護網上線：Playwright 覆蓋登入、訪客試用、教室、邀請、即時面板、報告、設定與管理後台等全部功能與歷史修復；axe 無障礙掃描（jsdom + 真瀏覽器）與反脆弱守門（禁 waitForTimeout／networkidle／CSS 選擇器）進 CI 分片閘門，離線 dev 不再需要任何 Cloudflare 憑證。同時修復深淺色主題對比與 Label-in-Name 無障礙違規。
- 回覆串流新增視窗化語言防線：偵測到非目標語言（含簡體字）時中斷並從已送出文字接續，重試上限用完直接放行（fail-open）。
- 報告生成的 schema／內容驗證失敗改為帶欄位路徑的 re-ask：同一呼叫內以驗證失敗欄位（dotted path 與訊息）追問模型修正，輪數由 `report.repairRounds`（預設 1）控制，失敗診斷記錄 `issuePaths`（不含學生原文）；新增手動 LLM eval suite（fixed cases + blind judging，方法與執行見 `.agents/skills/llm-evals` skill）(#754)
- 本機使用 mock 模型時，可手動啟用 Agents SDK 的 OpenTelemetry bridge，驗證 Workers Tracing 的啟動流程。
- 語音轉文字 `/api/stt` 限流改以呼叫者身分（帳號或訪客身分）20/min 計算，同一對外 IP 的整班學生不再互相擠爆額度；whisper 固定開 `vad_filter: true` 與 `hallucination_silence_threshold` 靜音幻覺防護，`zh` 另附台灣繁體中文 `initial_prompt`，只有靜音的錄音回 `{text: ""}` 而非編造句子（#757）
- demo 種子環境上正式站：seed 支援正式站（SEED_TOKEN 閘控）、重跑重置 demo 教室、走真實管線生成學生對話與論點樹報告，並新增 pnpm verify 開演前驗證腳本；非 dev 環境的 admin fixture 一律以停用狀態寫入且不帶可用憑證。
- 管理員可批量預建帳號：/admin 使用者分頁貼上 CSV（姓名,Email，密碼可省略）一次建立多個帳號，省略密碼時由系統產生臨時密碼並僅顯示一次（#800）
- 全站加入一致的過場與等待回饋：跨 section 頁面切換播放 anim-route 轉場、導航載入顯示頂部不定進度條、等待狀態統一由 Pending 元件呈現（role=status＋aria-busy），prefers-reduced-motion 下全部降級
- 全站間距統一走 spacing tokens：`@theme` 定調 0.25rem 基準 grid 與 landing 場景語意 tokens，移除裸寫 px 的 padding/margin/gap，並新增 ratchet 測試防止回歸（#802）
- 帳號與權限技能新增 admin／teacher／student／guest 角色×能力對照表（`.agents/skills/accounts/references/role-matrix.md`），逐項對照 oRPC contract 的 `RestMeta` gate 與 handler 授權語意核對，讓閱讀者直接理解各角色可做什麼。
- 蘇格拉底對話語氣調整：降低每輪反駁與歸謬壓迫感，歸謬法改為選用策略且案例貼近日常經驗，允許具體的肯定與引導；學生讓步或做出好的修正時先給正向回應，單則回覆維持一個問題與長度上限（#807）
- 單人報告變短：每位學生報告（立場＋理由＋沒想通的地方）中文上限 200 字、日文 220 字、英文／西文 120 字詞，理由先寫最重要的、最多兩點，沒想通的地方不因縮短而省略；llm-evals 新增長對話案例與字數檢查，超過上限即失敗（#924）
- Background AI report/topic generation now lives on a dedicated Background tasks page linked from the sidebar and mobile menu, with unseen-completion and running indicators
- 教室主頁與即時面板的進行中活動改用紅色「結束並查看報告」按鈕，先確認再結束並前往報告；已結束的目前活動維持一般「查看報告」按鈕（#929）
- Non-system topics can now be edited in every field (title, statement, summary, prompts, axes, and languages) with translation invalidation
- Value axes now belong to topics, are selected in the topic editor, and are snapshotted per activity for report generation
- Classroom page now separates the Activity tab from a new Topics tab that owns topic management and topic editing
- 統一首頁、教室、對話、報告、設定與管理後台的留白。手機和平板上的導覽與工具列會依空間換行，對話面板不再遮住訊息，觸控按鈕也更容易點選。
- Gateway 支援 per-traffic-class 具名 availability 鏈：providers.config.yaml 新增 chains 區段，trafficClasses 可引用 defaults 或自訂鏈；trafficClasses.batch 改走獨立的 batch 低併發鏈（4/4/8，共 16），批次報告生成不再佔滿即時對話的併發名額（#983）
- 管理員 Provider 分頁新增系統健康面板：AI 供應商路由狀態（冷卻、失敗分類、進行中請求）以可讀語言呈現，並監控 D1 資料庫空間用量與分級警示（#753）
- 自備金鑰的「模型腳位」新增選單在輸入搜尋前就先列出該 provider 全部可選模型（已加入的腳位不重複出現），輸入關鍵字才即時過濾，老師與 admin 面板一致（#768）
- CI 的 Playwright e2e job 快取系統相依 .deb：快取命中時以 dpkg 直接安裝，跳過每個 shard 重複的 apt-get update、mirror 下載與 install-deps，並將 runner image 版本納入瀏覽器與系統相依快取 key，避免 Ubuntu 升級後還原跨版本 WebKit 快取。
- E2E 冷啟動不再隨機 500:兩個 Playwright worker 同時 POST /api/dev/seed 時,seed 的 users 與 classrooms 寫入由 SELECT-then-INSERT 改為單一原子 upsert(ON CONFLICT DO UPDATE + RETURNING),消除並發播種的 D1 UNIQUE 競態;該錯誤會經 Cloudflare Vite plugin 以 [vite] Internal server error 廣播成 vite-error-overlay 攔截指標事件,使各分片首批測試卡滿 90s timeout 後重試(3/4 分片各浪費 30-50s)。新增 apps/server 並發播種回歸測試鎖定此競態。
- CI 提速:detect 改用 scripts/ci-detect.sh 輸出 server/web/e2e 三個 gate(env 傳參,消除 `${{ }}` bash 注入面),pure docs/skills/governance PR 三個 runtime job 全跳過且 CI gate 接受 skipped;Playwright 瀏覽器快取 key 改為 pnpm-lock.yaml 解析出的精確版本,cache hit 時只裝系統相依、跳過瀏覽器安裝;Web e2e 分片 4→6、Server integration 3→5,縮短全 PR wall clock。
- 系列分片冷啟動卡頓修復:Socrates 3D 夥伴的 WebGL 場景初始化原先在 React commit 路徑上同步執行(軟體渲染下凍結主執行緒數秒,CI trace 量測到 reload 後 11.1s 無重繪,使 solo.spec.ts 的 10s heading 斷言必敗);改為 renderer 延後到 commit/paint 之後的 task 建立,並移除無任何材質消費的 RoomEnvironment PMREM 死工。renderer 建立失敗改以 boot 狀態機路由 onError 一次且禁止 onReady 越過空白 canvas 回報,新增 scene 延遲啟動生命週期單元測試(fake timers + mocked three)。
- CI workflow 的 step name 全面改為 2-5 詞的祈使句標題(28 個 step,job name 不動以維持 check-run 名稱穩定),並在 docs:check 加上 L3 關卡:workflow step name 超過 50 字元或含括號／分號即判為把說明走私進 step name,要求把 rationale 寫進 skills 或 PR 描述;關卡同時掃描 .yml 與 .yaml 並拒絕多行區塊純量(`|`／`>`)與空名稱,防止以換行繞過長度檢查。
- Enforce the AGENTS.md no-comments rule across apps/ and packages/ and add a Biome JS-plugin lint gate (noComments) to prevent regressions (#703)
- 新增三道 CI 靜態關卡與四個 ratchet 測試，把反覆發生的錯誤類別變成結構上不可能：`migrations:check` 驗證 D1 migration 為嚴格遞增三位數編號、合法檔名且無 SQL 註解（錯誤訊息直接指出下一個可用編號與 `apps/server/migrations/`）；`d1:check` 禁止對可為 NULL 的綁定參數使用 `<>`／`!=` 比較（要求 `IS NOT` 或 `IS NULL` 防護，杜絕 #772 的 guest 422 類別），並限制所有 D1 查詢只能經由 `@socrates/lib/d1`；oRPC contract 的 `RestMeta` 改為必須宣告 `rateLimit`（`perIp`／`perUser`，或帶理由的 `noLimit`），由 `apps/server` 的單一 generic applier 統一套用並以 coverage 測試鎖定（涵蓋 PR #795 遺漏 `topics.generate` 限制的類別）。另鎖定三語 prompt 檔案三元組完整性與 `ErrorCode` → i18n key 的窮舉映射（web 端不再 fallback 到伺服器原始訊息）。`startReport` 在 `REPORT_WORKFLOW.create` 失敗時會 CAS 回滾 `pending` 狀態；`Router.pick` 在 ledger 回傳越界 index 時立即釋放 lease；gateway stream 在呼叫端 abort 時一律以 `ok` 結算，不再冷卻共用憑證。
- 上述關卡中可在 Biome 原生執行的部分已整合進 `biome.jsonc`：handler 層直接 import `enforceIpLimitByHeader`／`enforceUserLimitById` 以 `noRestrictedImports` 禁止（alias import 一併攔截），呼叫端點（含 namespace 成員呼叫）由 GritQL plugin `plugins/no-scattered-rate-limit-enforcers.grit` 攔截；SPA 內任何 `useEffect` 引用與 import specifier 由 `plugins/no-use-effect.grit` 攔截（`React.useEffect` 成員引用仍由 `use-effect.test.ts` 掃描器覆蓋，GritQL 無法比對 member token）；E2E 反模式（`waitForTimeout`／`page.pause`／`networkidle`）改由 Biome 內建 Playwright rules（`noPlaywrightWaitForTimeout`／`noPlaywrightNetworkidle`／`noPlaywrightPagePause`，限定 `apps/web/e2e/**`）攔截，與 Layer 2 的 `e2e-hygiene.test.ts`（setTimeout／CSS selector／testid 等超出 Biome 涵蓋範圍的檢查）互補不重複。D1 的 `.prepare(` 越界檢查與 NULL `<>` 防護仍留在 `pnpm d1:check`：GritQL 的 regex 不支援 lookahead/backreference 且無法比對 call arguments，無法在零誤報前提下區分 D1 prepare 與其他 `prepare()` API。
- 品牌名稱在三種語言統一為 Enji（側欄標誌、報告 PDF 頁首），標誌字統一為「詰」，登入頁的標誌字改用與首頁相同的字體，瀏覽器分頁標題隨介面語言切換
- Add project-local formal verification skills `verify-report-lifecycle` and `verify-routing-ledger`: TLA+ models (checked via TLC through `/statechart`) of the ReportWorkflow episode-CAS lifecycle and the RoutingLedger lease/cooldown/tombstone protocol, each with coverage records pinned to `fecb5cbb`, plain-English properties, able-to-fail proofs, and the fixed-on-record history of the `create()`-failure stuck-pending and caller-abort cooldown-poisoning bugs caught at `4a3a2e20a` and repaired in `fae86f3e1`
- Fold two reviewer-facing ratchets into the PR template and CONTRIBUTING: the `自我審查（Self-review）` checklist becomes skill-linked and conditional (UI, report/routing state-machine, tech-choice, bug-fix, and general self-review items, each noting `未動填 N/A`), pointing state-machine changes at `verify-report-lifecycle`/`verify-routing-ledger` sync commits, and CONTRIBUTING's CI list now matches the `CI gate` with [AGENTS.md](AGENTS.md) as the Rule→Enforcer SSOT; `pnpm docs:check` now walks `.github/**/*.md` internal links resolved from the repo root, matching how GitHub renders PR/issue bodies
- Wire the formal verification models into CI: `pnpm formal:check` (`scripts/check-formal.ts`) auto-discovers every `.agents/skills/verify-*/model/*.tla` and runs TLC with `/statechart`-pinned flags (`-workers 1 -fp 0 -lncheck final`, native deadlock check on) against the pinned `tla2tools.jar` v1.8.0 (sha256-verified on every run), and a `formal` GitHub Actions job gates the `CI gate` aggregate so a future verification skill is checked with zero config drift
- Close the $correct orphan-skill class: `pnpm docs:check` now fails when any `.agents/skills/<name>/` has zero inbound mentions (error names the skill and points at the owning AGENTS.md / PR template or deletion), and every one of the 25 skills is wired with an explicit inbound pointer — the 8 previously unlinked vendored skills (frontend-design, the vercel-composition-patterns and two vercel-react skills, workers-best-practices, workers-profiling, systematic-debugging, gh-stack) plus test-driven-development, verification-before-completion, cf-cli, durable-objects, and the 2 verify-* skills in the root skills table
- Mandate test coverage from a single SSOT: root AGENTS.md's Engineering workflow now states the full rule (every feature or bug-fix PR adds owning-layer unit/integration tests, plus Playwright E2E in `apps/web/e2e/*.spec.ts` for user-visible flows, routes, or UI bug fixes, red -> green), nested `apps/web`/`apps/server` AGENTS.md files only point at it beside their layer-specific testing notes, and the PR template self-review keeps a brief reviewer-facing `測試與 E2E 覆蓋` checkbox that links back to AGENTS.md instead of restating the policy
- 按住說話新增壓下／放開提示音；全域點擊音效改以 capture 階段監聽，modal 內 stopPropagation 不再吞音、點 SVG 圖示也會發聲，教室切換按鈕改播 select 音效（#957）
- 首頁頁首新增邀請碼入口：開啟首頁即可在頂欄貼上或輸入邀請碼（也支援完整邀請連結）直接前往 /join，不必捲過整本漫畫；捲過首屏後自動讓位給登入／試用連結（#746）
- 首頁右上角的語言選擇改為下拉選單：平時只顯示目前語言，滑鼠移入或點擊、觸控後向下展開
- 首頁與登入頁改版：首屏並排「登入」／「免登入試用」按鈕（捲離後移至頂欄）、按鈕 hover 一律漸變、登入／註冊以卡片縱軸翻轉切換、行動版新增「大聲公」公告中心與未讀閃爍紅點（側欄系統通知同步採用）（#770）
- 術語清洗：chain 備選項統一改稱 member（key 下 model 設定改稱 model entry），對齊上游 magpie 詞彙；`AdminProviderChain` 回應欄位同步改名為 `members`（#782）
- 新增公開的服務條款（/terms）與隱私權政策（/privacy）頁面：免登入可讀、三語即時切換；首頁、登入／註冊（含 OAuth）與訪客加入流程在同意前提供連結；隱私權政策涵蓋營運者聯絡、資料類別、利用期間／地區／對象、當事人權利、刪除申請（`#delete-data`，供 Meta Data Deletion Instructions URL）與未成年人使用（#775）
- 密碼欄輸入前即顯示長度規則提示（15–128 字元，i18n 三語）：註冊、重設密碼、換新密碼、綁定 email 與 admin 建立帳號的密碼欄同步補上，使用者不必送出後才被擋（#612）
- 密碼規則升級：設定密碼改為 15–128 字元並加入伺服器端雙層弱密碼檢查（zxcvbn 情境估算＋HIBP 外洩密碼查核），易猜密碼回 422 weak_password、外洩密碼回 422 common_password；既有短密碼登入不受影響（#617）
- 密碼規則錯誤可辨識：所有設定密碼入口在密碼過短／過長時回 422 `password_too_short`／`password_too_long`（訊息內插實際上下限 15／128），同一請求中其他欄位錯誤仍回通用 `validation`，前端不再只能顯示通用錯誤（#684）
- 升級 agents 至 ^0.36.0 並配對 pi-durable／pi-ai／chord／pi-schema 至 ~1.9.0（單向門，SqliteStorage schema v3 自動 migrate）：running task wake 改每 10 秒、prompt section／tool 差量重送省 prompt cache、generation retry 帶 backoff 排程點（pi.live v4）；workers-ai 模型目錄移除 @cf/zai-org/glm-5.3-flash，BYOK 白名單與測試 fixture 改用 @cf/zai-org/glm-5.3（#657）
- E2E CI 擴展為 Chromium、Firefox、WebKit 三引擎矩陣，Chromium 4 個 shard、Firefox 與 WebKit 各 3 個，Playwright 瀏覽器快取改為逐引擎存放，Linux WebKit 因缺 MediaRecorder 跳過兩個按住說話擷取測試
- 改善報告 PDF 的字體層次、行距、分頁與表格排版，並採用與網站一致的視覺配色
- SPA shell: short-TTL preferences cache amortizes the per-navigation D1 read, a missing theme-bootstrap marker now warns instead of silently no-oping (CI smoke-checks the real built shell), and the 503 retry page follows Accept-Language (zh-Hant/en/es); the pre-SPA failure page cannot use the web i18n dictionary (it is server-rendered before the SPA loads), so its trilingual copy lives inline in `bootstrap-shell.ts`.
- 教室與單人對話預設使用蘇格拉底模式：目前模式的完整指示由 hook 載入（首次預設追問）並跨對話壓縮保留，呼叫 `set_mode` 時立即載入新模式，保留具體肯認、適時引導和示意圖安全規則（#951）
- 對話頁的蘇格拉底回覆改為逐句朗讀：串流中每湊滿一句就送語音合成並接續播放，不用等整段回覆完成；送新訊息、中斷或離開頁面時一併取消尚未播放的句子，靜音時完全不送朗讀請求，朗讀失敗仍保留重播提示。朗讀播放管線自 API 層抽出為 lib/audioPlayer.ts（#165④），/api/tts 的 per-IP 限流由每分鐘 30 次放寬為 120 次以容納逐句請求（#485）
- Admin console 的 teacher keys 總覽補上 quota 水位顯示：每個 teacher provider row 顯示本月花費對每月額度的百分比水位（≥80% 轉警示色、無額度顯示「無額度」），管理員可即時看出誰的 key 接近爆量（#360）
- 單行文字省略改為優先省略中段、保留首尾；空間不足時標題省略後段、內文省略前段，內文只剩最後一個詞時改為對該詞省略後段
- web 層 jsdom 測試的 fetch mock 全面對 oRPC contract 驗形（#760）：`apps/web/src/test/helpers.ts` 新增 `contractFetch`／`validateMockResponse`，把每個 API mock 回應依 method＋path 對 `packages/contract` 由 oRPC `appContract` 推導的 REST route 表解析出該 status 的 response schema 後 `safeParse`——新增 `matchApiRoute`／`apiRouteResponseSchema` 純查詢函式（`packages/contract/src/orpc/rest-routes.ts`，支援 `{param}` 萬用比對、positional static segment 優先與決定論 tie-break、query string 剝除、detailed-output 多 status），未宣告的 error status 才回落 `ApiErrorEnvelope` 驗證，未宣告的 2xx/3xx 一律拒絕，查無 API route 直接紅燈；`validateMockResponse` 每次拒絕都累積進 module-level drift collector，`apps/web/src/test/setup.ts` 的全域 `afterEach` 呼叫 `assertNoMockDrifts`，即使 SUT 的 query／router 把 fetch rejection 當一般 API 錯誤吞掉，漂移的 mock 仍會讓該測試紅燈；`isApiPath` 以 `/api` 前綴或契約 route 路徑判定 API（`/apiv1/me` 這類類 API path 會被擋下、`/me` 等無 `/api` 前綴 route 照樣驗，非 API 靜態資產如 `/socrates.glb` 才 pass through），clone／body-used 錯誤與 JSON parse 錯誤分開回報。全部 31 個會 stub `fetch` 的 web 測試檔皆接入同一機制（另有 `contract-fetch.test.ts` 機制測試，含 collector／isApiPath／drift 鑑別測試），並修正在此曝光的既有 mock 漂移：User 缺 `emailVerified`、Topic 缺 `axes`／`classroomId`、Activity 缺 `status`／`finishedAt`、ListedActivity 缺 `mode`／`createdAt`／`finishedAt`、ClassroomSummary 缺 `code`／`url`／`createdAt`、identity summary 缺 `pendingEmail`／`methods`、Notification feed 缺 `unread`、`/api/auth/providers` 應為 `{providers}`、Profile／Preferences／verify-target 回應形狀、admin key mutation 回應缺 `AdminKeyStatus`／`AdminKeyModelEcho` 欄位與 201 status、`signup` 與 `slots` 的 status（201→200／200→201）、`/api/tts` 502 的 JSON content-type、4xx/5xx 錯誤應為完整 `{message, code}` envelope（含 `not_found`／`internal_error`／`bad gateway` 等殘留 fixtures）

### 🐛 Bug Fixes

- 視窗過期測試的確定時鐘抽成共用 stepClock helper：Date.now 以 spy 凍結、由測試整段推進，rate-limit／gateway／identities 九處重複樣板收斂為單一注入點，視窗過期斷言不再與真實時鐘及 workerd 排程競速，CI 整包測試不再偶發失敗（#414）
- 修正語音輸入行為因裝置而異的問題（#428）：麥克風收音固定要求 echo cancellation、noise suppression、auto gain control 全開，不再依賴各裝置／瀏覽器不一致的預設；錄音格式改以 `MediaRecorder.isTypeSupported` 能力探測依偏好順序選定（webm/opus → mp4 → ogg/opus），整段錄音上傳的 MIME 以 `recorder.mimeType` 為準，避免部分裝置以未知格式上傳而轉寫失敗。
- 修正蘇格拉底對話中途岔開話題的問題：挑戰一律扣住辯題與當前案例，案例變體限單一條件改動，學生岔題時留在原題繼續引導。
- 修正 iPadOS Safari 旋轉（橫向→縱向→橫向）後 layout 停留在舊方向的問題：偵測裝置方向軸（直向↔橫向）已改變但 viewport 尺寸未跟著更新時，強制 WebKit 重新排版（reflow），同一軸上的 180° 翻轉不再誤觸；若重排當下 viewport 就已跟上則立即收手，並在頁面從 bfcache 還原時重新校準基準尺寸。
- 設定頁「對話體驗」的聲線選項（長者／自然）先前沒有寫進 `POST /api/tts` 請求，後端也把 `voice_id` 寫死，導致切換聲線後朗讀聲音固定不變。現在做完三段串接：`TtsInputSchema` 新增 `voiceStyle` 欄位（省略時預設 `elder`，值域與偏好設定共用同一組常數）、後端依聲線對應 grok-tts 實際 voice（`elder`→`rex`、`natural`→`eve`）、前端 `lib/speechArbiter.ts` 把 companion 的聲線設定帶進每次朗讀請求；mock 合成音也依聲線調整基頻便於驗證。未知聲線值一律回 `422 validation`，localStorage 內的髒值回到預設聲線。
- 對話回覆在直播 delta 尚未被前端觀察到就完成時（例如 WebSocket projector 把 live 增量與最終 assistant entry 合併進同一個 ops frame，常見於 CI 高負載），朗讀會退化成整段一次性合成；現在 `completePending` 的後備路徑與手動重播一律走句子佇列，逐句送 `/api/tts`（#485）。
- 教師示範路徑走查修正：開始活動（正式與測試）一律帶老師到即時面板、測試對話名單自動更新、開始按鈕在價值軸未完成時說明原因、加入議題集與複製議題有明確成功與失敗回饋、即時面板可回到教室頁、從行事曆預排開始活動後行事曆同步顯示已開始（#571）
- 提高教師即時名單中「尚無語氣訊號」的文字對比，讓標記列和一般列在亮色與深色模式下都更容易閱讀。
- 提升教師即時名單中最後發言時間的文字對比，讓淺色與深色模式下的標記列都更容易閱讀（#622）。
- 報告生成新增可取消的時間預算與有限 cleanup grace，等待 gateway stream／ledger 清理；逐生逐階段 checkpoint 避免整批重複呼叫，timeout 與 stream failure 不自動重試，已完成結果可在生成期限後安全保存，並提供不含學生原文的失敗診斷。Class-report 格式／內容驗證最多呼叫兩次，逾時診斷保留模型 attempt；新 episode 啟動時終止並攔截舊 run，避免被取代的任務繼續計費。
- 老師可直接重新產生無法讀取的報告。重複按下只啟動一次，能正常讀取的報告會保留。
- 補上投影缺口：在 #648 上線後、#685 上線前結束討論的對話，因當時的投影不認得結束事件而在教師即時面板永遠顯示「閒置」。投影 checkpoint 改為記錄 projector 版本（migration 040），舊版本寫入的 checkpoint 會在下一次 drain 從頭重掃並補上 `concluded`／`conclusion_proposed` 事件；即時面板與測試活動 slot 列表都會觸發這次補投影，活動結束後也一樣（#704）
- 儲存帳號偏好後，重新開啟頁面會立即套用最新設定，避免再次顯示已略過的新手導覽（#725）。
- 測試活動建立 slot 時，同一請求的所有 slot 改以單一 INSERT 寫入並以 slot 數快照為條件：同時有其他請求先建立 slot 時整批不寫入並回 409 `conflict`，不再出現回 409 卻已寫入部分 slot 的孤兒列（#736）
- 活動結束後若報告啟動中斷，超過一次執行時限就會顯示失敗，老師可重新產生。
- 報告管線投影失敗 fail-loud：projection drain 或 transcript 讀取失敗使 `transcripts:` setup step 失敗（`tracedStep` 將非逾時錯誤轉為 `report_step_failed`，重試耗盡後報告 `failure_code` 為 `generation_failed`），報告生成終止，不再以 stale／partial transcript 產出報告；`startReport` 在 `REPORT_WORKFLOW.create` 失敗時以 `run_episode` CAS 嘗試把保留列回收為 `failed`：回收成功重拋 `report_launch_failed`，回收本身失敗時記錄後重拋原始 create 錯誤，CAS 未更新（live／遺失 acknowledgement）則不補償並回報 `started`（#737）
- 通知發送、登入方式、教師與管理員 API 金鑰、開課與報告頁的錯誤訊息改以 `ApiError.code` → 三語字典 key 映射顯示（`API_ERROR_KEYS` 窮舉所有 `ErrorCode` 並由測試鎖定），不再直接渲染伺服器端字串；無對應 code 時退回通用 `common_error` 文案（#740）
- Landing 尾段 vermilion CTA 區塊的邀請碼輸入框與按鈕補上鍵盤 focus 可見樣式：移除 join-code 輸入框的 focus:outline-none，並為該反色區塊（bg-vermilion）四個控制項改用 surface 對比的 comic-paper focus ring，修復鍵盤使用者在轉換位置失去焦點可見性的 a11y 回歸（WCAG 2.4.7）（#748）
- 修正 Windows 文件檢查誤把歷史 changelog 連結當成現行文件引用的問題。
- 修正邀請碼無效頁面的兩個問題（#764）：大標題不再顯示「即將開始」與下方「邀請碼無效」矛盾，改為「無法加入」；「返回」不再固定導到 landing 頁最上方——已登入者回 `/classrooms` 重新輸入邀請碼，未登入者回上一頁（直接開連結進來則回首頁）。三個入場頁（`/join/:code`、`/join/a/:token`、`/join/i/:token`）的無效與已結束畫面行為一致，`/join/i/:token` 缺少的返回鈕已補上。
- Email 驗證流程四項修正（#779）：「請先驗證信箱」擋頁改為水平置中並沿用登入頁的品牌視覺，且顯示驗證信寄送的 email 與打錯信箱時的處理方式；`/verify-email` 不再出現側欄與新手導覽，並顯示連結所屬帳號的名稱與 email（附「非本人請勿驗證」提醒）；在其他分頁完成驗證後，原分頁會自動解除擋頁（`me` 於未驗證時輪詢＋分頁聚焦時同步）；`/forgot-password` 與 `/reset-password` 一併套用相同版式。
- 修正班級與單人對話未記住日文的問題。瀏覽器提供格式錯誤的語言標籤時，介面會繼續比對下一個偏好。日文和西文在模擬對話中也能收到同語言的回覆（#786）。
- 修正首頁頂欄鍵盤焦點遭裁切、收合時仍可操作，以及西班牙文邀請碼提示顯示不全的問題。
- 修正切換介面語言後，教室題目及說明仍顯示原文的問題。新舊題缺少譯文時會自動補譯，完成後更新畫面。教師也可在議題集中預覽三種語言的版本與翻譯狀態。
- 課堂對話開場改為面向學生的引導訊息，討論命題以帶標籤引文呈現，不再以蘇格拉底名義重述題目素材（#804）
- 多模式蘇格拉底對話的追問與挑戰聚焦原辯題。學生提出其他哲學議題時，帶回原問題並保留背景查證，不因換題而回報違規（#910）。
- 單人報告會分辨學生修正條件、質疑提問和未回答的情況，並用中性語氣說明推理過程。
- 教室頁「活動紀錄」不再重複顯示進行中的目前活動；活動結束後會列入活動紀錄並提供報告與回顧對話連結（#928）
- 「背景運行中」頁面套用與其他頁面一致的主題，生成中的任務只顯示一次進度；新頁面預設套用網站主題
- `POST /me/avatar`、`DELETE /me/avatar`、`POST /me/password`、`POST /me/email/change`、`POST /me/identities/email`、`DELETE /me/identities/{method}` 的寫入限流從 per-IP 改為 per-user（contract `RestMeta` 宣告 `perUser`，以 userId 分片至 RateLimiter DO，limit 不變）：大型學校共用 NAT 出口 IP 時不再互相誤傷；未登入／token 制端點維持 per-IP（#821）
- CI 的 actions/cache 從 v4(Node 20 runtime,已棄用)升級到 v6(Node 24 runtime),actions/setup-python 從 v5 升級到 v7,消除 runner 的 Node 20 棄用警告;Node 20 於 2026-09-23 從 GitHub runners 移除
- 修正暗色主題錯誤訊息與焦點外框的對比度：改用受主題對比閘門涵蓋的 ember 色，讓主題對比測試自動涵蓋所有 accent token，並以允許清單限制 vermilion 僅能用於 bg-* 實心填充（#624）
- 課堂對話的討論命題固定顯示為對話第一則，送出第一句後仍可隨時回看（#771）
- E2E session setup：偏好對齊 PATCH 改為 429 有限退避重試（尊重 Retry-After）並跳過與已儲存偏好相同的 no-op PATCH，避免 seeded 帳號在同一 shard 內打滿 per-user 15/min 限制（#866）（#868）
- 修正 #865 在 landing CTA 加入的服務條款／隱私權連結缺少可見鍵盤焦點環的問題：LegalLinks 連結預設帶上 comic-paper/comic-ink 雙色 focus-visible 環（對 vermilion 與 paper 底色皆有 ≥3:1 對比），並擴充 landing CTA 焦點環單元測試與 e2e 鍵盤 Tab 測試涵蓋這兩個連結。
- 修正首頁與登入頁在窄螢幕破版（英文與西文版尤其明顯）：首頁「登入」「免登入試用」並排放不下時改為上下排列、不再超出畫面，登入頁的試用與切換註冊按鈕不再蓋住文字或超出方框，已登入時的「返回」按鈕不再被公告按鈕蓋住（#788）
- 修正正式站發佈流程因 pull_request 事件使用 refs/pull/<N>/merge 而被 production environment branch policy 拒絕的問題：release.yml 改由 main push（chore(release): 標題）觸發，並為 deploy.yml 補上支援指定 ref 的 workflow_dispatch
- 蘇格拉底模式改為 Sticky Skill + Hook：每一輪由 hook 載入目前模式（首次預設追問）的完整指示與四語切換提示，所有工具保持可用；呼叫 `set_mode` 時新模式立即在同一輪載入，舊輪次的工具結果一律抽離為一行痕跡。移除每輪強制兩段式選模式、`tool_choice` 強制與漏選警告，回覆不再要求每則重複宣告模式（#951、#954、#961）
- Sticky 模式跨對話壓縮保留：hook 在模型視窗遺失 `set_mode` 宣告時改由 durable `app.socrates_mode` entry 還原目前模式，並在同一輪已載入完整指示時不再重複注入 skill 本文；教師即時面板對已發言但未宣告模式的學生顯示預設追問，而非「尚未宣告」（#912、#951）
- 老師用邀請碼加入自己的教室不再被寫入學生名冊或活動參與者：三條加入路徑（班級碼、活動邀請、班級邀請）對老師本人回 kind = 'teacher' 並由前端提醒後導向教室頁；migration 045 清除既有老師名冊列（並對進行中活動移除其 member-kind participant），報告名冊讀取時排除殘留的 member-kind 老師參與者列（保留測試模式示範槽位與訪客列；涵蓋已完成活動的報告重跑），老師兌換班級邀請的回應不再帶入槽位列的參與者欄位，名冊成員數只計學生，D1 trigger 在儲存層防止老師再被寫入 members（#772）

### 📚 Documentation

- 語音管線升級路徑存底：CF catalog 盤點（Flux／smart-turn-v2／grok-voice）與 zh-TW TTS 候選排序，觸發條件＝實測 grok-tts zh-TW 品質失敗才替換，不預做（#752）
- Retire the docs/ tree into lean agent skills with a docs:check layout gate, move generated API specs to packages/contract/specs, and pair every AGENTS.md rule with its enforcer

**Full Changelog**: https://github.com/ntnu-swe-2026-team4/socrates-classroom/compare/v1.0.0...v1.1.0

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
