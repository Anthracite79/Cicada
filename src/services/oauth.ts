import { OAUTH_CONFIGS, type OAuthConfig } from "./oauth-configs";
import type { Platform } from "@/lib/platforms";

export interface OAuthCredentials {
  clientId: string;
  clientSecret: string;
}

export interface OAuthTokens {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
  raw?: unknown;
}

export interface ConnectedProfile {
  id: string;
  name: string;
  handle: string;
  avatar?: string;
}

function credKey(platform: Platform) {
  return `creds:${platform}`;
}

function tokenKey(platform: Platform) {
  return `tokens:${platform}`;
}

export async function saveCredentials(
  platform: Platform,
  creds: OAuthCredentials,
): Promise<void> {
  if (!window.electronAPI) throw new Error("Electron API not available");
  await window.electronAPI.secureSet(credKey(platform), JSON.stringify(creds));
}

export async function loadCredentials(
  platform: Platform,
): Promise<OAuthCredentials | null> {
  if (!window.electronAPI) return null;
  const raw = await window.electronAPI.secureGet(credKey(platform));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function saveTokens(
  platform: Platform,
  tokens: OAuthTokens,
): Promise<void> {
  if (!window.electronAPI) throw new Error("Electron API not available");
  await window.electronAPI.secureSet(tokenKey(platform), JSON.stringify(tokens));
}

export async function loadTokens(platform: Platform): Promise<OAuthTokens | null> {
  if (!window.electronAPI) return null;
  const raw = await window.electronAPI.secureGet(tokenKey(platform));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function clearConnection(platform: Platform): Promise<void> {
  if (!window.electronAPI) return;
  await window.electronAPI.secureDelete(credKey(platform));
  await window.electronAPI.secureDelete(tokenKey(platform));
}

/**
 * Run the OAuth flow and return the profile of the connected account.
 * If `websiteUrl` is provided, the redirect URI uses that domain
 * (e.g. https://yourbrand.co.uk/cicada-auth). Otherwise falls back to
 * http://localhost:4873/callback.
 */
export async function connectPlatform(
  platform: Platform,
  creds: OAuthCredentials,
  websiteUrl?: string,
): Promise<ConnectedProfile> {
  if (!window.electronAPI) {
    throw new Error("This feature requires the Cicada desktop app");
  }

  const cfg: OAuthConfig = OAUTH_CONFIGS[platform];

  // Save creds first so they persist even if OAuth fails
  await saveCredentials(platform, creds);

  // TikTok uses client_key instead of client_id in the auth URL
  const extraAuthParams = { ...(cfg.extraAuthParams || {}) };
  if (platform === "tiktok") {
    extraAuthParams.client_key = creds.clientId;
  }

  const redirectUri = websiteUrl
    ? await window.electronAPI.oauthRedirectUri(websiteUrl)
    : undefined;

  const result = await window.electronAPI.oauthRun({
    authUrl: cfg.authUrl,
    tokenUrl: cfg.tokenUrl,
    clientId: creds.clientId,
    clientSecret: cfg.requiresClientSecret ? creds.clientSecret : undefined,
    scope: cfg.scope,
    usePkce: cfg.usePkce,
    tokenAuth: cfg.tokenAuth,
    extraAuthParams,
    redirectUri,
  });

  if (!result.ok) {
    throw new Error(result.error || "OAuth failed");
  }

  await saveTokens(platform, result.tokens);

  // Verify the token works by fetching user info
  const profile = await verifyConnection(platform, result.tokens);
  return profile;
}

/**
 * Call the platform's "me" endpoint to confirm the token works and fetch profile.
 */
export async function verifyConnection(
  platform: Platform,
  tokens: OAuthTokens,
): Promise<ConnectedProfile> {
  if (!window.electronAPI) throw new Error("Electron API not available");

  const cfg = OAUTH_CONFIGS[platform];

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  // Meta (Facebook/Instagram) passes token as query param, others use Authorization
  let url = cfg.verifyUrl;
  if (platform === "facebook" || platform === "instagram") {
    const sep = url.includes("?") ? "&" : "?";
    url = `${url}${sep}access_token=${encodeURIComponent(tokens.access_token)}`;
  } else {
    headers.Authorization = `Bearer ${tokens.access_token}`;
  }

  // LinkedIn needs a special header
  if (platform === "linkedin") {
    headers["LinkedIn-Version"] = "202405";
  }

  const res = await window.electronAPI.apiRequest({
    url,
    method: "GET",
    headers,
  });

  if (!res.ok) {
    throw new Error(
      `Verification failed: ${res.status} ${JSON.stringify(res.data)}`,
    );
  }

  return cfg.verifyTransform(res.data);
}
