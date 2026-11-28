/**
 * Brand Analysis Service
 *
 * Fetches social profile URLs, extracts visible text, and asks Claude to
 * analyse the brand's existing voice, tone, and content strategy.
 * Results are merged into BrandContext.
 */

import type { BrandContext } from "@/stores/onboarding";

export interface AnalysisResult {
  /** How it went — shown to user */
  summary: string;
  /** Structured brand insights to merge */
  insights: Partial<BrandContext>;
  /** Per-URL status */
  urlResults: { url: string; ok: boolean; chars: number }[];
}

/**
 * Fetch text content from one URL via Electron main process.
 * Falls back gracefully in browser/dev contexts.
 */
async function fetchPageText(url: string): Promise<{ text: string; ok: boolean }> {
  if (window.electronAPI?.fetchUrl) {
    const result = await window.electronAPI.fetchUrl(url);
    return { text: result.text, ok: result.ok };
  }
  // Dev fallback — can't fetch cross-origin in browser
  return { text: "", ok: false };
}

/**
 * Build the analysis prompt from the scraped content and existing brand data.
 */
function buildAnalysisPrompt(
  scrapedContent: { url: string; text: string }[],
  existingBrand: Partial<BrandContext>,
): string {
  const contentBlocks = scrapedContent
    .filter((c) => c.text.length > 100)
    .map((c) => `URL: ${c.url}\n\n${c.text.slice(0, 4000)}`)
    .join("\n\n---\n\n");

  const existingContext = existingBrand.businessName
    ? `The brand is called "${existingBrand.businessName}" and operates in ${existingBrand.industry || "an unspecified industry"}.`
    : "";

  return `${existingContext ? existingContext + "\n\n" : ""}Analyse the following social media and web content and extract the brand's voice, tone, content patterns, and audience. Be concise.

${contentBlocks}

Respond with ONLY a JSON object in this exact format (no markdown, no explanation):
{
  "tonePersonality": "one of: Professional & authoritative | Warm & conversational | Playful & witty | Bold & provocative | Minimal & understated | Inspirational & uplifting | Educational & informative | Cheeky & self-aware",
  "tonePersonalityNotes": "2-3 sentences describing their voice, quirks, and what makes it distinctive",
  "audienceDescription": "who their audience appears to be based on the content",
  "wordsToUse": ["word1", "word2", "word3"],
  "wordsToAvoid": [],
  "contentPillars": ["pillar1", "pillar2", "pillar3"],
  "summary": "2 sentences for the user explaining what you found"
}`;
}

/**
 * Parse Claude's JSON response into brand insights.
 */
function parseAnalysisResponse(response: string): {
  insights: Partial<BrandContext>;
  summary: string;
} {
  try {
    // Strip any markdown code fences if present
    const clean = response.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(clean);
    const { summary, ...rest } = parsed;
    return { insights: rest as Partial<BrandContext>, summary: summary || "Analysis complete." };
  } catch {
    return { insights: {}, summary: "Could not parse analysis results." };
  }
}

/**
 * Main entry point. Fetches URLs, sends to Claude, returns insights.
 * Caller is responsible for calling setBrand() with the insights.
 */
export async function analyseBrandUrls(
  urls: string[],
  existingBrand: Partial<BrandContext>,
  sendToClaude: (prompt: string) => Promise<string>,
): Promise<AnalysisResult> {
  const urlResults: { url: string; ok: boolean; chars: number }[] = [];
  const scrapedContent: { url: string; text: string }[] = [];

  // Fetch all URLs in parallel
  const fetches = await Promise.allSettled(
    urls.map(async (url) => {
      const { text, ok } = await fetchPageText(url);
      urlResults.push({ url, ok, chars: text.length });
      if (ok && text.length > 100) {
        scrapedContent.push({ url, text });
      }
    }),
  );
  void fetches; // results captured in urlResults

  if (scrapedContent.length === 0) {
    return {
      summary: "Could not fetch content from the provided URLs. You can still enter your brand details manually.",
      insights: {},
      urlResults,
    };
  }

  const prompt = buildAnalysisPrompt(scrapedContent, existingBrand);
  let response = "";
  try {
    response = await sendToClaude(prompt);
  } catch {
    return {
      summary: "Analysis failed. Check your Claude connection in Settings.",
      insights: {},
      urlResults,
    };
  }

  const { insights, summary } = parseAnalysisResponse(response);

  return { summary, insights, urlResults };
}
