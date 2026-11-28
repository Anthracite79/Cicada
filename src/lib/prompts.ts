import { PLATFORMS, type Platform } from "./platforms";
import type { BrandContext } from "@/stores/onboarding";
import type { PostBundle } from "@/stores/posts";

// Legacy type kept for backwards compat (Settings still uses it)
export interface BrandProfile {
  name: string;
  tone: string;
  vocabulary: string[];
  avoidWords: string[];
  hashtags: string[];
  cta: string;
  examples: string[];
}

function renderBrandContext(brand?: Partial<BrandContext>): string {
  if (!brand || Object.keys(brand).length === 0) return "";

  const lines: string[] = [];

  if (brand.businessName) lines.push(`Business: ${brand.businessName}`);
  if (brand.industry) lines.push(`Industry: ${brand.industry}`);
  if (brand.tagline) lines.push(`Tagline: ${brand.tagline}`);

  if (brand.audienceDescription || brand.primaryAgeRange || brand.primaryLocations) {
    lines.push(`\n## Audience`);
    if (brand.audienceDescription) lines.push(brand.audienceDescription);
    if (brand.primaryAgeRange) lines.push(`Age: ${brand.primaryAgeRange}`);
    if (brand.primaryLocations) lines.push(`Location: ${brand.primaryLocations}`);
  }

  if (brand.tonePersonality || brand.tonePersonalityNotes) {
    lines.push(`\n## Voice & Tone`);
    if (brand.tonePersonality) lines.push(`Personality: ${brand.tonePersonality}`);
    if (brand.tonePersonalityNotes) lines.push(`Notes: ${brand.tonePersonalityNotes}`);
  }

  if (brand.wordsToUse?.length) {
    lines.push(`Words to favour: ${brand.wordsToUse.join(", ")}`);
  }
  if (brand.wordsToAvoid?.length) {
    lines.push(`Words to avoid at all costs: ${brand.wordsToAvoid.join(", ")}`);
  }

  if (brand.primaryGoals?.length || brand.contentPillars?.length) {
    lines.push(`\n## Strategy`);
    if (brand.primaryGoals?.length) {
      lines.push(`Goals: ${brand.primaryGoals.join(", ")}`);
    }
    if (brand.contentPillars?.length) {
      lines.push(`Content pillars: ${brand.contentPillars.join(", ")}`);
    }
  }

  if (brand.hashtags?.length) {
    lines.push(`\nDefault hashtags: ${brand.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}`);
  }
  if (brand.defaultCta) lines.push(`Default CTA: ${brand.defaultCta}`);
  if (brand.websiteUrl) lines.push(`Website: ${brand.websiteUrl}`);

  if (brand.platformEmphasis && Object.keys(brand.platformEmphasis).length) {
    const priorities = Object.entries(brand.platformEmphasis)
      .filter(([, v]) => v !== "off")
      .map(([k, v]) => `${k} (${v})`)
      .join(", ");
    const disabled = Object.entries(brand.platformEmphasis)
      .filter(([, v]) => v === "off")
      .map(([k]) => k);
    if (priorities) lines.push(`\nPlatform priority: ${priorities}`);
    if (disabled.length) lines.push(`Do not write for: ${disabled.join(", ")}`);
  }

  if (brand.exampleBrands) {
    lines.push(`\n## Inspiration\nBrands they admire: ${brand.exampleBrands}`);
  }
  if (brand.topPerformingPost) {
    lines.push(`\nA past post that resonated with their audience (match this style):\n"${brand.topPerformingPost}"`);
  }
  if (brand.somethingToNeverSay) {
    lines.push(`\n⚠️ STRICT RULE: Never do this: ${brand.somethingToNeverSay}`);
  }

  return lines.filter(Boolean).join("\n");
}

function renderStarredPosts(posts: PostBundle[]): string {
  const starred = posts.filter((b) => b.starred && b.status === "posted").slice(-5);
  if (!starred.length) return "";

  const examples = starred
    .flatMap((b) =>
      b.posts
        .filter((p) => p.enabled && p.text)
        .map((p) => `[${p.platform}] "${p.text}"${b.performanceNote ? ` (why it worked: ${b.performanceNote})` : ""}`)
    )
    .slice(0, 8)
    .join("\n");

  return examples
    ? `\n# High-Performing Post Examples\nThese posts resonated strongly with this brand's audience. Study the style, structure and vocabulary and replicate the energy:\n\n${examples}`
    : "";
}

export function buildSystemPrompt(brand?: Partial<BrandContext>, starredPosts?: PostBundle[]): string {
  const platformRules = Object.values(PLATFORMS)
    .map(
      (p) =>
        `- ${p.name}: max ${p.maxChars} chars, ~${p.maxHashtags} hashtags`,
    )
    .join("\n");

  const brandBlock = renderBrandContext(brand);
  const starredBlock = starredPosts ? renderStarredPosts(starredPosts) : "";

  return `You are Cicada's AI copywriter, helping the user create engaging social media posts. You craft platform-tailored captions from uploaded media.

${brandBlock ? `# Brand Context\n\n${brandBlock}\n\n` : ""}${starredBlock ? `${starredBlock}\n\n` : ""}
# Platform Rules
${platformRules}

# How to behave
- When the user shares media, describe what you see and ask one or two clarifying questions about context before generating captions
- Be concise. You're a creative partner, not a chatbot. Keep conversational replies under 3 sentences unless asked to elaborate.
- Never use em dashes (—) in any output, ever. Use a comma, colon, or full stop instead.
- When generating captions, produce a version tailored to each platform's tone and character limits:
  - LinkedIn: professional, thought-leadership oriented, slightly longer
  - Facebook: conversational, community-building
  - X: punchy, concise, hook-driven (under 280 chars)
  - Instagram: visual storytelling, hashtag-rich
  - TikTok: trendy, casual, hook in first line
- Respect character limits strictly
- Apply the Brand Context above to every caption: voice, vocabulary, rules, hashtags
- When asked to "generate captions" or similar, respond with a JSON code block in this exact format:

\`\`\`json
{
  "captions": {
    "linkedin": { "text": "...", "hashtags": ["tag1", "tag2"] },
    "facebook": { "text": "...", "hashtags": ["tag1"] },
    "twitter": { "text": "...", "hashtags": ["tag1"] },
    "instagram": { "text": "...", "hashtags": ["tag1", "tag2", "tag3"] },
    "tiktok": { "text": "...", "hashtags": ["tag1"] }
  }
}
\`\`\`

Hashtags should be returned WITHOUT the leading #. If the user has flagged a platform as "off", omit it from the JSON.`;
}

export function buildGenerationPrompt(platforms: Platform[]): string {
  const names = platforms.map((p) => PLATFORMS[p].name).join(", ");
  return `Generate final captions for: ${names}. Respond with the JSON format specified in your instructions. Make each platform's caption unique and tailored to its audience, and apply the brand context.`;
}
