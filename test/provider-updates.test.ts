import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";
import { afterEach, describe, expect, it, vi } from "vitest";

import { generateOpenAIImage } from "../src/providers/openai.js";
import { extensionFromMime } from "../src/files.js";
import { generateGoogleImage } from "../src/providers/google.js";
import { generateXAIImage } from "../src/providers/xai.js";
import { openAIParamsSchema, googleParamsSchema, xaiParamsSchema } from "../src/schemas.js";

const imageData = Buffer.from("image").toString("base64");
let tempDir: string | undefined;

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  if (tempDir) {
    await rm(tempDir, { recursive: true, force: true });
    tempDir = undefined;
  }
});

async function inputImage(): Promise<string> {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "image-router-update-"));
  const file = path.join(tempDir, "input.png");
  await writeFile(file, Buffer.from(imageData, "base64"));
  return file;
}

describe("provider update wire contracts", () => {
  it.each(["svg", "gif"] as const)("serializes 2.6 %s generation with matching MIME and extension", async (format) => {
    const fields = format === "gif" ? { frame_count: 16, frame_duration_ms: 120 } : { n: 1 };
    const client = new OpenAI({ apiKey: "test-key", maxRetries: 0, fetch: async (url, init) => {
      const request = new Request(url, init);
      expect(request.url).toMatch(/images\/generations$/);
      expect(await request.json()).toMatchObject({ ...fields, model: "gpt-image-2.6-flare", output_format: format, complexity: "low" });
      return Response.json({ data: [{ b64_json: imageData }] });
    } });
    const result = await generateOpenAIImage(openAIParamsSchema.parse({
      prompt: "cat", model: "gpt-image-2.6-flare", output_format: format, complexity: "low", ...fields,
    }), client);
    expect(result.images[0]!.mimeType).toBe(format === "svg" ? "image/svg+xml" : "image/gif");
    expect(extensionFromMime(result.images[0]!.mimeType)).toBe("." + format);
  });

  it("sends markup alongside the first image and edit complexity through multipart", async () => {
    const file = await inputImage();
    const client = new OpenAI({ apiKey: "test-key", maxRetries: 0, fetch: async (url, init) => {
      const request = new Request(url, init);
      expect(request.url).toMatch(/images\/edits$/);
      const body = await request.formData();
      expect(body.get("image")).toBeInstanceOf(File);
      expect(body.get("markup")).toBeInstanceOf(File);
      expect(body.get("complexity")).toBe("high");
      return Response.json({ data: [{ b64_json: imageData }] });
    } });
    await generateOpenAIImage(openAIParamsSchema.parse({ prompt: "edit", model: "gpt-image-2.6-sunburst", input_images: [file], markup: file, complexity: "high" }), client);
  });

  it.each(["svg", "gif"] as const)("serializes 2.6 %s edits through multipart with matching MIME and extension", async (format) => {
    const file = await inputImage();
    const fields = format === "gif" ? { frame_count: 12, frame_duration_ms: 150 } : { n: 1 };
    const client = new OpenAI({ apiKey: "test-key", maxRetries: 0, fetch: async (url, init) => {
      const request = new Request(url, init);
      expect(request.url).toMatch(/images\/edits$/);
      const body = await request.formData();
      expect(body.get("image")).toBeInstanceOf(File);
      expect(body.get("model")).toBe("gpt-image-2.6-flare");
      expect(body.get("output_format")).toBe(format);
      expect(body.get("complexity")).toBe("medium");
      if (format === "gif") {
        expect(body.get("frame_count")).toBe("12");
        expect(body.get("frame_duration_ms")).toBe("150");
      }
      return Response.json({ data: [{ b64_json: imageData }] });
    } });
    const result = await generateOpenAIImage(openAIParamsSchema.parse({
      prompt: "animate", model: "gpt-image-2.6-flare", input_images: [file], output_format: format, complexity: "medium", ...fields,
    }), client);
    expect(result.images[0]!.mimeType).toBe(format === "svg" ? "image/svg+xml" : "image/gif");
    expect(extensionFromMime(result.images[0]!.mimeType)).toBe("." + format);
  });

  it("serializes safety_identifier on OpenAI generation and edits without forwarding to DALL-E", async () => {
    const file = await inputImage();
    const requests: Request[] = [];
    const client = new OpenAI({ apiKey: "test-key", maxRetries: 0, fetch: async (url, init) => {
      requests.push(new Request(url, init));
      return Response.json({ data: [{ b64_json: imageData }] });
    } });
    await generateOpenAIImage(openAIParamsSchema.parse({
      prompt: "cat", model: "gpt-image-2.6-sunburst", safety_identifier: "user-hash-123",
    }), client);
    expect(await requests[0]!.json()).toMatchObject({ safety_identifier: "user-hash-123" });

    await generateOpenAIImage(openAIParamsSchema.parse({
      prompt: "cat", model: "gpt-image-2.6-sunburst", input_images: [file], safety_identifier: "user-hash-123",
    }), client);
    expect((await requests[1]!.formData()).get("safety_identifier")).toBe("user-hash-123");

    await generateOpenAIImage(openAIParamsSchema.parse({
      prompt: "cat", model: "dall-e-2", safety_identifier: "user-hash-123",
    }), client);
    expect(await requests[2]!.json()).not.toHaveProperty("safety_identifier");
  });

  it.each([
    { output_format: "svg", n: 2 }, { output_format: "gif", input_images: ["input.svg"] },
    { output_format: "svg", input_images: ["input.gif"] },
    { output_format: "svg", output_compression: 5 }, { frame_count: 2 }, { markup: "overlay.png" },
    { model: "gpt-image-2.5-flare", complexity: "high" },
  ])("rejects incompatible 2.6 fields without a request: %o", async (options) => {
    const client = { images: { generate: vi.fn(), edit: vi.fn() } };
    await expect(generateOpenAIImage(openAIParamsSchema.parse({ prompt: "cat", model: "gpt-image-2.6-flare", ...options }), client)).rejects.toThrow();
    expect(client.images.generate).not.toHaveBeenCalled();
    expect(client.images.edit).not.toHaveBeenCalled();
  });
  it.each(["gpt-image-2.5-sunburst", "gpt-image-2.5-flare"])("serializes %s generation through the real OpenAI SDK", async (model) => {
    const requests: Request[] = [];
    const client = new OpenAI({
      apiKey: "test-key", maxRetries: 0,
      fetch: async (url, init) => {
        requests.push(new Request(url, init));
        return Response.json({ created: 1, data: [{ b64_json: imageData }] });
      },
    });
    const result = await generateOpenAIImage(openAIParamsSchema.parse({
      prompt: "cat", model, quality: "max", output_format: "webp", output_compression: 0, moderation: "low",
    }), client);
    expect(requests[0]?.url).toBe("https://api.openai.com/v1/images/generations");
    expect(await requests[0]!.json()).toMatchObject({ model, quality: "max", output_compression: 0, output_format: "webp", moderation: "low" });
    expect(result.images[0]?.mimeType).toBe("image/webp");
  });

  it.each(["low", "auto", undefined] as const)("serializes GPT Image edit options with moderation %s", async (moderation) => {
    const file = await inputImage();
    const requests: Request[] = [];
    const client = new OpenAI({
      apiKey: "test-key", maxRetries: 0,
      fetch: async (url, init) => {
        requests.push(new Request(url, init));
        return Response.json({ created: 1, data: [{ b64_json: imageData }] });
      },
    });
    await generateOpenAIImage(openAIParamsSchema.parse({
      prompt: "cat", model: "gpt-image-2.5-sunburst", quality: "xhigh",
      input_images: [file], output_format: "jpeg", output_compression: 80, moderation,
    }), client);
    expect(requests[0]?.url).toBe("https://api.openai.com/v1/images/edits");
    const body = await requests[0]!.formData();
    expect(body.get("quality")).toBe("xhigh");
    expect(body.get("output_compression")).toBe("80");
    expect(body.get("moderation")).toBe(moderation ?? null);
    expect(body.get("image")).toBeInstanceOf(File);
  });

  it.each([false, true])("does not forward GPT-only moderation to DALL-E (edit: %s)", async (edit) => {
    const requests: Request[] = [];
    const client = new OpenAI({
      apiKey: "test-key", maxRetries: 0,
      fetch: async (url, init) => {
        requests.push(new Request(url, init));
        return Response.json({ created: 1, data: [{ b64_json: imageData }] });
      },
    });
    await generateOpenAIImage(openAIParamsSchema.parse({
      prompt: "cat", model: "dall-e-2", moderation: "low",
      input_images: edit ? [await inputImage()] : undefined,
    }), client);
    if (edit) {
      expect((await requests[0]!.formData()).has("moderation")).toBe(false);
    } else {
      expect(await requests[0]!.json()).not.toHaveProperty("moderation");
    }
  });

  it("rejects incompatible OpenAI options before sending a request", async () => {
    const generate = vi.fn();
    const client = { images: { generate, edit: vi.fn() } };
    await expect(generateOpenAIImage(openAIParamsSchema.parse({ prompt: "cat", model: "gpt-image-2", quality: "max" }), client)).rejects.toThrow(/GPT Image 2.5/);
    await expect(generateOpenAIImage(openAIParamsSchema.parse({ prompt: "cat", output_compression: 80 }), client)).rejects.toThrow(/jpeg or webp/);
    expect(generate).not.toHaveBeenCalled();
  });

  it.each([["gemini-3.1-flash-image", "high"], ["gemini-nano-banana-2.1", "medium"]])("sends %s continuation, thinking and JPEG through the real SDK", async (model, thinking) => {
    const requests: Request[] = [];
    vi.stubGlobal("fetch", async (url: string | URL | Request, init?: RequestInit) => {
      requests.push(new Request(url, init));
      return Response.json({ id: "next-interaction", status: "completed", output_image: { type: "image", data: imageData, mime_type: "image/jpeg" } });
    });
    const client = new GoogleGenAI({ apiKey: "test-key" });
    const result = await generateGoogleImage(googleParamsSchema.parse({
      prompt: "make the cat blue", model, previous_interaction_id: "previous-interaction",
      output_format: "jpeg", thinking_level: thinking, image_size: "2K",
    }), client);
    expect(requests[0]?.url).toContain("/interactions");
    expect(await requests[0]!.json()).toMatchObject({
      model, previous_interaction_id: "previous-interaction", generation_config: { thinking_level: thinking },
      response_format: { mime_type: "image/jpeg", delivery: "inline", image_size: "2K" },
    });
    expect(result.metadata?.interactionId).toBe("next-interaction");
    expect(result.images[0]?.mimeType).toBe("image/jpeg");
  });

  it("validates the effective Google Lite model after applying an environment pin", async () => {
    vi.stubEnv("DEFAULT_GOOGLE_IMAGE_MODEL", "gemini-3.1-flash-lite-image");
    const create = vi.fn(async () => ({ id: "lite", status: "completed", output_image: { data: imageData, mime_type: "image/png" } }));
    const client = { interactions: { create } };
    await expect(generateGoogleImage(googleParamsSchema.parse({ prompt: "cat", image_size: "4K" }), client)).rejects.toThrow(/only image_size 1K/);
    expect(create).not.toHaveBeenCalled();
    const result = await generateGoogleImage(googleParamsSchema.parse({ prompt: "cat", image_size: "1K" }), client);
    expect(result.model).toBe("gemini-3.1-flash-lite-image");
  });

  it("rejects 512 and 0.5K image_size on Nano Banana 2.1 before sending a request", async () => {
    const create = vi.fn();
    const client = { interactions: { create } };
    for (const imageSize of ["512", "0.5K"] as const) {
      await expect(generateGoogleImage(googleParamsSchema.parse({
        prompt: "cat", model: "gemini-nano-banana-2.1", image_size: imageSize,
      }), client)).rejects.toThrow(/1K, 2K, or 4K/);
    }
    expect(create).not.toHaveBeenCalled();
  });

  it("checks Nano Banana limits against the effective model before reading inputs", async () => {
    const client = { interactions: { create: vi.fn() } };
    await expect(generateGoogleImage(googleParamsSchema.parse({
      prompt: "cat", model: "gemini-nano-banana-2.1", input_images: Array(15).fill("missing.png"),
    }), client)).rejects.toThrow(/14 reference/);
    vi.stubEnv("DEFAULT_GOOGLE_IMAGE_MODEL", "gemini-3.1-flash-image");
    await expect(generateGoogleImage(googleParamsSchema.parse({
      prompt: "cat", model: "gemini-nano-banana-2.1", thinking_level: "medium",
    }), client)).rejects.toThrow(/minimal\/high/);
    expect(client.interactions.create).not.toHaveBeenCalled();
  });

  it.each(["low", "medium", "auto"] as const)("sends xAI %s quality and five references, retaining the served model", async (quality) => {
    vi.stubEnv("XAI_API_KEY", "test-key");
    const file = await inputImage();
    const fetchImpl = vi.fn(async () => Response.json({ model: "grok-imagine-image-2.0-20260828", data: [{ b64_json: imageData, mime_type: "image/png" }] }));
    const result = await generateXAIImage(xaiParamsSchema.parse({ prompt: "cat", quality, aspect_ratio: "21:9", input_images: Array(5).fill(file) }), fetchImpl);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.x.ai/v1/images/edits");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ model: "grok-imagine-image-2.0", quality, aspect_ratio: "21:9" });
    expect(body.images).toHaveLength(5);
    expect(body.images[0]).toEqual({ type: "image_url", url: `data:image/png;base64,${imageData}` });
    expect(body).not.toHaveProperty("image");
    expect(result.metadata?.servedModel).toBe("grok-imagine-image-2.0-20260828");
  });

  it("omits xAI quality when not requested and keeps the single-image edit shape", async () => {
    vi.stubEnv("XAI_API_KEY", "test-key");
    const file = await inputImage();
    const fetchImpl = vi.fn(async () => Response.json({ data: [{ b64_json: imageData }] }));
    await generateXAIImage(xaiParamsSchema.parse({ prompt: "cat", input_images: [file] }), fetchImpl);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.image.url).toBe(`data:image/png;base64,${imageData}`);
    expect(body).not.toHaveProperty("images");
    expect(body).not.toHaveProperty("quality");
  });

  it("checks legacy xAI limits after applying an environment pin", async () => {
    vi.stubEnv("DEFAULT_XAI_IMAGE_MODEL", "grok-imagine-image");
    const fetchImpl = vi.fn();
    await expect(generateXAIImage(xaiParamsSchema.parse({ prompt: "cat", input_images: Array(4).fill("missing.png") }), fetchImpl)).rejects.toThrow(/up to 3/);
    await expect(generateXAIImage(xaiParamsSchema.parse({ prompt: "cat", quality: "low" }), fetchImpl)).rejects.toThrow(/quality parameter/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    ["grok-imagine-image-2026-03-02", false],
    ["grok-imagine-image-2026-03-02", true],
    ["grok-imagine-image-20260302", false],
    ["grok-imagine-image-pro-latest", false],
  ] as const)("checks legacy xAI alias %s (environment pin: %s)", async (model, pinned) => {
    if (pinned) vi.stubEnv("DEFAULT_XAI_IMAGE_MODEL", model);
    const fetchImpl = vi.fn();
    const base = { prompt: "cat", model: pinned ? "grok-imagine-image-2.0" : model };
    await expect(generateXAIImage(xaiParamsSchema.parse({ ...base, input_images: Array(4).fill("missing.png") }), fetchImpl)).rejects.toThrow(/up to 3/);
    await expect(generateXAIImage(xaiParamsSchema.parse({ ...base, quality: "low" }), fetchImpl)).rejects.toThrow(/quality parameter/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    ["grok-imagine-image-2026-03-02", 3, undefined],
    ["grok-imagine-image-quality", 5, undefined],
    ["grok-imagine-image-pro", 5, undefined],
    ["grok-imagine-image-2.0-20260828", 5, "low"],
    ["grok-imagine-image-3.0", 5, "medium"],
  ] as const)("keeps compatible requests for xAI model %s", async (model, count, quality) => {
    vi.stubEnv("XAI_API_KEY", "test-key");
    const file = await inputImage();
    const fetchImpl = vi.fn(async () => Response.json({ data: [{ b64_json: imageData }] }));
    await generateXAIImage(xaiParamsSchema.parse({ prompt: "cat", model, quality, input_images: Array(count).fill(file) }), fetchImpl);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe(model);
    expect(body.images).toHaveLength(count);
    expect(body.quality).toBe(quality);
  });
});
