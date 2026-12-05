# image-router-mcp

[![npm version](https://img.shields.io/npm/v/image-router-mcp.svg)](https://www.npmjs.com/package/image-router-mcp)
[![npm downloads](https://img.shields.io/npm/dm/image-router-mcp.svg)](https://www.npmjs.com/package/image-router-mcp)

English | [繁體中文](./README.zh-TW.md)

An open-source MCP server that routes image generation and editing to xAI/Grok, Google Gemini/Nano Banana, and OpenAI.

Run it directly from npm with `npx`. You only need an API key for the provider you want to use.

## Features

- Three focused MCP tools for xAI, Google, and OpenAI.
- Text-to-image plus local reference image and image-editing workflows.
- Flexible model IDs, so compatible new models are not blocked by a fixed allowlist.
- File output by default, avoiding large base64 payloads over stdio.
- Optional inline image content for MCP clients that can display it.

## Tools and default models

| Tool | Provider | Built-in default model | Supports |
| --- | --- | --- | --- |
| `openai_generate_image` | OpenAI | `gpt-image-2.5-sunburst` | Text-to-image and local reference/edit images, including `xhigh`/`max` quality |
| `google_generate_image` | Google Gemini/Nano Banana | `gemini-3.1-flash-image` | Text-to-image and local reference/edit images through the Interactions API |
| `xai_generate_image` | xAI/Grok | `grok-imagine-image-2.0` | Text-to-image and edits with up to 5 local input images |

Model IDs are examples and defaults, not an allowlist. Other compatible model IDs can be supplied through the `model` argument.

### Model update notes (checked 2026-12-05)

- OpenAI: Select `gpt-image-2.6-sunburst` or `gpt-image-2.6-flare` for complexity control and SVG/GIF output on both generation and raster edits (`input_images` with PNG, JPG/JPEG, or WebP). For example, pass `model: "gpt-image-2.6-flare", output_format: "svg", n: 1` with your prompt. Use `safety_identifier` instead of the deprecated `user` field. The default stays on 2.5 Sunburst. [Image guide](https://developers.openai.com/api/docs/guides/image-generation)
- Google: For new projects, select `gemini-nano-banana-2.1` for conversational edits, up to 14 references, `1K`/`2K`/`4K` sizes, and medium thinking. The compatibility default `gemini-3.1-flash-image` (which also supports `512`/`0.5K`) is deprecated with no shutdown date announced. `gemini-2.5-flash-image` is scheduled to shut down on March 15, 2027. [Model card](https://aistudio.google.com/docs/models/gemini-nano-banana-2.1)
- xAI: Since November 2 the exact `grok-imagine-image-quality` and `grok-imagine-image-pro` slugs route to Imagine Image 2.0 at low quality. Use `grok-imagine-image-2.0` explicitly to select quality. [Migration guide](https://docs.grok.com/developers/migration/imagine-image-quality-nov-2)

Model access depends on your provider account. No automatic fallback to another paid model is performed.

No configuration change is required. See the [December audit](https://github.com/JiaDians/image-router-mcp/blob/main/docs/provider-audits/2026-12-05.md) for API limits and dependency decisions.

If you pin an older OpenAI model, note that `gpt-image-1` (October 23, 2026) and `gpt-image-1-mini`, `gpt-image-1.5`, `chatgpt-image-latest` (December 1, 2026) have shut down, and `gpt-image-2` / `gpt-image-2-2026-04-21` are scheduled to shut down on February 10, 2027 (migrate to `gpt-image-2.6-sunburst` or `gpt-image-2.6-flare`). Explicit pins are not silently migrated. [Official deprecations](https://developers.openai.com/api/docs/deprecations)

## Prerequisites

- Node.js 20 or later, including `npm` and `npx`.
- An MCP client that supports local stdio servers, such as Codex, Claude Desktop, or Cursor.
- At least one provider API key:
  - `OPENAI_API_KEY` for OpenAI
  - `GOOGLE_API_KEY` or `GEMINI_API_KEY` for Google
  - `XAI_API_KEY` for xAI

Provider API usage may incur charges. Set only the keys for providers you intend to use.

> [!WARNING]
> Never commit real API keys. Prefer user-level config for settings that contain secrets, or forward keys from your existing environment when the MCP client supports it.

## Quick start

The examples below configure OpenAI only. Replace or add the environment variables listed in [Configuration](#configuration) to use Google or xAI.

### Codex

Add the server from the command line:

```bash
codex mcp add image-router-mcp --env OPENAI_API_KEY=your_openai_key -- npx -y image-router-mcp
```

Or add it to `~/.codex/config.toml` for all projects, or `.codex/config.toml` for one trusted project:

```toml
[mcp_servers.image-router-mcp]
command = "npx"
args = ["-y", "image-router-mcp"]

[mcp_servers.image-router-mcp.env]
OPENAI_API_KEY = "your_openai_key"
```

Restart Codex after editing the file. Use `/mcp` to confirm that `image-router-mcp` and its three tools are available.

### Claude Desktop

Open **Settings > Developer > Edit Config** and add this server to `claude_desktop_config.json`:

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

Default config locations:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

Completely quit and reopen Claude Desktop after saving the file.

### Cursor

Add the same JSON configuration shown above to one of these locations:

- Global: `~/.cursor/mcp.json`
- Project only: `.cursor/mcp.json`

Open **Cursor Settings > Tools & MCP** to confirm that the server and tools are enabled.

## Generate your first image

After the server is connected, ask your MCP client:

> Use `openai_generate_image` to create a 1024x1024 cinematic product photo of a transparent mechanical keyboard on a marble desk. Save it to `/absolute/path/to/generated-images` and return the saved file path.

To edit an existing image:

> Use `google_generate_image` with `/absolute/path/to/sketch.png` as the input image. Turn it into a polished 16:9 mobile app hero illustration and save the result to `/absolute/path/to/generated-images`.

Use absolute paths in prompts and tool calls. Relative paths depend on the working directory chosen by the MCP client.

## Paths and image output

- `input_images` paths are resolved from the MCP server process working directory.
- `output_path` can be either a file path or a directory.
  - An existing directory, or a new path without a file extension, is treated as a directory.
  - A path with a file extension is treated as the requested output filename. Multiple results receive numbered suffixes.
- When `output_path` is omitted, files are saved under `DEFAULT_OUTPUT_DIR`, or `./generated-images` relative to the MCP server working directory.
- Use absolute input and output paths for predictable behavior across clients.
- For portable local-image use across providers, use PNG, JPG/JPEG, or WebP files. The Google and xAI loaders accept these extensions.
- xAI Imagine Image 2.0 and the redirected quality/pro slugs accept at most 5 `input_images`. Legacy 1.0 models retain the 3-image limit.

### Return modes

| Mode | Behavior |
| --- | --- |
| `file` | Default. Saves images to disk and returns their paths. |
| `inline` | Returns MCP `image` content without saving it. Each image is limited by `inline_max_bytes`. |
| `both` | Saves images and also returns inline MCP image content. |

Use `file` for large images. Use `inline` or `both` only when the MCP client can display image content and the result fits its payload limits.

## Tool parameters

### Common parameters

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `prompt` | Yes | — | Image generation or editing instructions. |
| `model` | No | Provider default | Compatible provider model ID. |
| `input_images` | No | `[]` | Local reference/edit image paths. |
| `output_path` | No | `DEFAULT_OUTPUT_DIR` or `./generated-images` | Saved output file or directory. |
| `return_mode` | No | `file` | `file`, `inline`, or `both`. |
| `inline_max_bytes` | No | `4194304` (4 MiB) | Maximum size of each inline image. |
| `n` | No | Provider default | Number of results, from 1 to 10, when supported. Google currently returns one image. |
| `user` | No | — | Optional end-user identifier for provider abuse monitoring (for OpenAI, prefer `safety_identifier`). |

### OpenAI parameters

| Parameter | Values or examples | Default |
| --- | --- | --- |
| `size` | `auto`, `1024x1024`, `1536x1024`, or another supported `WIDTHxHEIGHT` | Provider default |
| `quality` | `auto`, `low`, `medium`, `high`, `xhigh`, `max`, `standard`, `hd` (model-dependent) | Provider default |
| `background` | `transparent`, `opaque`, `auto` | Provider default |
| `output_format` | `png`, `jpeg`, `webp`, or 2.6 generation/raster-edit `svg` / `gif`. SVG requires `n: 1`. | `png` |
| `complexity` | `low`, `medium`, `high` on 2.6, independently of `quality` | Provider default |
| `frame_count` / `frame_duration_ms` | GIF generation or edits only: 2–16 frames, 20–2000 ms per frame | Provider default |
| `markup` | Path to a transparent PNG overlay matching the first input image's dimensions after orientation, for GPT Image 2.5/2.6 edits | None |
| `output_compression` | Integer `0`–`100`, GPT Image JPEG/WebP output only | Provider default |
| `moderation` | `low`, `auto`, for GPT Image generation and editing (not sent to DALL-E) | Provider default |
| `safety_identifier` | Privacy-preserving end-user identifier (up to 128 chars), preferred over deprecated `user` | None |
| `style` | `vivid`, `natural`; used with DALL-E 3 | Provider default |

### Google parameters

| Parameter | Values or examples | Default |
| --- | --- | --- |
| `aspect_ratio` | For example `1:1`, `16:9`, `9:16`, `4:3`, or `3:2` | Provider default |
| `image_size` | `512`, `0.5K`, `1K`, `2K`, `4K`; `512`/`0.5K` is for `gemini-3.1-flash-image` only, Nano Banana 2.1 supports `1K`/`2K`/`4K`, Lite supports `1K` | Provider default |
| `output_format` | `png`, `jpeg` | Provider default |
| `thinking_level` | `minimal`, `high`, plus `medium` on Nano Banana 2.1 | Provider default |
| `previous_interaction_id` | `metadata.interactionId` from a previous Google result | None |

`0.5K` is accepted as a legacy alias and normalized to `512`.

For a follow-up edit, pass the previous result's `metadata.interactionId` as `previous_interaction_id` with the new prompt. The previous interaction must still be available in the same Google account. This uses provider-stored conversation context and follows Google's retention policy. A stale or unavailable ID returns an error without silently starting a new generation. Lite is not optimized for sequential editing. Higher thinking levels can increase cost and latency.

### xAI parameters

| Parameter | Values or examples | Default |
| --- | --- | --- |
| `aspect_ratio` | For example `1:1`, `16:9`, `9:16`, `3:2`, or `auto` | Provider default |
| `resolution` | `1k`, `2k` | Provider default |
| `quality` | `low`, `medium`, `auto`, for Imagine Image 2.0 or compatible newer models | Provider `auto` |

Aspect ratios also accept `21:9` and `5:2`. When xAI returns its serving model ID, it is included as `metadata.servedModel`. The top-level `model` continues to identify the requested model.

Legacy dated aliases such as `grok-imagine-image-2026-03-02` retain the three-reference limit and reject the 2.0-only `quality` parameter, including when selected through `DEFAULT_XAI_IMAGE_MODEL`.

## Configuration

| Variable | Required | Behavior |
| --- | --- | --- |
| `OPENAI_API_KEY` | For the OpenAI tool | OpenAI API key. |
| `GOOGLE_API_KEY` or `GEMINI_API_KEY` | For the Google tool | Google Gemini API key. |
| `XAI_API_KEY` | For the xAI tool | xAI API key. |
| `DEFAULT_OPENAI_IMAGE_MODEL` | No | Default OpenAI model when `model` is omitted. An explicit `model` argument can override it. |
| `DEFAULT_GOOGLE_IMAGE_MODEL` | No | Pins Google requests to this model and takes precedence over the per-call `model` argument. |
| `DEFAULT_XAI_IMAGE_MODEL` | No | Pins xAI requests to this model and takes precedence over the per-call `model` argument. |
| `DEFAULT_OUTPUT_DIR` | No | Default saved-image directory. Defaults to `./generated-images` from the MCP server working directory. |

Keys are checked only when their corresponding tool is called, so one provider key is enough to start.

## Advanced direct tool calls

Most users can ask their MCP client in natural language. If your client supports direct tool invocation, the equivalent OpenAI request is:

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

Google reference-image example:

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

## Troubleshooting

### `npx` is not found

Install Node.js 20 or later and confirm that both `node --version` and `npx --version` work in a new terminal.

### The MCP tools do not appear

- Check the JSON or TOML syntax and the config file location.
- Completely restart the MCP client after editing its configuration.
- In Codex, use `/mcp`; in Cursor, check **Settings > Tools & MCP**.

### Authentication or billing errors

Confirm that the key matches the selected tool and that the provider account has access, billing, or credits enabled. Only the provider whose tool is called checks its key.

### An input image cannot be found

Replace relative paths with absolute paths that are readable by the local MCP server process.

### An inline image exceeds 4 MiB

Use `return_mode: "file"`, or raise `inline_max_bytes` only if the client can accept the larger payload.

## Development

For contributors working from the source repository:

```bash
npm install
npm run dev
npm run ci
```

`npm run ci` runs type checking, tests, and a production build.

## License

[MIT](./LICENSE)
