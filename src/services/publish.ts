/**
 * Publish posts to the actual social platforms.
 *
 * Currently supports:
 *   - Facebook Pages (text + single image)
 *
 * Uses the tokens stored via oauth.ts. For Facebook, posting to a Page
 * requires the *page* access token (not the user token), fetched from
 * /me/accounts on demand.
 */

import type { PostBundle, PlatformPost } from "@/stores/posts";
import type { Platform } from "@/lib/platforms";
import { loadTokens } from "./oauth";

export interface PublishResult {
  ok: boolean;
  platform: Platform;
  postId?: string;
  error?: string;
}

async function apiGet(url: string): Promise<{ ok: boolean; status: number; data: unknown }> {
  if (!window.electronAPI) throw new Error("Electron API not available");
  return await window.electronAPI.apiRequest({ url, method: "GET" });
}

async function apiPost(
  url: string,
  body: Record<string, string>,
): Promise<{ ok: boolean; status: number; data: unknown }> {
  if (!window.electronAPI) throw new Error("Electron API not available");
  const form = new URLSearchParams(body).toString();
  return await window.electronAPI.apiRequest({
    url,
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
}

interface FbPageEntry {
  id: string;
  name: string;
  access_token: string;
}

/**
 * Fetch the user's pages. Returns [] if none or token lacks the scope.
 */
async function fetchFacebookPages(userToken: string): Promise<FbPageEntry[]> {
  const res = await apiGet(
    `https://graph.facebook.com/v19.0/me/accounts?access_token=${encodeURIComponent(userToken)}`,
  );
  if (!res.ok) return [];
  const data = res.data as { data?: FbPageEntry[] };
  return data.data ?? [];
}

/**
 * Publish a single platform post to Facebook (first accessible Page).
 * Returns the post id on success.
 */
async function publishToFacebook(
  post: PlatformPost,
  media: { base64?: string; mimeType: string; url: string }[],
): Promise<PublishResult> {
  try {
    const tokens = await loadTokens("facebook");
    if (!tokens) return { ok: false, platform: "facebook", error: "Not connected to Facebook." };

    const pages = await fetchFacebookPages(tokens.access_token);
    if (pages.length === 0) {
      return {
        ok: false,
        platform: "facebook",
        error: "No Facebook Pages found. You need to be an admin of a Page, and the connected token must include pages_show_list + pages_manage_posts.",
      };
    }

    // Use the first Page. TODO: let the user pick if they have multiple.
    const page = pages[0];

    const caption = [
      post.text,
      post.hashtags.length ? post.hashtags.map((h) => `#${h}`).join(" ") : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    // If there's an image, use /photos with the image URL. If it's a data URL
    // or blob URL we can't post directly — FB needs a public URL. For the MVP
    // we post text-only when the media isn't a URL the internet can fetch.
    const hasPublicImage = media.find(
      (m) => m.url && /^https?:\/\//.test(m.url),
    );

    if (hasPublicImage) {
      const res = await apiPost(
        `https://graph.facebook.com/v19.0/${page.id}/photos`,
        {
          url: hasPublicImage.url,
          caption,
          access_token: page.access_token,
        },
      );
      if (!res.ok) {
        return {
          ok: false,
          platform: "facebook",
          error: `Facebook rejected photo post: ${JSON.stringify(res.data)}`,
        };
      }
      const d = res.data as { id?: string; post_id?: string };
      return { ok: true, platform: "facebook", postId: d.post_id || d.id };
    }

    // Text-only post to the Page feed
    const res = await apiPost(
      `https://graph.facebook.com/v19.0/${page.id}/feed`,
      {
        message: caption,
        access_token: page.access_token,
      },
    );
    if (!res.ok) {
      return {
        ok: false,
        platform: "facebook",
        error: `Facebook rejected post: ${JSON.stringify(res.data)}`,
      };
    }
    const d = res.data as { id?: string };
    return { ok: true, platform: "facebook", postId: d.id };
  } catch (err) {
    return {
      ok: false,
      platform: "facebook",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Publish every enabled, supported post in the bundle. Returns per-platform results.
 */
export async function publishBundle(bundle: PostBundle): Promise<PublishResult[]> {
  const results: PublishResult[] = [];

  for (const post of bundle.posts) {
    if (!post.enabled || !post.text) continue;

    if (post.platform === "facebook") {
      results.push(await publishToFacebook(post, bundle.media));
    } else {
      // Other platforms not yet implemented
      results.push({
        ok: false,
        platform: post.platform,
        error: `${post.platform} posting isn't wired up yet — it's on the roadmap.`,
      });
    }
  }

  return results;
}
