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
| `openai_generate_image` | OpenAI | `gpt-image-2` | Text-to-image and local reference/edit images |
| `google_generate_image` | Google Gemini/Nano Banana | `gemini-3.1-flash-image` | Text-to-image and local reference/edit images through the Interactions API |
| `xai_generate_image` | xAI/Grok | `grok-imagine-image-quality` | Text-to-image and edits with up to 3 local input images |

Model IDs are examples and defaults, not an allowlist. Other compatible model IDs can be supplied through the `model` argument.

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
- xAI accepts at most 3 `input_images`.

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
| `user` | No | — | Optional end-user identifier for provider abuse monitoring. |

### OpenAI parameters

| Parameter | Values or examples | Default |
| --- | --- | --- |
| `size` | `auto`, `1024x1024`, `1536x1024`, or another supported `WIDTHxHEIGHT` | Provider default |
| `quality` | `auto`, `low`, `medium`, `high`, `standard`, `hd` | Provider default |
| `background` | `transparent`, `opaque`, `auto` | Provider default |
| `output_format` | `png`, `jpeg`, `webp` | `png` |
| `moderation` | `low`, `auto` | Provider default |
| `style` | `vivid`, `natural`; used with DALL-E 3 | Provider default |

### Google parameters

| Parameter | Values or examples | Default |
| --- | --- | --- |
| `aspect_ratio` | For example `1:1`, `16:9`, `9:16`, `4:3`, or `3:2` | Provider default |
| `image_size` | `512`, `0.5K`, `1K`, `2K`, `4K`; availability depends on the model | Provider default |

`0.5K` is accepted as a legacy alias and normalized to `512`.

### xAI parameters

| Parameter | Values or examples | Default |
| --- | --- | --- |
| `aspect_ratio` | For example `1:1`, `16:9`, `9:16`, `3:2`, or `auto` | Provider default |
| `resolution` | `1k`, `2k` | Provider default |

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
    "model": "gpt-image-2",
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
