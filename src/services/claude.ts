import Anthropic from "@anthropic-ai/sdk";
import type { ChatMessage, MediaFile } from "@/stores/chat";
import { buildSystemPrompt } from "@/lib/prompts";
import type { BrandContext } from "@/stores/onboarding";
import type { PostBundle } from "@/stores/posts";
import type { Platform } from "@/lib/platforms";

let client: Anthropic | null = null;

export function initClient(apiKey: string) {
  client = new Anthropic({
    apiKey,
    dangerouslyAllowBrowser: true,
  });
}

function mediaToContent(
  media: MediaFile[],
): Anthropic.Messages.ContentBlockParam[] {
  return media
    .filter((m) => m.type === "image" && m.base64)
    .map((m) => ({
      type: "image" as const,
      source: {
        type: "base64" as const,
        media_type: m.mimeType as
          | "image/jpeg"
          | "image/png"
          | "image/gif"
          | "image/webp",
        data: m.base64!,
      },
    }));
}

function buildMessages(
  messages: ChatMessage[],
): Anthropic.Messages.MessageParam[] {
  return messages.map((msg) => {
    if (msg.role === "user" && msg.media?.length) {
      const content: Anthropic.Messages.ContentBlockParam[] = [
        ...mediaToContent(msg.media),
        { type: "text", text: msg.content },
      ];
      return { role: "user" as const, content };
    }
    return { role: msg.role as "user" | "assistant", content: msg.content };
  });
}

export interface GeneratedCaptions {
  captions: Record<
    Platform,
    {
      text: string;
      hashtags: string[];
    }
  >;
}

export async function sendMessage(
  messages: ChatMessage[],
  brand?: Partial<BrandContext>,
  starredPosts?: PostBundle[],
  model?: string,
  onStream?: (chunk: string) => void,
): Promise<string> {
  if (!client) throw new Error("Claude client not initialized");

  const apiMessages = buildMessages(messages);
  const systemPrompt = buildSystemPrompt(brand, starredPosts);

  const stream = await client.messages.stream({
    model: model || "claude-sonnet-4-5-20250514",
    max_tokens: 4096,
    system: systemPrompt,
    messages: apiMessages,
  });

  let fullResponse = "";

  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      fullResponse += event.delta.text;
      onStream?.(fullResponse);
    }
  }

  return fullResponse;
}

export function parseCaptions(response: string): GeneratedCaptions | null {
  const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/);
  if (!jsonMatch) return null;

  try {
    return JSON.parse(jsonMatch[1]) as GeneratedCaptions;
  } catch {
    return null;
  }
}
