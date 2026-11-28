/**
 * Real Claude Desktop / Claude Code CLI detection + bridge.
 */

import type { ChatMessage } from "@/stores/chat";
import { buildSystemPrompt } from "@/lib/prompts";
import type { BrandContext } from "@/stores/onboarding";
import type { PostBundle } from "@/stores/posts";

export interface ClaudeDetection {
  appInstalled: boolean;
  cliInstalled: boolean;
  cliPath: string | null;
  available: boolean;
}

export async function detectClaudeDesktop(): Promise<boolean> {
  const detection = await detectClaude();
  return detection.available;
}

export async function detectClaude(): Promise<ClaudeDetection> {
  if (!window.electronAPI?.claudeDetect) {
    return { appInstalled: false, cliInstalled: false, cliPath: null, available: false };
  }
  return await window.electronAPI.claudeDetect();
}

/**
 * Run a chat through the Claude CLI. Streams chunks as they arrive.
 * Returns the full response once complete.
 */
export async function sendViaClaudeCli(
  messages: ChatMessage[],
  brand?: Partial<BrandContext>,
  starredPosts?: PostBundle[],
  onStream?: (chunk: string) => void,
): Promise<string> {
  if (!window.electronAPI?.claudeCliRun) {
    throw new Error("Claude CLI bridge not available");
  }

  const systemPrompt = buildSystemPrompt(brand, starredPosts);

  // Persist any attached images to a scoped temp dir so Claude Code can read
  // them. We then reference them by absolute path inside the prompt.
  let imageDir: string | undefined;
  const savedPaths: Record<string, string> = {}; // media.id -> path

  for (const msg of messages) {
    if (!msg.media?.length) continue;
    for (const m of msg.media) {
      if (m.type !== "image" || !m.base64 || savedPaths[m.id]) continue;
      if (!window.electronAPI?.writeTempImage) break;
      const result = await window.electronAPI.writeTempImage({
        id: m.id,
        base64: m.base64,
        mimeType: m.mimeType,
      });
      if (result.ok && result.path) {
        savedPaths[m.id] = result.path;
        if (result.dir) imageDir = result.dir;
      }
    }
  }

  // Build a single prompt string for the CLI
  let prompt = `${systemPrompt}\n\n`;
  prompt += `---\n\n`;
  for (const msg of messages) {
    if (msg.role === "user") {
      prompt += `User: ${msg.content}\n`;
      if (msg.media?.length) {
        const imagePaths = msg.media
          .filter((m) => m.type === "image" && savedPaths[m.id])
          .map((m) => `  - ${savedPaths[m.id]} (${m.name})`);
        if (imagePaths.length > 0) {
          prompt += `Attached images (read these files):\n${imagePaths.join("\n")}\n`;
        } else if (msg.media.length > 0) {
          prompt += `(Attached: ${msg.media.map((m) => m.name).join(", ")})\n`;
        }
      }
    } else {
      prompt += `Assistant: ${msg.content}\n`;
    }
    prompt += `\n`;
  }
  prompt += `Assistant:`;

  const requestId = crypto.randomUUID();
  let accumulated = "";

  return new Promise<string>((resolve, reject) => {
    const offChunk = window.electronAPI!.onClaudeCliChunk(requestId, (chunk) => {
      accumulated += chunk;
      onStream?.(accumulated);
    });
    const offEnd = window.electronAPI!.onClaudeCliEnd(requestId, (data) => {
      offChunk();
      offEnd();
      offError();
      if (data.code === 0) {
        resolve(data.full || accumulated);
      } else {
        reject(new Error(`Claude CLI exited with code ${data.code}`));
      }
    });
    const offError = window.electronAPI!.onClaudeCliError(requestId, (err) => {
      offChunk();
      offEnd();
      offError();
      reject(new Error(err));
    });

    window.electronAPI!.claudeCliRun({ requestId, prompt, imageDir }).then((res) => {
      if (!res.ok) {
        offChunk();
        offEnd();
        offError();
        reject(new Error(res.error || "Failed to start Claude CLI"));
      }
    });
  });
}

/**
 * Markdown prompt export — for users without Claude installed and no API key.
 */
export function generateClaudePromptFile(
  messages: ChatMessage[],
  brand?: Partial<BrandContext>,
): string {
  const systemPrompt = buildSystemPrompt(brand);
  let md = `# Cicada: Caption Generation\n\n`;
  md += `## Instructions\n\n${systemPrompt}\n\n`;
  md += `## Conversation\n\n`;

  for (const msg of messages) {
    if (msg.role === "user") {
      md += `### User\n\n${msg.content}\n\n`;
      if (msg.media?.length) {
        md += `**Attached media:** ${msg.media.map((m) => m.name).join(", ")}\n\n`;
      }
    } else {
      md += `### Assistant\n\n${msg.content}\n\n`;
    }
  }

  md += `---\n\nGenerate final captions for all platforms using the JSON format from the instructions above.\n`;
  return md;
}
