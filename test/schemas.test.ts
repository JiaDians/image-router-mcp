import { describe, expect, it } from "vitest";

import { googleParamsSchema, openAIParamsSchema, xaiParamsSchema } from "../src/schemas.js";

describe("tool schemas", () => {
  it("uses flexible model strings instead of provider allowlists", () => {
    expect(openAIParamsSchema.parse({ prompt: "cat", model: "future-openai-image-model" }).model).toBe("future-openai-image-model");
    expect(googleParamsSchema.parse({ prompt: "cat", model: "future-google-image-model" }).model).toBe("future-google-image-model");
    expect(xaiParamsSchema.parse({ prompt: "cat", model: "future-xai-image-model" }).model).toBe("future-xai-image-model");
  });

  it("defaults return mode to file", () => {
    expect(openAIParamsSchema.parse({ prompt: "cat" }).return_mode).toBe("file");
  });

  it("rejects empty prompts", () => {
    expect(() => googleParamsSchema.parse({ prompt: "" })).toThrow();
  });

  it("uses the stable Gemini 3.1 Flash Image model and supports its 512px size", () => {
    const params = googleParamsSchema.parse({ prompt: "cat", image_size: "512" });

    expect(params.model).toBe("gemini-3.1-flash-image");
    expect(params.image_size).toBe("512");
  });

  it("accepts the legacy Google 0.5K size alias", () => {
    expect(googleParamsSchema.parse({ prompt: "cat", image_size: "0.5K" }).image_size).toBe("0.5K");
  });

  it("accepts OpenAI safety_identifier up to 128 chars and rejects invalid values", () => {
    expect(openAIParamsSchema.parse({ prompt: "cat", safety_identifier: "hash-123" }).safety_identifier).toBe("hash-123");
    expect(() => openAIParamsSchema.parse({ prompt: "cat", safety_identifier: "" })).toThrow();
    expect(() => openAIParamsSchema.parse({ prompt: "cat", safety_identifier: "a".repeat(129) })).toThrow();
  });

  it("accepts the new OpenAI qualities and bounds output compression", () => {
    for (const quality of ["xhigh", "max"]) {
      expect(openAIParamsSchema.parse({ prompt: "cat", quality }).quality).toBe(quality);
    }
    for (const value of [-1, 101, 1.5]) {
      expect(() => openAIParamsSchema.parse({ prompt: "cat", output_compression: value })).toThrow();
    }
    expect(openAIParamsSchema.parse({ prompt: "cat", output_compression: 0 }).output_compression).toBe(0);
  });

  it("defaults to Imagine Image 2.0 and accepts five references and new quality values", () => {
    for (const quality of ["low", "medium", "auto"]) {
      const params = xaiParamsSchema.parse({ prompt: "cat", quality, input_images: Array(5).fill("a.png") });
      expect(params.model).toBe("grok-imagine-image-2.0");
      expect(params.quality).toBe(quality);
    }
    expect(() => xaiParamsSchema.parse({ prompt: "cat", quality: "high" })).toThrow();
  });

  it("rejects more than five xAI input images", () => {
    expect(() =>
      xaiParamsSchema.parse({
        prompt: "cat",
        input_images: ["a.png", "b.png", "c.png", "d.png", "e.png", "f.png"],
      }),
    ).toThrow();
  });
});
