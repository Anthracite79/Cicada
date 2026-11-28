/**
 * Routes Claude requests to either:
 *   - Anthropic API (preferred when API key is set)
 *   - Local Claude CLI (fallback, text-only — cannot send images)
 *
 * Policy:
 *   - API is preferred whenever the user has an API key. An explicit key means
 *     the user has configured Claude access deliberately, and the API supports
 *     everything including image input.
 *   - The CLI is used only when no API key is set AND no messages contain images.
 *     The CLI path cannot transmit images, and the user would otherwise hit a
 *     silent hang while Claude Code tries to work out what they meant.
 */

import type { ChatMessage } from "@/stores/chat";
import type { BrandContext } from "@/stores/onboarding";
import type { PostBundle } from "@/stores/posts";
import { sendMessage as sendViaApi, parseCaptions } from "./claude";
import { sendViaClaudeCli, detectClaude } from "./claude-desktop";

export { parseCaptions };

export type ClaudeSource = "cli" | "api" | "none";

/**
 * Resolve which source is available.
 * Both sources support images now — the CLI reads them from a scoped
 * temp dir using its Read tool.
 */
export async function resolveClaudeSource(
  apiKey: string,
  _hasImages = false,
): Promise<ClaudeSource> {
  // API wins when a key is set — more reliable, supports streaming image input.
  if (apiKey) return "api";
  const detection = await detectClaude();
  if (detection.cliInstalled) return "cli";
  return "none";
}

export async function sendToClaude(opts: {
  messages: ChatMessage[];
  brand?: Partial<BrandContext>;
  starredPosts?: PostBundle[];
  apiKey: string;
  model?: string;
  onStream?: (chunk: string) => void;
}): Promise<{ response: string; source: ClaudeSource }> {
  const source = await resolveClaudeSource(opts.apiKey);

  if (source === "none") {
    throw new Error(
      "No way to reach Claude. Add an API key in Settings or install Claude Code.",
    );
  }

  if (source === "cli") {
    const response = await sendViaClaudeCli(
      opts.messages,
      opts.brand,
      opts.starredPosts,
      opts.onStream,
    );
    return { response, source: "cli" };
  }

  const response = await sendViaApi(
    opts.messages,
    opts.brand,
    opts.starredPosts,
    opts.model,
    opts.onStream,
  );
  return { response, source: "api" };
}
