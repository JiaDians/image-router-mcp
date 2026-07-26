import { GoogleGenAI } from "@google/genai";

import { base64FromUrl, bytesFromBase64, loadInputImages } from "../files.js";
import { requireEnv } from "../errors.js";
import type { GoogleParams } from "../schemas.js";
import type { GeneratedImage, ProviderResult } from "../types.js";

export type GoogleImageClient = {
  interactions: {
    create: GoogleGenAI["interactions"]["create"];
  };
};

let googleClient: GoogleImageClient | undefined;

function getGoogleClient(): GoogleImageClient {
  if (!googleClient) {
    googleClient = new GoogleGenAI({ apiKey: requireEnv(["GOOGLE_API_KEY", "GEMINI_API_KEY"]) });
  }
  return googleClient;
}

export function setGoogleClientForTests(client: GoogleImageClient | undefined): void {
  googleClient = client;
}

export async function generateGoogleImage(params: GoogleParams, client: GoogleImageClient = getGoogleClient()): Promise<ProviderResult> {
  const model = process.env.DEFAULT_GOOGLE_IMAGE_MODEL ?? params.model;
  const inputImages = await loadInputImages(params.input_images);
  const input = [
    ...inputImages.map((image) => ({
      type: "image" as const,
      data: image.data,
      mime_type: image.mimeType,
    })),
    { type: "text" as const, text: params.prompt },
  ];

  const response = await client.interactions.create({
    model,
    input,
    response_format: {
      type: "image",
      delivery: "inline",
      ...(params.aspect_ratio ? { aspect_ratio: params.aspect_ratio } : {}),
      ...(params.image_size ? { image_size: params.image_size === "0.5K" ? "512" : params.image_size } : {}),
    },
  });

  const outputImage = response.output_image;
  let image: GeneratedImage | undefined;
  if (outputImage?.data) {
    image = {
      data: outputImage.data,
      mimeType: outputImage.mime_type ?? "image/png",
      bytes: bytesFromBase64(outputImage.data),
    };
  } else if (outputImage?.uri) {
    image = { ...(await base64FromUrl(outputImage.uri)), url: outputImage.uri };
  }

  if (!image) {
    throw new Error(response.output_text || `Google interaction ${response.status} did not include generated image data.`);
  }

  return {
    provider: "google",
    model,
    images: [image],
    text: response.output_text || undefined,
    metadata: {
      interactionId: response.id,
      status: response.status,
      usage: response.usage,
    },
  };
}
