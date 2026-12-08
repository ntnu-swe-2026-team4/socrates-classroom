# 帳號與權限模型

> 更新日期：2026-12-08
> 本文件定義帳號、關係角色、訪客生命週期與驗證語意。API 形狀與授權矩陣見 [`reference/api-contract.md`](../reference/api-contract.md)（§1.1、§2）；系統拓撲見 [`overview.md`](./overview.md)；SSO 設定見 [`guides/sso.md`](../guides/sso.md)。

## 1. 核心設計原則

- 單一使用者可同時成為多個班級的學生，亦可同時管理多個班級。
- 伺服器**不記錄 teacher／student mode**（Discord 式關係模型）：任何登入帳號建班即成為該班的 `teacher`；`student` 由班級邀請關係產生、`guest` 由活動邀請產生且僅限單次活動。前端「教師／學生視角」純屬 client-side 導覽偏好（`localStorage`），不承載授權語意。
- 教師可在班級內開啟「測試模式」活動，以多個平行 slot 獨立演練對話與報告流程；測試活動對學生不可見。
- 訪客無須註冊帳號即可於首頁一鍵開始單人試用（`socrates_guest` cookie，24 小時有效，不建立 `users` 列）或參與受邀活動（`socrates_participant` cookie，活動結束後失效）。
- **訪客 BYOK 成本護欄（#743）**：所有訪客流量——包含單人試用訪客與教室活動內的 `kind = 'guest'` 參與者——MUST NOT 消耗任何 `teacher_keys` 或 `admin_keys`（BYOK），gateway MUST 以 `platform:<trafficClass>` scope 只走平台內建 binding（測試環境走 mock）。

## 2. 詞彙與實體模型

| 詞        | 定義                                                                                                                                      |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `user`    | 正式帳號（`users`）；任何登入 `user` 皆可建班與開活動，建班即為該班 `teacher`                                                             |
| `admin`   | 系統管理帳號（`is_admin`，由 seed 建立，API 不可授予）；僅解鎖 `/admin/*` 帳號層操作（建立與停用帳號、公告與平台金鑰管理）                |
| `teacher` | 班級擁有者（`classrooms.teacher_id`）；屬班級擁有關係，而非帳號屬性                                                                       |
| `student` | 班級成員（`members`）；由班級邀請或入班註冊產生，可跨多個班級累積對話與報告                                                               |
| `guest`   | 活動參與者（`activity_participants`）；由活動邀請連結產生，僅限當次活動（已登入者加入時記 `user_id` 供身分識別），活動結束後 session 失效 |
| 班級      | 一位教師、一組議題、一組成員與社群空間                                                                                                    |
| 活動      | 基於單一議題於班級內開啟的對話場次，分為 `live` 與 `test`                                                                                 |
| 議題      | 屬於單一班級（或系統題／個人題），可跨班複製為獨立副本                                                                                    |

- 班級邀請與活動邀請分別授予班級資格與指定活動資格，亦可於單一邀請同時授予兩者。
- 移除成員或離班僅刪除 `members` 紀錄，帳號、他班關係、貼文與既有 `activity_participants` 保留；由班級資格衍生的教室與對話存取隨之撤銷。
- 個人報告依 `participant` 的帳號歸屬授權；班級報告依 `classrooms.teacher_id` 授權。

## 3. 身分狀態與轉化流程

帳號僅分為 `user`（註冊／SSO）與 `admin`（seed）；`teacher`／`student`／`guest` 皆為關係與活動範圍差異，而非帳號型別。

```mermaid
stateDiagram-v2
    direction LR
    state "無帳號" as nologin
    state "user" as user

    nologin --> user: 註冊（登入頁／班級邀請窗口／SSO）
```

```mermaid
flowchart LR
    window["班級邀請窗口註冊／加入"] --> student["student 關係（members）"]
    guest["guest（活動範圍 participant）"] -->|"經班級邀請窗口入班"| student
    guest -->|"活動結束"| gone["session 失效"]
```

- **訪客轉化**：無帳號訪客不進行歷史紀錄認領合併；成為正式成員須透過班級邀請窗口註冊（`POST /api/auth/register`）。已登入帳號透過活動邀請加入時記為 `kind = 'guest'` 並記錄 `user_id`，後續入班由 `ensureParticipant` 升級為成員。
- **停用帳號**：`admin` 停用帳號時立即遞增 `session_version`，使該帳號所有既有 session 於下一請求即刻失效。

## 4. Email 驗證與登入方式閘門

`users.email_verified_at` 表達「該 email 已由帳號本人驗證」。API 細節見 [`reference/api-contract.md`](../reference/api-contract.md) §2.3–§2.6：

- **帳號層閘門（Verified Method Hard Gate）**：帳號 MUST 至少擁有一種已驗證登入方式——任一 `user_identities`（SSO 由 provider 端驗證）或 `email_verified_at IS NOT NULL`。未滿足者（未驗證之 email-only 帳號）雖照常核發 session（以便重寄驗證信與登出），但僅能存取驗證流程相關端點，其餘 REST API 一律回 `403 email_unverified`，WebSocket 連線亦拒絕。訪客入場不受影響。
- **方式層閘門**：未驗證的 email＋密碼 MUST NOT 作為登入憑證。若帳號已綁定 SSO 且 `email_verified_at IS NULL`，`POST /api/auth/login` 回 `403 email_unverified`（不發 session，引導改用已綁 SSO 或先完成驗證）。
- **解綁保護**：移除登入方式前須通過 re-auth，且帳號 MUST 至少保留一種 verified 方式（僅剩未驗證 email＋密碼時回 `409 last_verified_method`）；解綁或變更密碼會遞增 `session_version` 登出其他裝置。
- **Stale Takeover**：超過 `EMAIL_VERIFY_TTL_HOURS`（24 小時）仍未驗證的 email-only 帳號視同未證明信箱所有權，該地址可由他人重新註冊並覆寫（同步遞增 `session_version` 使舊 session 失效）。已驗證地址永不適用。
- **Email 變更（`pending_email`）**：採單一 `pending_email` 欄位（部分 UNIQUE）與 30 分鐘佔用窗口，先驗證新址再原子切換 `users.email`（期間原登入與密碼找回不受影響），並同步寄送附 token 化取消連結之通知信至舊址。切換不遞增 `session_version`。窗口以 `EMAIL_CHANGE_TTL_MINUTES` 單一 cutoff 判斷：過期的 pending 對外（`/me/identities`）一律顯示為無 pending，且無法再 promote——不依賴 account token TTL 是否同步。
- **用途隔離 Token**：驗證信、密碼重設信與換信取消信共用 `packages/lib/src/mail.ts` 與帳號 token 機制，但以不同用途金鑰（`email_verify`、`email_change_verify`、`password_reset`、`email_change_cancel`）隔離，互不可混用；每個用途的有效期由 `packages/lib` 的 `ACCOUNT_TOKEN_TTL_MS` 單一來源決定（簽發與驗證上限同源，token 無法超過其所屬用途的壽命）。

> 歷史設計拍板紀錄（Discord 式無 mode 模型、Apple SSO 退場）見 [`decisions/README.md`](../decisions/README.md)。
