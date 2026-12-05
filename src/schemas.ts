import { z } from "zod";

export const DEFAULT_INLINE_MAX_BYTES = 4 * 1024 * 1024;

export const returnModeSchema = z
  .enum(["file", "inline", "both"])
  .default("file")
  .describe("How generated images are returned. Use file for large images; inline embeds base64 image content in the MCP response.");

const nonEmptyString = z.string().trim().min(1);
const defaultOpenAIImageModel = process.env.DEFAULT_OPENAI_IMAGE_MODEL ?? "gpt-image-2.5-sunburst";

const commonImageShape = {
  prompt: nonEmptyString.describe("Image generation or editing instructions."),
  model: nonEmptyString.optional().describe("Provider model ID. Any string is allowed so newly released models are not blocked."),
  output_path: nonEmptyString.optional().describe("File path or directory for saved output. Defaults to DEFAULT_OUTPUT_DIR or ./generated-images."),
  input_images: z.array(nonEmptyString).optional().describe("Local image paths used as edit/reference inputs."),
  return_mode: returnModeSchema,
  inline_max_bytes: z
    .number()
    .int()
    .positive()
    .default(DEFAULT_INLINE_MAX_BYTES)
    .describe("Maximum bytes allowed for each inline image response."),
  n: z.number().int().min(1).max(10).optional().describe("Number of images to generate when the provider supports it."),
  user: nonEmptyString.optional().describe("Optional end-user identifier for provider abuse monitoring. For OpenAI, prefer safety_identifier."),
} as const;

export const openAIInputShape = {
  ...commonImageShape,
  model: nonEmptyString.default(defaultOpenAIImageModel).describe("OpenAI image model ID. Defaults to DEFAULT_OPENAI_IMAGE_MODEL or gpt-image-2.5-sunburst. Use gpt-image-2.5-flare for everyday generation."),
  size: nonEmptyString.optional().describe("OpenAI size, such as auto, 1024x1024, 1536x1024, or any supported WIDTHxHEIGHT."),
  quality: z.enum(["auto", "low", "medium", "high", "xhigh", "max", "standard", "hd"]).optional().describe("OpenAI quality. xhigh and max require GPT Image 2.5 or a compatible newer model. Higher quality can increase cost and latency."),
  background: z.enum(["transparent", "opaque", "auto"]).optional().describe("OpenAI background option."),
  output_format: z.enum(["png", "jpeg", "webp", "svg", "gif"]).default("png").describe("PNG, JPEG, or WebP, plus SVG and animated GIF on GPT Image 2.6 generation or raster edits. SVG requires n=1."),
  complexity: z.enum(["low", "medium", "high"]).optional().describe("GPT Image 2.6 planning complexity, independent of rendering quality."),
  frame_count: z.number().int().min(2).max(16).optional().describe("GIF generation or edit only. 2–16 frames (portable range across the guide and API reference)."),
  frame_duration_ms: z.number().int().min(20).max(2000).optional().describe("GIF generation or edit only. Frame delay in milliseconds, rounded by the provider to 10 ms."),
  markup: nonEmptyString.optional().describe("Local transparent PNG annotation overlay for a GPT Image 2.5/2.6 edit. Match the first input image's oriented dimensions."),
  output_compression: z.number().int().min(0).max(100).optional().describe("Output compression from 0 to 100 for JPEG or WebP GPT Image output."),
  moderation: z.enum(["low", "auto"]).optional().describe("Moderation for GPT Image generation and editing. Omit to use the provider default. Not sent to DALL-E models."),
  safety_identifier: nonEmptyString.max(128).optional().describe("Optional privacy-preserving end-user identifier (up to 128 chars) for OpenAI safety monitoring. Preferred over deprecated user."),
  style: z.enum(["vivid", "natural"]).optional().describe("DALL-E 3 style option."),
} as const;

export const googleInputShape = {
  ...commonImageShape,
  model: nonEmptyString.default("gemini-3.1-flash-image").describe("Google image model ID. Defaults to Nano Banana 2."),
  output_format: z.enum(["png", "jpeg"]).optional().describe("Requested Google image output format. Omit to use the provider default."),
  previous_interaction_id: nonEmptyString.optional().describe("Continue a Google image editing conversation using metadata.interactionId from a previous result. Requires that interaction to remain available in the same provider account."),
  thinking_level: z.enum(["minimal", "medium", "high"]).optional().describe("Nano Banana 2.1 supports minimal, medium and high. Older Flash Image and Lite accept minimal or high."),
  aspect_ratio: nonEmptyString.optional().describe("Aspect ratio, for example 1:1, 16:9, 9:16, 4:3, or 3:2."),
  image_size: z
    .enum(["512", "0.5K", "1K", "2K", "4K"])
    .optional()
    .describe('Google image size where supported. Nano Banana 2.1 supports 1K, 2K, and 4K; 512 (legacy 0.5K) is only supported on Gemini 3.1 Flash Image, and Lite supports 1K.'),
} as const;

export const xaiInputShape = {
  ...commonImageShape,
  input_images: z.array(nonEmptyString).max(5).optional().describe("Up to 5 local references for Imagine Image 2.0 and its redirected quality/pro slugs. Up to 3 for legacy 1.0."),
  model: nonEmptyString.default("grok-imagine-image-2.0").describe("xAI/Grok image model ID. Defaults to Imagine Image 2.0."),
  quality: z.enum(["low", "medium", "auto"]).optional().describe("Imagine Image 2.0 quality. Provider auto currently uses low for generation and medium for editing, with different costs. Set low or medium to pin quality."),
  aspect_ratio: nonEmptyString.optional().describe("Aspect ratio, for example 1:1, 16:9, 9:16, 3:2, or auto."),
  resolution: z.enum(["1k", "2k"]).optional().describe("xAI image resolution."),
} as const;

export const openAIParamsSchema = z.object(openAIInputShape).strict();
export const googleParamsSchema = z.object(googleInputShape).strict();
export const xaiParamsSchema = z.object(xaiInputShape).strict();

export type ReturnMode = z.infer<typeof returnModeSchema>;
export type OpenAIParams = z.infer<typeof openAIParamsSchema>;
export type GoogleParams = z.infer<typeof googleParamsSchema>;
export type XAIParams = z.infer<typeof xaiParamsSchema>;
