import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";
import { afterEach, describe, expect, it, vi } from "vitest";

import { generateOpenAIImage } from "../src/providers/openai.js";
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
      prompt: "cat", model, quality: "max", output_format: "webp", output_compression: 0,
    }), client);
    expect(requests[0]?.url).toBe("https://api.openai.com/v1/images/generations");
    expect(await requests[0]!.json()).toMatchObject({ model, quality: "max", output_compression: 0, output_format: "webp" });
    expect(result.images[0]?.mimeType).toBe("image/webp");
  });

  it("serializes GPT Image 2.5 edit quality and compression into multipart fields", async () => {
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
      input_images: [file], output_format: "jpeg", output_compression: 80,
    }), client);
    expect(requests[0]?.url).toBe("https://api.openai.com/v1/images/edits");
    const body = await requests[0]!.formData();
    expect(body.get("quality")).toBe("xhigh");
    expect(body.get("output_compression")).toBe("80");
    expect(body.get("image")).toBeInstanceOf(File);
  });

  it("rejects incompatible OpenAI options before sending a request", async () => {
    const generate = vi.fn();
    const client = { images: { generate, edit: vi.fn() } };
    await expect(generateOpenAIImage(openAIParamsSchema.parse({ prompt: "cat", model: "gpt-image-2", quality: "max" }), client)).rejects.toThrow(/GPT Image 2.5/);
    await expect(generateOpenAIImage(openAIParamsSchema.parse({ prompt: "cat", output_compression: 80 }), client)).rejects.toThrow(/jpeg or webp/);
    expect(generate).not.toHaveBeenCalled();
  });

  it("sends Google continuation, thinking and JPEG options through the real SDK", async () => {
    const requests: Request[] = [];
    vi.stubGlobal("fetch", async (url: string | URL | Request, init?: RequestInit) => {
      requests.push(new Request(url, init));
      return Response.json({ id: "next-interaction", status: "completed", output_image: { type: "image", data: imageData, mime_type: "image/jpeg" } });
    });
    const client = new GoogleGenAI({ apiKey: "test-key" });
    const result = await generateGoogleImage(googleParamsSchema.parse({
      prompt: "make the cat blue", model: "gemini-3.1-flash-image", previous_interaction_id: "previous-interaction",
      output_format: "jpeg", thinking_level: "high", image_size: "2K",
    }), client);
    expect(requests[0]?.url).toContain("/interactions");
    expect(await requests[0]!.json()).toMatchObject({
      previous_interaction_id: "previous-interaction", generation_config: { thinking_level: "high" },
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
    vi.stubEnv("DEFAULT_XAI_IMAGE_MODEL", "grok-imagine-image-quality");
    const fetchImpl = vi.fn();
    await expect(generateXAIImage(xaiParamsSchema.parse({ prompt: "cat", input_images: Array(4).fill("missing.png") }), fetchImpl)).rejects.toThrow(/up to 3/);
    await expect(generateXAIImage(xaiParamsSchema.parse({ prompt: "cat", quality: "low" }), fetchImpl)).rejects.toThrow(/quality parameter/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
