報告生成新增可取消的時間預算與有限 cleanup grace，等待 gateway stream／ledger 清理；逐生逐階段 checkpoint 避免整批重複呼叫，timeout 與 stream failure 不自動重試，已完成結果可在生成期限後安全保存，並提供不含學生原文的失敗診斷。 Class-report 格式／內容驗證最多呼叫兩次，逾時診斷保留模型 attempt。
