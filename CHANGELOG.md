# 更新紀錄

## 0.4.0（2026-12-05）

- OpenAI：支援 GPT Image 2.6 於點陣圖片編輯（PNG、JPG/JPEG、WebP 輸入）輸出 `svg` 與動態 `gif`，並於編輯請求同步轉送 `frame_count` 與 `frame_duration_ms`。新增 `safety_identifier`（最多 128 字元）作為取代已棄用 `user` 的隱私保護識別參數，並保留既有 `user` 相容性。
- Google：新增 `gemini-nano-banana-2.1` 對 `512`／`0.5K` `image_size` 的送出前驗證，提醒改用 `1K`、`2K`、`4K` 或選用 `gemini-3.1-flash-image`。
- 安全與相容性：修補依賴漏洞（`cross-spawn` 至 `7.1.2`、`ws` 至 `8.23.1`），保留 Node.js 20 支援、既有三個 MCP 工具與模型預設值，並更新雙語 README 與十二月模型查核紀錄（涵蓋 `gpt-image-1-mini`／`1.5`／`chatgpt-image-latest` 已停用及 `gpt-image-2` 將於 2027 年 2 月 10 日停用公告）。

驗證：型別檢查、57 項測試與建置通過，依賴稽核為 0 項漏洞，npm 打包清單共 20 個檔案。模型商請求採模擬回應，未執行付費生成。

## 0.3.0（2026-11-05）

- OpenAI：可選 GPT Image 2.6 Sunburst／Flare，控制構圖複雜度、生成 SVG 或動態 GIF。2.5／2.6 編輯可傳入透明 PNG 標註圖。
- Google：可選 Nano Banana 2.1，支援中等思考等級、最多 14 張參考圖與接續編輯。既有模型及環境變數設定不變。
- xAI：已由供應商轉向 2.0 低品質的 quality／pro 別名可使用五張參考圖，未轉向的舊模型仍限三張。
- 保留 Node.js 20 與三個 MCP 工具。更新 MCP SDK、Zod、Vitest 與安全修補依賴，更新雙語文件。

驗證：乾淨安裝、型別檢查、51 項測試與建置通過。依賴稽核為 0 項漏洞，npm 打包清單共 20 個檔案。模型商請求採模擬回應，未執行付費生成。

## 0.2.1（2026-10-05）

- 修正 OpenAI 圖片編輯未傳遞 `moderation` 的問題，生成與編輯皆支援明確設定 `low`／`auto`，未指定時保留供應商預設值。
- 修正 xAI 舊日期版模型（例如 `grok-imagine-image-2026-03-02`）繞過參考圖數量與品質限制檢查的問題，包含環境變數固定模型的情況。
- MCP SDK 更新至 1.32.0，漏傳工具參數時可正確指出必填欄位，並保留後續呼叫能力。
- 將間接依賴 `fast-uri` 更新至 3.1.8、`ip-address` 更新至 10.7.3，依賴稽核為 0 項漏洞。
- 完成 OpenAI、Google、xAI 與 MCP 官方文件月度查核，更新中英文 README、舊模型停用提醒與查核紀錄。

### 相容性與驗證

保留既有三個工具、預設模型、環境設定優先序與 Node.js 20 支援，不需遷移設定。38 項測試、型別檢查與建置通過。模型商回應採模擬資料，包含真實 SDK 序列化與 MCP 客戶端互通測試，未執行付費生成。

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
