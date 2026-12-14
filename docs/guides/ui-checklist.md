# UI Review Checklist（介面審查清單）

所有含 UI 變更的 PR 在 Self-review 時 MUST 逐項檢查本清單，並於 PR template 的「自我審查」勾選 `UI 變更已遵循 checklist`。關鍵字 MUST／SHOULD 依 RFC 2119 解讀；不適用的項目 MUST 在 PR 說明理由，不得静默略過。

Agent 輔助：下列各節對應 repo 內的 agent skills（`.agents/skills/`），可用它們自動化審查——

| 清單章節                 | Agent skill                                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| §4 A11y 與 dark mode     | [`a11y`](../../.agents/skills/a11y/SKILL.md) — WCAG 2.2 A/AA 掃描與自動修復                                        |
| §2 RWD／§3 i18n／§4 對比 | [`web-design-guidelines`](../../.agents/skills/web-design-guidelines/SKILL.md) — Web Interface Guidelines 合規審查 |
| §6 效能                  | [`web-perf`](../../.agents/skills/web-perf/SKILL.md) — 載入效能、Core Web Vitals 與 Lighthouse 審計                |
| 新版面設計               | [`frontend-design`](../../.agents/skills/frontend-design/SKILL.md) — 視覺方向與排版                                |

## 1. 關鍵使用者路徑（Critical user paths）

- 學生路徑可用：`/ -> /join/:code`（姓名 + ToS）`-> /dialogue?activityId=...`。
- 老師路徑可用：`/login -> /classrooms`（New class dialog）`-> /classrooms/:id -> /t/live/:id -> /report/:id`。
- guards 對直接輸入 URL 正確 redirect，不會停在空白或錯誤頁。

## 2. RWD（響應式）

- 2560 / 1280 / 768 / 390 px 四個寬度走訪每個被更動的 route，零水平 overflow。
- MUST 以視覺檢查 2560 與 390 兩端；長內容與 CJK 換行不破版。
- 樣式使用 Tailwind v4 utilities 與 `@theme` CSS variables（`src/index.css`），MUST NOT 寫死色值。

## 3. i18n（多語系）

- 新增或修改的使用者可見字串與 `aria-label` MUST 全部經過 `apps/web/src/i18n/index.ts` 的 `t()`，catalog 為 `apps/web/messages/{locale}.json`，每種語言的 key 集合 MUST 完全一致（`tsc` 與 `apps/web/src/test/i18n.test.ts` 強制檢查完備性）。新增語言的流程見 [`add-language.md`](./add-language.md)。
- `<html lang>` 與當前 locale 同步。

## 4. A11y 與 dark mode（無障礙與深色模式）

- 鍵盤可完整操作；focus 管理正確（modal 關閉後回到觸發元素等）。
- 載入與非同步狀態標記 `aria-busy` / `aria-live`；遵守 `prefers-reduced-motion`。
- 深色模式對比可讀；hover 與 focus indicator 清晰一致。

## 5. 互動邊界（Interaction edges）

- abort → resend、double-submit、interrupt 均安全；join `draft` race 行為正確。
- 長內容（長連結、長假名、多行論點）不造成 overflow 或裁切。

## 6. 效能（Load performance）

- 注意 route payload 大小與 lazy loading；新增大型資產（如 `public/story/`、`src/lib/socrates/socrates.glb` 等重物件）前 MUST 評估下載成本與載入時機。
- 使用者互動有即時回饋；慢的工作（報告生成、PDF 匯出）MUST 顯示進行中狀態。

## 7. 跨瀏覽器（Cross-browser）

- Firefox 為開發預設；涉及 voice 路徑（語音輸入／播放）與 three.js（立場星圖）的變更 MUST 在 Chrome 與 Safari 複驗。

## 8. Console（主控台乾淨）

- Production code 零 `console` 呼叫／錯誤／警告（`apps/web/src` 由 Biome `suspicious/noConsole` 強制）。

## 9. Markdown 安全（Markdown safety）

- 渲染使用者內容只可用 `react-markdown`；MUST NOT 加入 `rehype-raw`（Biome 強制），避免 XSS。
