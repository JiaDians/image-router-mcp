import { createReadStream } from "node:fs";

import OpenAI from "openai";

import { bytesFromBase64, base64FromUrl, mimeFromPath } from "../files.js";
import { requireEnv, UserInputError } from "../errors.js";
import type { OpenAIParams } from "../schemas.js";
import type { GeneratedImage, ProviderResult } from "../types.js";

export type OpenAIImageClient = {
  images: {
    generate: OpenAI["images"]["generate"];
    edit: OpenAI["images"]["edit"];
  };
};

let openAIClient: OpenAIImageClient | undefined;

function getOpenAIClient(): OpenAIImageClient {
  if (!openAIClient) {
    openAIClient = new OpenAI({ apiKey: requireEnv(["OPENAI_API_KEY"]) });
  }
  return openAIClient;
}

export function setOpenAIClientForTests(client: OpenAIImageClient | undefined): void {
  openAIClient = client;
}

function isDallEModel(model: string): boolean {
  return model.startsWith("dall-e-");
}

async function imageFromOpenAIItem(item: { b64_json?: string | null; url?: string | null; revised_prompt?: string | null }, mimeType: string): Promise<GeneratedImage> {
  if (item.b64_json) {
    return {
      data: item.b64_json,
      mimeType,
      bytes: bytesFromBase64(item.b64_json),
      revisedPrompt: item.revised_prompt ?? undefined,
    };
  }
  if (item.url) {
    return { ...(await base64FromUrl(item.url)), url: item.url, revisedPrompt: item.revised_prompt ?? undefined };
  }
  throw new Error("OpenAI response did not include b64_json or url image data.");
}

export async function generateOpenAIImage(params: OpenAIParams, client: OpenAIImageClient = getOpenAIClient()): Promise<ProviderResult> {
  const model = params.model ?? process.env.DEFAULT_OPENAI_IMAGE_MODEL ?? "gpt-image-2.5-sunburst";
  const outputFormat = params.output_format ?? "png";
  const inputImages = params.input_images ?? [];
  const dallEModel = isDallEModel(model);
  const svgOrGif = outputFormat === "svg" || outputFormat === "gif";
  const pre25 = dallEModel || /^gpt-image-(?:1(?:[.-]|$)|2(?:-|$))/.test(model);
  if ((svgOrGif || params.complexity) && (pre25 || /^gpt-image-2\.5(?:-|$)/.test(model))) {
    throw new UserInputError("SVG, GIF and complexity require GPT Image 2.6 or a compatible newer model.");
  }
  if (svgOrGif && inputImages.length > 0) {
    for (const imagePath of inputImages) {
      mimeFromPath(imagePath);
    }
  }
  if (outputFormat === "svg" && (params.n ?? 1) !== 1) throw new UserInputError("SVG output requires n=1.");
  if (outputFormat !== "gif" && (params.frame_count !== undefined || params.frame_duration_ms !== undefined)) {
    throw new UserInputError("Animation frame options require GIF output.");
  }
  if (params.markup && (pre25 || !inputImages.length || !/\.png$/i.test(params.markup))) {
    throw new UserInputError("Markup requires a GPT Image 2.5 or newer edit with an input image and a transparent PNG overlay.");
  }
  if (params.output_compression !== undefined && (dallEModel || !["jpeg", "webp"].includes(outputFormat))) {
    throw new UserInputError("output_compression requires a GPT Image model with output_format jpeg or webp.");
  }
  if ((params.quality === "xhigh" || params.quality === "max") &&
      pre25) {
    throw new UserInputError("Quality xhigh and max require GPT Image 2.5 or a compatible newer model.");
  }
  // SDK 6 keeps Node.js 20 support. It forwards the API's new quality values unchanged,
  // but its type declarations predate GPT Image 2.5. Wire-format tests cover both endpoints.
  const quality = params.quality as OpenAI.ImageGenerateParamsNonStreaming["quality"];
  const gifOptions =
    outputFormat === "gif"
      ? { frame_count: params.frame_count, frame_duration_ms: params.frame_duration_ms }
      : {};
  const common = {
    model,
    prompt: params.prompt,
    n: params.n,
    size: params.size,
    user: params.user,
    ...(dallEModel
      ? { response_format: "b64_json" as const }
      : {
          background: params.background,
          // SDK 6 serializes these newer formats and fields (including safety_identifier) at runtime.
          output_format: outputFormat as OpenAI.ImageGenerateParamsNonStreaming["output_format"],
          complexity: params.complexity,
          output_compression: params.output_compression,
          moderation: params.moderation,
          ...(params.safety_identifier !== undefined && { safety_identifier: params.safety_identifier }),
        }),
  };

  const response = inputImages.length > 0
    ? await (async () => {
        if (params.quality === "hd") {
          throw new UserInputError('OpenAI image edits do not support quality "hd". Use standard, auto, low, medium, or high.');
        }
        return client.images.edit({
          ...common,
          ...gifOptions,
          ...(params.markup && { markup: createReadStream(params.markup) }),
          quality: quality as OpenAI.ImageEditParamsNonStreaming["quality"],
          image:
            inputImages.length === 1
              ? createReadStream(inputImages[0]!)
              : inputImages.map((imagePath) => createReadStream(imagePath)),
        });
      })()
    : await client.images.generate({
        ...common,
        quality,
        ...gifOptions,
        ...(dallEModel ? { style: params.style } : {}),
      });

  const data = "data" in response ? response.data ?? [] : [];
  if (data.length === 0) {
    throw new Error("OpenAI response did not include generated images.");
  }
  const mimeType = outputFormat === "svg" ? "image/svg+xml" : `image/${outputFormat}`;
  return {
    provider: "openai",
    model,
    images: await Promise.all(data.map((item) => imageFromOpenAIItem(item, mimeType))),
    metadata: {
      created: "created" in response ? response.created : undefined,
      usage: "usage" in response ? response.usage : undefined,
    },
  };
}
