/// <reference types="vite/client" />

interface OAuthRunConfig {
  authUrl: string;
  tokenUrl: string;
  clientId: string;
  clientSecret?: string;
  scope: string;
  usePkce: boolean;
  tokenAuth?: "body" | "basic";
  extraAuthParams?: Record<string, string>;
  redirectUri?: string;
}

interface ApiRequestOpts {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

interface ClaudeDetectionResult {
  appInstalled: boolean;
  cliInstalled: boolean;
  cliPath: string | null;
  available: boolean;
}

interface ClaudeCliRunOpts {
  requestId: string;
  prompt: string;
  imageDir?: string;
}

interface ElectronAPI {
  selectFiles: (options?: Record<string, unknown>) => Promise<string[]>;
  selectDirectory: () => Promise<string | null>;
  openExternal: (url: string) => Promise<void>;
  platform: string;
  secureSet: (key: string, value: string) => Promise<{ ok: boolean; error?: string }>;
  secureGet: (key: string) => Promise<string | null>;
  secureDelete: (key: string) => Promise<{ ok: boolean }>;
  oauthRun: (config: OAuthRunConfig) => Promise<{
    ok: boolean;
    tokens?: {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
      token_type?: string;
      scope?: string;
      raw?: unknown;
    };
    error?: string;
  }>;
  oauthRedirectUri: (websiteUrl?: string) => Promise<string>;
  apiRequest: (opts: ApiRequestOpts) => Promise<{
    ok: boolean;
    status: number;
    statusText: string;
    data: unknown;
  }>;
  fetchUrl: (url: string) => Promise<{ ok: boolean; text: string; error?: string }>;
  writeTempImage: (opts: { id: string; base64: string; mimeType: string }) =>
    Promise<{ ok: boolean; path?: string; dir?: string; error?: string }>;
  saveCicadaAuthFile: () => Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }>;

  // Claude CLI
  claudeDetect: () => Promise<ClaudeDetectionResult>;
  claudeCliRun: (opts: ClaudeCliRunOpts) => Promise<{ ok: boolean; error?: string }>;
  onClaudeCliChunk: (requestId: string, cb: (chunk: string) => void) => () => void;
  onClaudeCliEnd: (requestId: string, cb: (data: { code: number; full: string }) => void) => () => void;
  onClaudeCliError: (requestId: string, cb: (err: string) => void) => () => void;
}

interface Window {
  electronAPI?: ElectronAPI;
}
