# 更新紀錄

## 0.2.0（2026-09-09）

- OpenAI 預設更新為 GPT Image 2.5 Sunburst，支援 Flare、`xhigh`／`max` 品質與 JPEG／WebP 壓縮設定。
- xAI 預設更新為 Imagine Image 2.0，支援 `low`／`medium`／`auto` 品質、最多五張參考圖與實際服務模型資訊。
- Google 支援 PNG／JPEG 輸出、思考等級與前次互動 ID，讓使用者接續編輯圖片。新增 Nano Banana 2 Lite 的 1K 限制檢查。
- MCP 握手回報實際套件版本，更新 Google SDK 與 MCP SDK，修補依賴稽核發現的漏洞。
- 更新中英文說明與官方來源查核紀錄，保留 Node.js 20 相容性與既有模型設定優先序。

### 升級注意

OpenAI 與 xAI 的內建預設模型已改變。要維持先前 OpenAI 模型，請指定 `model: "gpt-image-2"` 或設定 `DEFAULT_OPENAI_IMAGE_MODEL`。xAI 環境變數固定模型的行為維持不變。

xAI 2.0 的供應商預設品質為 `auto`，目前生成使用 `low`、編輯使用 `medium`。可明確傳入 `quality` 固定品質與對應計費。舊 Quality 模型預計於 2026 年 11 月 2 日轉向 2.0 的 `low` 品質。

### 驗證

27 項測試、型別檢查與建置通過，依賴稽核為 0 項漏洞。測試涵蓋真實 SDK 請求序列化及 MCP 客戶端互通，模型商回應使用模擬資料，未執行付費生成。
