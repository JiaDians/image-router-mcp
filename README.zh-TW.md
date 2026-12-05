# image-router-mcp

[![npm version](https://img.shields.io/npm/v/image-router-mcp.svg)](https://www.npmjs.com/package/image-router-mcp)
[![npm downloads](https://img.shields.io/npm/dm/image-router-mcp.svg)](https://www.npmjs.com/package/image-router-mcp)

[English](./README.md) | 繁體中文

開源 MCP 伺服器，可將圖片生成與編輯請求路由到 xAI/Grok、Google Gemini/Nano Banana 與 OpenAI。

可直接透過 npm 的 `npx` 執行。只需準備實際要使用之供應商的 API Key。

## 功能

- 分別提供 xAI、Google 與 OpenAI 三個明確的 MCP 工具。
- 支援文字生成圖片、本機參考圖及圖片編輯流程。
- 接受彈性的模型 ID，不會因固定允許清單而阻擋相容的新模型。
- 預設將圖片儲存成檔案，避免透過 stdio 傳送大型 base64 payload。
- 可選擇回傳 inline 圖片內容，讓支援的 MCP 客戶端直接顯示。

## 工具與預設模型

| 工具 | 供應商 | 內建預設模型 | 支援內容 |
| --- | --- | --- | --- |
| `openai_generate_image` | OpenAI | `gpt-image-2.5-sunburst` | 文字生成圖片及本機參考圖／編輯圖，支援 `xhigh`／`max` 品質 |
| `google_generate_image` | Google Gemini/Nano Banana | `gemini-3.1-flash-image` | 透過 Interactions API 進行文字生成圖片及本機參考圖／編輯圖 |
| `xai_generate_image` | xAI/Grok | `grok-imagine-image-2.0` | 文字生成圖片，以及最多 5 張本機輸入圖的編輯 |

以上模型是範例與預設值，不是允許清單。可透過 `model` 參數傳入其他相容的模型 ID。

### 模型更新說明（2026-12-05 查核）

- OpenAI：指定 `gpt-image-2.6-sunburst` 或 `gpt-image-2.6-flare` 即可控制構圖複雜度，並在生成與點陣圖片編輯（PNG、JPG/JPEG、WebP 輸入）輸出 SVG 或動態 GIF。例如在提示詞之外傳入 `model: "gpt-image-2.6-flare", output_format: "svg", n: 1`。建議改用 `safety_identifier` 取代棄用的 `user`。預設仍為 2.5 Sunburst。[影像指南](https://developers.openai.com/api/docs/guides/image-generation)
- Google：新專案建議選用 `gemini-nano-banana-2.1`，可接續編輯、使用最多 14 張參考圖、`1K`/`2K`/`4K` 尺寸及中等思考等級。為相容舊設定（包含 `512`/`0.5K` 尺寸），本工具仍預設使用 `gemini-3.1-flash-image`。Google 已將其列為棄用，但尚未公告停用日；`gemini-2.5-flash-image` 停用日為 2027 年 3 月 15 日。[模型文件](https://aistudio.google.com/docs/models/gemini-nano-banana-2.1)
- xAI：自 11 月 2 日起，`grok-imagine-image-quality` 與 `grok-imagine-image-pro` 兩個別名由供應商轉向 Imagine Image 2.0 的低品質。若要自行選擇品質，請指定 `grok-imagine-image-2.0`。[遷移指南](https://docs.grok.com/developers/migration/imagine-image-quality-nov-2)

模型存取權依供應商帳戶而定。無法使用時，不會自動改呼叫其他付費模型。

升級不需修改原有設定。官方來源、限制及依賴選擇見[十二月查核紀錄](https://github.com/JiaDians/image-router-mcp/blob/main/docs/provider-audits/2026-12-05.md)。

若固定使用舊 OpenAI 模型，請留意：`gpt-image-1`（2026 年 10 月 23 日）以及 `gpt-image-1-mini`、`gpt-image-1.5`、`chatgpt-image-latest`（2026 年 12 月 1 日）均已停用，`gpt-image-2` 與 `gpt-image-2-2026-04-21` 預計於 2027 年 2 月 10 日停用，建議改用 `gpt-image-2.6-sunburst` 或 `gpt-image-2.6-flare`。本工具不會暗中替換指定模型。[官方棄用公告](https://developers.openai.com/api/docs/deprecations)

## 前置需求

- Node.js 20 以上版本，並包含 `npm` 與 `npx`。
- 支援本機 stdio server 的 MCP 客戶端，例如 Codex、Claude Desktop 或 Cursor。
- 至少一組供應商 API Key：
  - OpenAI 使用 `OPENAI_API_KEY`
  - Google 使用 `GOOGLE_API_KEY` 或 `GEMINI_API_KEY`
  - xAI 使用 `XAI_API_KEY`

呼叫供應商 API 可能產生費用。只需設定實際要使用的供應商 Key。

> [!WARNING]
> 請勿將真實 API Key 提交到版本控制。含有密鑰的設定建議放在使用者層級，若 MCP 客戶端支援，也可從既有環境變數轉送 Key。

## 快速開始

以下範例只設定 OpenAI。若要使用 Google 或 xAI，請依照[環境設定](#環境設定)取代或加入對應的環境變數。

### Codex

透過命令列加入 server：

```bash
codex mcp add image-router-mcp --env OPENAI_API_KEY=your_openai_key -- npx -y image-router-mcp
```

也可以加入所有專案共用的 `~/.codex/config.toml`，或單一受信任專案中的 `.codex/config.toml`：

```toml
[mcp_servers.image-router-mcp]
command = "npx"
args = ["-y", "image-router-mcp"]

[mcp_servers.image-router-mcp.env]
OPENAI_API_KEY = "your_openai_key"
```

編輯檔案後重新啟動 Codex，再使用 `/mcp` 確認 `image-router-mcp` 與三個工具已出現。

### Claude Desktop

開啟 **Settings > Developer > Edit Config**，將以下 server 加入 `claude_desktop_config.json`：

```json
{
  "mcpServers": {
    "image-router-mcp": {
      "command": "npx",
      "args": ["-y", "image-router-mcp"],
      "env": {
        "OPENAI_API_KEY": "your_openai_key"
      }
    }
  }
}
```

預設設定檔位置：

- macOS：`~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows：`%APPDATA%\Claude\claude_desktop_config.json`

儲存後請完整結束並重新開啟 Claude Desktop。

### Cursor

將上方相同的 JSON 設定加入下列其中一個位置：

- 全域：`~/.cursor/mcp.json`
- 僅限單一專案：`.cursor/mcp.json`

開啟 **Cursor Settings > Tools & MCP**，確認 server 與工具已啟用。

## 生成第一張圖片

連線完成後，直接向 MCP 客戶端提出：

> 使用 `openai_generate_image` 生成一張 1024x1024 的電影感產品照，內容是放在大理石桌面上的透明機械鍵盤。將圖片儲存到 `/absolute/path/to/generated-images`，並回傳儲存路徑。

若要編輯既有圖片：

> 使用 `google_generate_image`，以 `/absolute/path/to/sketch.png` 作為輸入圖片。將它轉換成精緻的 16:9 行動 App 主視覺插圖，並儲存到 `/absolute/path/to/generated-images`。

請在提示詞與工具呼叫中使用絕對路徑。相對路徑會受到 MCP 客戶端所選工作目錄影響。

## 路徑與圖片輸出

- `input_images` 路徑會從 MCP server process 的工作目錄開始解析。
- `output_path` 可以是檔案路徑或資料夾。
  - 已存在的資料夾，或沒有副檔名的新路徑，會被視為資料夾。
  - 帶有副檔名的路徑會被視為指定輸出檔名，若有多張結果，檔名會加入編號。
- 未傳入 `output_path` 時，圖片會儲存在 `DEFAULT_OUTPUT_DIR`，若未設定該變數，則使用 MCP server 工作目錄下的 `./generated-images`。
- 建議輸入與輸出都使用絕對路徑，確保不同客戶端有一致結果。
- 若要跨供應商使用本機圖片，建議採用 PNG、JPG/JPEG 或 WebP。Google 與 xAI 的載入器接受這些副檔名。
- xAI Imagine Image 2.0 與已轉向的 quality／pro 別名最多接受 5 張 `input_images`，舊版 1.0 仍限 3 張。

### 回傳模式

| 模式 | 行為 |
| --- | --- |
| `file` | 預設。將圖片儲存到磁碟並回傳路徑。 |
| `inline` | 不儲存檔案，直接回傳 MCP `image` content，每張圖片受 `inline_max_bytes` 限制。 |
| `both` | 同時儲存圖片並回傳 inline MCP 圖片內容。 |

大型圖片建議使用 `file`。只有在 MCP 客戶端可以顯示圖片、且結果符合 payload 限制時，才使用 `inline` 或 `both`。

## 工具參數

### 共用參數

| 參數 | 必填 | 預設值 | 說明 |
| --- | --- | --- | --- |
| `prompt` | 是 | — | 圖片生成或編輯指示。 |
| `model` | 否 | 供應商預設值 | 相容的供應商模型 ID。 |
| `input_images` | 否 | `[]` | 本機參考圖／編輯圖路徑。 |
| `output_path` | 否 | `DEFAULT_OUTPUT_DIR` 或 `./generated-images` | 儲存結果的檔案或資料夾。 |
| `return_mode` | 否 | `file` | `file`、`inline` 或 `both`。 |
| `inline_max_bytes` | 否 | `4194304`（4 MiB） | 每張 inline 圖片允許的最大大小。 |
| `n` | 否 | 供應商預設值 | 供應商支援時的結果數量，範圍為 1 到 10，Google 目前回傳一張。 |
| `user` | 否 | — | 選用的終端使用者識別碼，供供應商進行濫用監控（OpenAI 建議改用 `safety_identifier`）。 |

### OpenAI 參數

| 參數 | 值或範例 | 預設值 |
| --- | --- | --- |
| `size` | `auto`、`1024x1024`、`1536x1024` 或其他支援的 `WIDTHxHEIGHT` | 供應商預設值 |
| `quality` | `auto`、`low`、`medium`、`high`、`xhigh`、`max`、`standard`、`hd`，依模型支援 | 供應商預設值 |
| `background` | `transparent`、`opaque`、`auto` | 供應商預設值 |
| `output_format` | `png`、`jpeg`、`webp`，或 2.6 生成與點陣編輯支援的 `svg`、`gif`。SVG 限 `n: 1`。 | `png` |
| `complexity` | 2.6 支援 `low`、`medium`、`high`，與 `quality` 分開控制 | 供應商預設值 |
| `frame_count`／`frame_duration_ms` | 僅限 GIF 生成或編輯：2–16 幀，每幀 20–2000 毫秒 | 供應商預設值 |
| `markup` | 2.5／2.6 編輯用的透明 PNG 標註圖路徑，尺寸須符合第一張輸入圖校正方向後的尺寸 | 無 |
| `output_compression` | 整數 `0`–`100`，僅供 GPT Image 的 JPEG／WebP 輸出使用 | 供應商預設值 |
| `moderation` | `low`、`auto`，適用 GPT Image 生成與編輯，不傳給 DALL-E | 供應商預設值 |
| `safety_identifier` | 隱私保護的終端使用者識別碼（最多 128 字元），建議優先取代已棄用的 `user` | 無 |
| `style` | `vivid`、`natural`，供 DALL-E 3 使用 | 供應商預設值 |

### Google 參數

| 參數 | 值或範例 | 預設值 |
| --- | --- | --- |
| `aspect_ratio` | 例如 `1:1`、`16:9`、`9:16`、`4:3` 或 `3:2` | 供應商預設值 |
| `image_size` | `512`、`0.5K`、`1K`、`2K`、`4K`，`512`／`0.5K` 僅限 `gemini-3.1-flash-image`，Nano Banana 2.1 支援 `1K`/`2K`/`4K`，Lite 限 `1K` | 供應商預設值 |
| `output_format` | `png`、`jpeg` | 供應商預設值 |
| `thinking_level` | `minimal`、`high`，Nano Banana 2.1 另支援 `medium` | 供應商預設值 |
| `previous_interaction_id` | 前次 Google 結果的 `metadata.interactionId` | 無 |

`0.5K` 是相容舊版的別名，送出前會正規化為 `512`。

連續編輯時，將前次結果的 `metadata.interactionId` 放入 `previous_interaction_id`，並提供新的提示詞。前次互動必須仍可由同一 Google 帳戶存取。此功能使用供應商儲存的對話脈絡，適用 Google 的資料保留政策。ID 過期或無法使用時會回報錯誤，不會悄悄重新生成。Lite 不以連續編輯為主要用途，提高思考等級可能增加費用與等待時間。

### xAI 參數

| 參數 | 值或範例 | 預設值 |
| --- | --- | --- |
| `aspect_ratio` | 例如 `1:1`、`16:9`、`9:16`、`3:2` 或 `auto` | 供應商預設值 |
| `resolution` | `1k`、`2k` | 供應商預設值 |
| `quality` | `low`、`medium`、`auto`，供 Imagine Image 2.0 或相容新模型使用 | 供應商 `auto` |

長寬比亦可指定 `21:9`、`5:2`。xAI 回傳實際服務模型時，會記錄於 `metadata.servedModel`。最外層的 `model` 仍表示請求指定的模型。

`grok-imagine-image-2026-03-02` 等舊日期版別名維持三張參考圖限制，不接受 2.0 才支援的 `quality` 參數。透過 `DEFAULT_XAI_IMAGE_MODEL` 固定模型時亦會檢查。

## 環境設定

| 變數 | 必要性 | 行為 |
| --- | --- | --- |
| `OPENAI_API_KEY` | 使用 OpenAI 工具時需要 | OpenAI API Key。 |
| `GOOGLE_API_KEY` 或 `GEMINI_API_KEY` | 使用 Google 工具時需要 | Google Gemini API Key。 |
| `XAI_API_KEY` | 使用 xAI 工具時需要 | xAI API Key。 |
| `DEFAULT_OPENAI_IMAGE_MODEL` | 否 | 未傳入 `model` 時使用的 OpenAI 預設模型，明確傳入的 `model` 可以覆寫。 |
| `DEFAULT_GOOGLE_IMAGE_MODEL` | 否 | 將 Google 請求固定到此模型，優先於每次呼叫的 `model` 參數。 |
| `DEFAULT_XAI_IMAGE_MODEL` | 否 | 將 xAI 請求固定到此模型，優先於每次呼叫的 `model` 參數。 |
| `DEFAULT_OUTPUT_DIR` | 否 | 預設圖片儲存資料夾，預設為 MCP server 工作目錄下的 `./generated-images`。 |

Key 只會在呼叫對應工具時檢查，因此只設定一個供應商 Key 即可開始使用。

## 進階直接工具呼叫

多數使用者直接用自然語言要求 MCP 客戶端即可。若客戶端支援直接呼叫工具，對等的 OpenAI 請求如下：

```json
{
  "tool": "openai_generate_image",
  "arguments": {
    "prompt": "A cinematic product photo of a transparent mechanical keyboard on a marble desk",
    "model": "gpt-image-2.5-sunburst",
    "size": "1024x1024",
    "return_mode": "file",
    "output_path": "/absolute/path/to/generated-images"
  }
}
```

Google 參考圖範例：

```json
{
  "tool": "google_generate_image",
  "arguments": {
    "prompt": "Turn this sketch into a polished mobile app hero illustration",
    "model": "gemini-3.1-flash-image",
    "input_images": ["/absolute/path/to/sketch.png"],
    "aspect_ratio": "16:9",
    "image_size": "512",
    "return_mode": "file",
    "output_path": "/absolute/path/to/generated-images"
  }
}
```

## 疑難排解

### 找不到 `npx`

安裝 Node.js 20 以上版本，並在新的終端機中確認 `node --version` 與 `npx --version` 都能執行。

### MCP 工具沒有出現

- 檢查 JSON 或 TOML 語法，以及設定檔位置。
- 編輯設定後，完整重新啟動 MCP 客戶端。
- Codex 使用 `/mcp` 檢查，Cursor 前往 **Settings > Tools & MCP**。

### API 驗證或帳務錯誤

確認 Key 與選擇的工具相符，且供應商帳戶已取得存取權限並啟用帳務或額度。只有被呼叫工具所屬的供應商會檢查 Key。

### 找不到輸入圖片

將相對路徑改為本機 MCP server process 可以讀取的絕對路徑。

### Inline 圖片超過 4 MiB

改用 `return_mode: "file"`，只有在客戶端能接受較大 payload 時，才提高 `inline_max_bytes`。

## 開發

若要從原始碼進行開發：

```bash
npm install
npm run dev
npm run ci
```

`npm run ci` 會執行型別檢查、測試與正式建置。

## 授權

[MIT](./LICENSE)
