# 前端架構

> 更新日期：2026-12-12
> 前端架構 SSOT：產品形態、route map、技術棧、契約層與互動設計。功能存在性見 [`reference/features.md`](../reference/features.md)，API 契約見 [`reference/api-contract.md`](../reference/api-contract.md)。

## 1. 產品形態

- AppShell icon rail 提供首頁、提問和教室。提問頁從登入帳戶開啟單人對話。
- 語音為主、文字並行。
- 學生零配置：名字唯一必填；ToS 勾選屬入場流程（維持 guest-first）。

## 2. Route map

```mermaid
flowchart LR
    subgraph student[學生]
        A["/　Landing 故事頁"] -->|"免登入試用"| T["/try　訪客試用對話"]
        A -->|"點邀請連結/QR"| B["/join/:code　入場頁"]
        B -->|"名字＋ToS"| D["/dialogue　對話頁 ★"]
    end
    subgraph teacher[老師]
        A -->|帳號| C["/login"]
        C --> E2["/classrooms　建教室（New class 對話框）"]
        E2 --> E["/classrooms/:id　議題集＋開活動"]
        E -->|"產生連結→學生 B"| F["/t/live/:id　即時面板"]
        F --> G["/report/:id　報告頁"]
    end
    D --> G
    C --> H["/settings　語言＋登入方式"]
    subgraph rail[rail 可達]
        J["/home　首頁"] --> K["/classrooms　教室列表"]
        K --> L["/classrooms/:id　教室詳情"]
        V["/join/i/:token　班級與活動邀請"] --> L
        V --> D
        K -->|"我的報告"| G
        J --> O["/chat　提問"]
        O --> P["/chat/:chatId　單人對話"]
    end
    A -.-> J
    subgraph admin[管理員]
        I["/admin　Admin console（總覽／使用者／Provider／系統題／稽核日誌／通知）"]
    end
    subgraph recovery[密碼找回]
        M["/forgot-password　申請重設信"] -->|"信中連結"| N["/reset-password　設定新密碼"]
    end
    subgraph verify[Email 驗證]
        R["/verify-email　驗證信箱"] -->|"成功後"| J
    end
    C -.->|"註冊後寄驗證信"| R
    N --> C
```

| #   | Route                             | 頁面                         | 誰用                               | 畫面上只有                                                                                                                                                                                                                                                                                                             | 對應                  |
| --- | --------------------------------- | ---------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| 1   | `/`                               | Landing／故事頁              | 所有人                             | 故事動畫＋首屏並排「登入」／「免登入試用」（`/try`）CTA，捲離首屏後移至右上角頂欄（#743、#770）                                                                                                                                                                                                                        | #83、#743             |
| 2   | `/join/:code`                     | 入場頁                       | 學生                               | 主題預覽＋名字＋ToS 勾選；帳號註冊（選用）同頁，註冊屬入場流程                                                                                                                                                                                                                                                         | #66、#70、#67         |
| 3   | `/login`                          | 帳號登入                     | 老師／回訪者                       | dithered colonnade（#178）：email 登入＋註冊（name 必填）＋SSO 按鈕按 provider 探測＋忘記密碼入口（#230）＋公告欄（行動版改為「大聲公」公告中心，未讀以閃爍紅點提示，未登入者已讀狀態存於 localStorage）＋邀請碼入場＋「免登入試用」卡；登入／註冊以卡片縱軸翻轉切換（#770）；admin 由 guard 導 `/admin`。訪客不經此頁 | #67、#178             |
| 4   | `/classrooms`（New class 對話框） | 建教室（#185 取代 /t/setup） | 老師                               | 名字輸入→建立後直達教室頁；議題集（自訂／AI 生成候選）與開活動在教室頁（row 11）                                                                                                                                                                                                                                       | #77、#66、#135、#185  |
| 5   | `/dialogue`                       | 對話頁 ★                     | 學生；`slot` 參數供老師開測試 slot | 主題標題＋對話流＋按住說話＋文字框＋頭像（DialogueView 元件：頭像側欄可收合）；查詢／順帶一問（#121）／STT／TTS 內嵌於此                                                                                                                                                                                               | #68、#69、#76、#134   |
| 6   | `/t/live/:id`                     | 即時面板                     | 老師                               | `live`：前景每 5 秒更新名單，依標記及狀態排序，支援搜尋、篩選、分頁與新標記提示；`test`：1–6 個 slot；結束活動需確認                                                                                                                                                                                                   | #73、#134、#182       |
| 7   | `/report/:id`                     | 報告頁                       | 老師＋學生（看自己）               | 群體：維度漸展星圖＋分群（老師勾選時附假名認真度表）；單人：論點總結＋認真度＋六角圖；老師另有認真度可見性勾選列（#267）；同頁兩視角、去識別化                                                                                                                                                                         | #74、#78、#79、#72    |
| 8   | `/settings`                       | 設定                         | 老師                               | 分區導覽：帳號與登入方式（`GET /api/me/identities` 列表、re-auth 後綁定／解綁 email 與 SSO，#138）／介面語言／教室視角偏好（per-device，#213）／對話體驗／API keys。學生經 account sheet（名字顯示＋登出）                                                                                                             | —、#138               |
| 9   | `/home`                           | 首頁                         | 所有人（rail）                     | greeting＋教室統計/動態                                                                                                                                                                                                                                                                                                | PR #108               |
| 10  | `/classrooms`                     | 教室列表                     | 登入帳戶（rail）                   | 班級清單、舊邀請碼入口與跨班級的「我的報告」；預設視角為 client-side 偏好（per-user `localStorage`，刻意不跨裝置同步，#213），`beforeLoad` 將無參數的 `/classrooms` 轉址成已解析的 `?view=`（URL 為單一事實來源；只有 rail 與設定頁的明確選擇會寫入偏好，`?view=` 深連結屬於讀取而非選擇）                             | #187、#213            |
| 11  | `/classrooms/:id`                 | 教室詳情                     | 成員                               | 主題／公告／討論區／成員。老師管理議題、活動及邀請，學生參與活動、討論及查看報告                                                                                                                                                                                                                                       | #187                  |
| 12  | `/admin`                          | Admin console（tabbed）      | 管理員                             | #185：總覽（`GET /admin/overview` 帳號層計數）／使用者（建立＋停用，create-password masking）／Provider 管理（#360，admin keys＋ZDR）／稽核日誌（#359，`GET /admin/actions` 依時間與對象篩選）／通知（NotificationComposer）。ops 維度（通道健康、水位、違規）屬 #80（P1，blocked on #63）                             | #185、#359、#360、#80 |
| 13  | `/forgot-password`                | 申請重設密碼                 | email 帳號使用者                   | email 欄位＋送出；送出後一律顯示相同的確認訊息（不透露帳號是否存在）。登入頁「忘記密碼」入口（#178）                                                                                                                                                                                                                   | #230                  |
| 14  | `/reset-password`                 | 設定新密碼                   | 收到重設信的使用者                 | 從 `#token=` 讀 token；新密碼欄位＋送出；成功後從網址移除 token 並提供登入連結，token 無效時提供重新申請連結                                                                                                                                                                                                           | #230                  |
| 15  | `/chat`                           | 提問                         | 登入帳戶（rail）                   | 首問 composer、建議問題與對話歷史                                                                                                                                                                                                                                                                                      | #186                  |
| 16  | `/chat/:chatId`                   | 單人對話                     | thread 擁有者                      | 共用 DialogueView 和 BTW，歷史側欄提供搜尋、改名與刪除                                                                                                                                                                                                                                                                 | #186                  |
| 17  | `/join/i/:token`                  | 教室邀請                     | 受邀者                             | 預覽邀請。需要帳號時可登入或註冊，明確接受後導向該班或活動                                                                                                                                                                                                                                                             | #187                  |
| 18  | `/verify-email`                   | 驗證信箱                     | 收到驗證信的使用者                 | 從 `#token=` 讀 token，按「驗證這個信箱」才送出（apps/web 禁用 `useEffect`，不自動觸發）；成功後從網址移除 token 並提供回教室連結，token 無效或過期時提示並同樣提供回教室連結                                                                                                                                          | #259                  |
| 19  | `/try`                            | 訪客試用對話                 | 未登入訪客（已登入導 `/chat`）     | 自動呼叫 `POST /api/solo/guest` 啟動 `SoloChat` 試用對話，頂欄顯示「試用模式」提示列與登入保存入口；共用 DialogueView，附範例提問與「開新對話」按鈕                                                                                                                                                                    | #743                  |

系統題管理分頁使用 `/admin?tab=topics`，並接入[系統題 Admin API](../reference/api-contract.md#管理員系統題632)。

教室摘要、活動歷史、議題集、對話、邀請與報告各自依請求語言區分 query key。老師可在議題集單獨預覽譯文，開活動的選題清單仍跟隨介面語言。變更介面語言時，預覽也切回新的介面語言。教室事件透過共用 query key prefix 讓各語言的活動歷史一起失效。

有未完成譯文時，query 的 `staleTime` 為 0，切回該語言會立即重新讀取。前景 query 只要有 `pending` 就每 15 秒檢查一次。只剩 `failed` 時改為每 5 分鐘檢查，讓已開啟的畫面能收到重試結果。譯文齊備或失去讀取權限時停止 polling。

單人對話的 `StartChat` 建立 thread 後以 history state 傳遞首問與 `operationId`。`DialogueView` 收到 WebSocket view 後送出首問，收到 `accepted: true` 的 submission receipt 後清除 history state；若被拒絕則保留 state 供重試。若在 receipt 前斷線，重連後沿用相同 `operationId`。REST 和 WebSocket 契約見 [API contract](../reference/api-contract.md)。

教室使用 `?tab=` 保存站內分頁，桌面以左側導覽顯示，窄螢幕改成上方導覽。各分頁以 infinite query 讀取 cursor pagination。教室事件在 `ready` 或資源變更時 invalidate 對應 queries，重連後再讀 REST。發文送出失敗時保留 draft 與 idempotency key。邀請依 server 回傳的 scope 顯示接受流程，OAuth 登入後回到原邀請頁。REST 與事件契約見 [API contract](../reference/api-contract.md)。

Journey：學生 `1→2→5→7`；老師 `1→3→4→6→7`；回訪 `9/10→5 或 7`（關掉瀏覽器後可從教室列表回到進行中活動）。

非頁面：查詢（融入對話流，#76）、順帶一問（`BtwPanel` 右側欄，與查詢面板互斥；`useBtw` 另開一條 WS 綁 side session，session id＋fork 點存 sessionStorage 供重整後接回，#121）、違規偵測（背景）、ToS 文本管理（admin 一環）、表情（判斷層驅動頭像）。

## 3. Stack（版本 2026-11-04 查證）

| 層           | 選擇                                                                           | 查證版本                                                     | 備註                                                                  |
| ------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------ | --------------------------------------------------------------------- |
| UI framework | React + **React Compiler**                                                     | 19.3（19.3.0 2026-09-09）／Compiler 1.0（2025-10-07 stable） | Compiler 自動 memoization；鎖精確版本                                 |
| Build        | **Vite 8**（Rolldown）                                                         | 8.0（2026-03-12；Rolldown 1.0 2026-05-07）                   | 單一 Rust bundler；與 `@cloudflare/vite-plugin` 相容                  |
| Router       | **TanStack Router**（file-based）                                              | 1.170.46（2026-10-22）                                       | 型別安全 search params（入場碼、報告視角）                            |
| Server state | **TanStack Query**                                                             | 5.104.5（2026-10-19）                                        | route loader + `ensureQueryData` 沿用現有模式                         |
| Components   | 手寫 primitives（`components/ui.tsx`，cva＋tailwind-merge）                    | —                                                            | 無第三方元件庫依賴；shadcn 目錄已隨 v3 退役                           |
| Styling      | Tailwind CSS 4                                                                 | 既有                                                         | `@tailwindcss/vite` 已在用                                            |
| API client   | **oRPC client（`@orpc/openapi-client`）**                                      | 1.17.3                                                       | client 由 contract 推導（typed fetch）；見 §4                         |
| i18n         | 手寫 typed dictionary（`Record<MessageKey,string>`＋`useT()`）                 | —                                                            | in-place 語言切換（不換頁、保留 React state）已實測；三語編譯期完整性 |
| 動畫         | three.js（頭像）、sprite sheet `<canvas>` 播放器（rAF 共用 `createFrameLoop`） | 既有                                                         | #83 明訂不從頭重做動畫；lottie-web 已隨故事頁 sprite 化移除           |

資產管線：頭像模型以 gltfpack 壓縮——`npx gltfpack -i src/lib/socrates/socrates.glb -o out.glb -cc -kn -vp 16 -vn 16 -vt 16 -vc 16`（7.9MB → 1.8MB，2026-11-05）；`scene.ts` 掛 `MeshoptDecoder` 解壓。每次更新模型後重跑，並驗證 `targetNames`（41 個 viseme／blink／brow morphs）與嘴型動畫存活。landing 故事頁（`src/routes/index.tsx`）以預渲染 WebP sprite sheets（`public/story/`）於 `<canvas>` 播放，更換素材時須同步 bump `ASSET_VERSION`。

不採用：tRPC（非 REST、client ~12KB）；Hono RPC `hc`（server shell 已於 #730 全數改為 oRPC contract-first，單留一個 client 通道反而分叉）；Elysia（Bun-locked，Workers 不可用）；TanStack Start（1.0 於 2026-10-13，SPA 對 single-Worker 部署更合）；Paraglide JS 3（官方明文 in-place locale transition preserving React state 屬「評估 runtime 替代品」的形狀——本產品核心互動為對話中切語言，2026-11-05 查證 paraglidejs.com/react）。

PDF export 使用 dynamic import 載入 pdfmake，字型僅在匯出時下載，以 [Vite asset URL import](https://vite.dev/guide/assets.html#importing-asset-as-url) 產生含 content hash 的 `/assets/` URL，沿用 `_headers` 的一年 `immutable` cache。正文、姓名、議題、軸名稱與 SVG labels 一律使用 Noto Sans TC Regular 400；固定的多語標題與標籤使用 Noto Serif TC SemiBold 600，呼應頁面的 serif 標題。兩份都是保留 upstream 完整 cmap 的 static WOFF，不以 UI 字串 subset 裁掉使用者文字所需的字元，也不以同一份 variable font 假冒不同字重。

字型來源與產物（2026-12-08 驗證）：

| Asset                       | Upstream source                                                                                                                                   | Weight | Bytes     | cmap code points |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------- | ---------------- |
| `NotoSansTC-Regular.woff`   | [Google Fonts `3be1884`](https://github.com/google/fonts/blob/3be1884c48c3e45b52ecc725676a08f87776373e/ofl/notosanstc/NotoSansTC%5Bwght%5D.ttf)   | 400    | 4,277,192 | 20,745           |
| `NotoSerifTC-SemiBold.woff` | [Google Fonts `8b0a1d0`](https://github.com/google/fonts/blob/8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5/ofl/notoseriftc/NotoSerifTC%5Bwght%5D.ttf) | 600    | 5,883,572 | 20,748           |

轉製使用 FontTools 4.69.1：以 `TTFont(source)` 開啟，呼叫 `instantiateVariableFont(font, {"wght": weight}, inplace=True, updateFontNames=True)`，設定 `font.flavor = "woff"` 後 `save(target)`；驗證輸出不含 `fvar`、`OS/2.usWeightClass` 等於目標 weight、cmap 與各自 source 完全一致。兩份 SIL OFL 隨 `public/NotoSansTC-OFL.txt` 與 `public/NotoSerifTC-OFL.txt` 發佈。首次完整匯出最多下載 10,160,764 bytes，較原先 11,941,968 bytes 減少約 15%。採 WOFF 而非 TTF 以減少傳輸；實測 WOFF2 在目前 pdfmake/fontkit 組合無法有效 glyph subsetting，少量文字即產生約 19 MB PDF，因此不採用。

PDF 採 A4、獨立於螢幕主題的淺色列印配色，從 `index.css` 的 comic tokens 與 `stance-base-*` tokens 讀取顏色；這些 tokens 以 Tailwind `@theme static` 保證可供 JavaScript 讀取。群集的點、輪廓與中心記號使用淺色主題共用的 base tokens，避免把深色模式的淡色畫在白紙上。正文 10.5 pt，pdfmake `lineHeight: 1.18` 搭配字型 metrics 的實際 baseline distance 約 17.9 pt。以 `pageBreakBefore` 保留標籤、說明與依據開頭在同頁，長段落仍可跨頁；認真度表格使用重複表頭。每位學生以獨立 document section 起頁並帶有身分頁首，頁尾顯示匯出種類與全檔頁碼。

語音模式的 VAD 同樣只在需要時下載（#758）：`vadSegmenter` chunk（gzip 約 118 KB）在第一次切到語音模式時才 dynamic import，載入後整頁共用；ONNX Runtime 的 `ort-wasm-simd-threaded.wasm`（約 14.8 MB，gzip 約 3.9 MB）與 `.mjs` 以 Vite `?url` 產生含 content hash 的 `/assets/` URL。`@ricky0123/vad-web` 以「目錄前綴＋固定檔名」載入 AudioWorklet 與 Silero 模型，無法套用逐檔 hash，因此由 `apps/web/dev/vad-assets-plugin.ts` 以兩檔內容的 SHA-256 產生 `/assets/vad-<hash>/` 目錄（dev server 以 middleware 提供、build 時 emit），同樣沿用 `_headers` 的一年 `immutable` cache，升版後也不會讀到舊檔。不使用套件預設的 CDN 路徑。VAD 的 `AudioContext` 只在收音期間 `resume`，放開後 `suspend`。

## 4. 契約層（前後端溝通）

```mermaid
flowchart LR
    CONTRACT["packages/contract（Zod schema + 報告型別 + WS 協定）"]
    ORPC["packages/contract/src/orpc（oRPC contract + RestContext）"]
    WEB["apps/web/src/api（oRPC client + WS client）"]
    CONTRACT --> ORPC
    CONTRACT --> WEB
    ORPC --> WEB
```

7-package 垂直邊界（#498 修訂，#527 拍板）：`contract ← lib（kernel 原語）← gateway（模型閘道）← { auth, agent（pi runtime）← { classroom, dialogue } }`，`apps/server` 為唯一 composition root。

- 單一 transport 通道（#264，#730 修訂）：所有 method 走 oRPC client（`OpenAPILink` 指向同源 `/api`）＋`unwrap`——request 驗證由 oRPC contract schema 在 server 端執行（envelope 同 `fail(422, "validation")`），手寫 `raw()` fetch 已移除
- RPC：web 只 `import type` contract 物件（零 runtime 依賴於 server 套件），契約變更於編譯期反映；client 於 runtime 由 contract 推導
- 語言覆寫：per-call `context.lang` 經 link 的 `headers` callback 轉成 `Accept-Language`（取代舊 query string `lang` 參數）
- **對話不走 RPC**：WebSocket `/agents/chat/:name`（R7）；訊息型別由 `packages/contract/src/ws.ts` 定義、transport parser 與 mechanics 見 `packages/dialogue/src/ws/protocol.ts` 和 [`pi-durable.md`](./pi-durable.md)；客戶端以 `applyImmutable` 套用 chord ops
- Auth：cookie `credentials: "include"`；`Accept-Language`
- Mock：server 端 `LLM_PROVIDER=mock`（faux provider）；web 端無 client-side mock 模式

## 5. 語音路徑（對話頁內建）

- 輸入：所有瀏覽器同一路徑——`getUserMedia`／`MediaRecorder` 錄音，放開後上傳 server STT（whisper）。不使用 Web Speech API：Chrome 實測會在連續說話約 20 秒後停止回傳結果、不觸發 `end`，定案時也會砍掉預覽過的尾字，前端拿不到它沒回傳的字（#688）
- 逐句轉寫（#758）：切到語音模式時才 dynamic import 瀏覽器端 VAD（Silero VAD v6，`@ricky0123/vad-web`＋`onnxruntime-web` wasm）。收音中偵測停頓，靜默 ≥1 秒即切段，每段以 16 kHz 16-bit WAV 送 `POST /api/stt`，結果依講話順序顯示在輸入區；放開時講到一半的那段一起送出，所有段落回來後依序以空白串接成一則訊息。VAD 沒偵測到說話的時間不送轉寫
- 整段錄音（`MediaRecorder`）在每次收音都同時進行，作為保底：VAD 尚未載入或載入失敗、啟動逾時（3 秒）、整次收音沒處理到任何音訊、任一段轉寫失敗，或 VAD 晚於錄音 300 ms 才接上且一接上就是說話中（開頭可能漏字）時，改送整段錄音，內容不會因 VAD 遺失
- 輸出：TTS 保證路徑＝server-side（依據見 [`overview.md`](./overview.md) §1）
- 頭像嘴型由 speaking 狀態驅動；表情由判斷層 choice 驅動（#90 後）

## 6. 設計 patterns（2026-11-04 查證）

### 對話頁

- 語音不接管全屏：頭像舞台與文字回應同屏共存（Gemini Live inline 範式；ChatGPT 同年移除獨立語音介面）
- 麥克風與朗讀共用同一輸出通道：任何收音開始（含 hold-to-talk）皆先終止進行中的朗讀（barge-in，#315），由 `VoiceInputController` 在收音起點統一仲裁
- 頭像＝狀態機：listening（微 pulse、追蹤麥克風振幅）／thinking（獨立動畫）／speaking（追蹤 TTS 振幅）；單一 pulse 語法讓 barge-in 可見
- mute 而非 pause（Doubao 數據：56% 採用、次日留存 +2.23%）；打斷需明示（tap to interrupt）
- 收音中顯示「聆聽中…」與振幅，每段講完即在輸入區顯示已轉好的文字（#758）；放開後若仍有段落在轉寫則顯示「轉成文字中…」，全部完成後直接送出為訊息
- streaming 紀律：不逐 token 動畫；caret hard blink（`steps(2)`）；shimmer 僅限狀態行；`aria-busy`＋句批次 `aria-live`；上捲釋放 auto-scroll
- 空狀態：開場題大字置中＋prompt 按鈕（非純文字，NN/g 2026）
- CJK 排版：行高 ≥1.7；中英混排微調拉丁字比例（Typotheque）

### 教師面板

- 成員分頁及即時面板的學生列以 `ClassroomMuteStatus` 顯示班級禁言與封禁狀態。老師可分別設定與解除兩種處置，送出後以 TanStack Query 更新名單。對話頁收到 `ClassroomMuted` 或 `ClassroomBanned` 時更新輸入狀態。暫時禁言每五秒或到期時重查，以較早者為準。無期限封禁暫停輪詢，重新開啟頁面、回到分頁或網路恢復時重查。入班與討論區遇到 `classroom_banned` 時顯示閱讀權限提示。
- admin 在 `/admin?tab=users` 輸入教室 ID 或同站教室連結，確認後才讀取該班名稱與處置對象。這裡沿用 `ClassroomMuteStatus` 和 `MuteHistory`，不需加入教室。變更輸入時清除上個教室的操作介面。對象及操作者使用顯示名稱，已載入的同名帳號加上序號區分，查無名稱時顯示當地語系的替代文字。禁言與封禁理由只需摘要，避免貼入對話原文。
- 老師展開 `MuteHistory` 才載入[處置紀錄](../reference/api-contract.md#44-班級暫時禁言與封禁572)。班級頁分別載入禁言與封禁清單。單人報告的 query key 包含 `activityId` 和 `participantId`，每頁只呼叫一次 `activity.moderation`。切換學生會關閉面板，收合時清除該份查詢快取。

- Student grid：一生一卡（status pill／struggling flag／最新發言摘要），例外置頂
- Flag 用 amber（非紅）＋icon 並用——非懲罰性；3 秒 glanceable
- Activity feed 側欄與 grid 互補（monitor → notice → decide → act 循環）

### 組件與 motion

- 起底：shadcn chat primitives（MessageScroller／Message／Bubble）或 assistant-ui primitives；AI Elements 已併入 shadcn（2026-11-04 查證），不基於它新建
- Motion 預算＝單次 message entrance＋caret＋頭像持續動畫，此外不加；全面 `prefers-reduced-motion`；View Transitions（92.9% 支援）不用於 LCP 敏感路由
- 單行文字省略一律經 `Truncate`（`components/ui.tsx`，邏輯在 `lib/ellipsis.ts`），呼叫端保留 `truncate` class 負責版面、以 `kind` 區分 `title` 與 `body`。第一優先為 middle ellipsis（保留首尾）；首尾任一側少於 `ELLIPSIS_MIN_SIDE` 個 grapheme 時改用 fallback：`title` 省略後段、`body` 省略前段；`body` 的最後一個詞（以 `Intl.Segmenter` word granularity 判定）也放不下時，改為對該詞省略後段。CSS `text-overflow` 沒有 middle 值（2026-12-13 查證），寬度以 `ResizeObserver`＋`OffscreenCanvas` `measureText` 量測、以實際 DOM 寬度校正比例；完整原文保留在 DOM（`opacity-0`）供 screen reader、選取與 `title` tooltip 使用。原生 `<select>` 與含 rich content 的片段不適用，維持 CSS 省略

### 避免

全屏語音接管、逐 token 動畫、spinner 當思考狀態、強制 pin 底部、pause 按鈕、AI 同質化樣板（紫漸層／灰卡堆疊）、CJK 行高 <1.7、紅色大面積 flag、硬 sidebar、空首屏（logo＋textbox）。
