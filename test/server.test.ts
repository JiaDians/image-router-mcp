import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import { createServer } from "../src/index.js";
import { setOpenAIClientForTests } from "../src/providers/openai.js";

afterEach(() => setOpenAIClientForTests(undefined));

describe("MCP client interoperability", () => {
  it("advertises the package version, new parameters and executes an image tool", async () => {
    const calls: unknown[] = [];
    setOpenAIClientForTests({ images: {
      generate: async (body: unknown) => {
        calls.push(body);
        return { created: 1, data: [{ b64_json: Buffer.from("image").toString("base64") }] };
      },
      edit: async () => { throw new Error("unexpected edit"); },
    } });
    const server = createServer();
    const client = new Client({ name: "image-router-test", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);
      const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
      expect(client.getServerVersion()?.version).toBe(packageJson.version);
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual(["google_generate_image", "openai_generate_image", "xai_generate_image"]);
      expect(tools.find((tool) => tool.name === "openai_generate_image")?.inputSchema.properties?.quality).toMatchObject({ enum: expect.arrayContaining(["xhigh", "max"]) });
      expect(tools.find((tool) => tool.name === "google_generate_image")?.inputSchema.properties).toHaveProperty("previous_interaction_id");
      const openAIFields = tools.find((tool) => tool.name === "openai_generate_image")?.inputSchema.properties;
      expect(openAIFields?.output_format).toMatchObject({ enum: expect.arrayContaining(["svg", "gif"]) });
      expect(openAIFields?.frame_count).toMatchObject({ minimum: 2, maximum: 16 });
      expect(openAIFields).toHaveProperty("markup");
      expect(openAIFields?.safety_identifier).toMatchObject({ maxLength: 128 });
      expect(tools.find((tool) => tool.name === "google_generate_image")?.inputSchema.properties?.thinking_level).toMatchObject({ enum: expect.arrayContaining(["medium"]) });
      expect(tools.find((tool) => tool.name === "xai_generate_image")?.inputSchema.properties?.input_images).toMatchObject({ maxItems: 5 });

      const missingArguments = await client.callTool({ name: "openai_generate_image" });
      expect(missingArguments.isError).toBe(true);
      expect(JSON.stringify(missingArguments.content)).toContain("prompt");
      expect(calls).toHaveLength(0);

      const result = await client.callTool({ name: "openai_generate_image", arguments: {
        prompt: "cat", model: "gpt-image-2.5-flare", quality: "max", return_mode: "inline",
      } });
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toMatchObject({ provider: "openai", model: "gpt-image-2.5-flare", images: [{ mimeType: "image/png", bytes: 5 }] });
      expect(result.content).toEqual(expect.arrayContaining([{ type: "image", data: Buffer.from("image").toString("base64"), mimeType: "image/png" }]));
      expect(calls[0]).toMatchObject({ quality: "max" });

      const invalid = await client.callTool({ name: "xai_generate_image", arguments: { prompt: "cat", input_images: Array(6).fill("a.png") } });
      expect(invalid.isError).toBe(true);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
