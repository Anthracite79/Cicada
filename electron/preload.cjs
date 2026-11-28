const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  // Claude CLI
  claudeDetect: () => ipcRenderer.invoke("claude-detect"),
  claudeCliRun: (opts) => ipcRenderer.invoke("claude-cli-run", opts),
  onClaudeCliChunk: (requestId, cb) => {
    const handler = (_e, chunk) => cb(chunk);
    ipcRenderer.on(`claude-cli-chunk:${requestId}`, handler);
    return () => ipcRenderer.removeListener(`claude-cli-chunk:${requestId}`, handler);
  },
  onClaudeCliEnd: (requestId, cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on(`claude-cli-end:${requestId}`, handler);
    return () => ipcRenderer.removeListener(`claude-cli-end:${requestId}`, handler);
  },
  onClaudeCliError: (requestId, cb) => {
    const handler = (_e, err) => cb(err);
    ipcRenderer.on(`claude-cli-error:${requestId}`, handler);
    return () => ipcRenderer.removeListener(`claude-cli-error:${requestId}`, handler);
  },

  // File / directory pickers
  selectFiles: (options) => ipcRenderer.invoke("select-files", options),
  selectDirectory: () => ipcRenderer.invoke("select-directory"),
  openExternal: (url) => ipcRenderer.invoke("open-external", url),
  platform: process.platform,

  // Secure credential storage (OS keychain)
  secureSet: (key, value) => ipcRenderer.invoke("secure-set", key, value),
  secureGet: (key) => ipcRenderer.invoke("secure-get", key),
  secureDelete: (key) => ipcRenderer.invoke("secure-delete", key),

  // OAuth
  oauthRun: (config) => ipcRenderer.invoke("oauth-run", config),
  oauthRedirectUri: (websiteUrl) => ipcRenderer.invoke("oauth-redirect-uri", websiteUrl),

  // API proxy (bypasses browser CORS for platform APIs)
  apiRequest: (opts) => ipcRenderer.invoke("api-request", opts),

  // URL fetch (bypasses renderer CORS — for brand analysis)
  fetchUrl: (url) => ipcRenderer.invoke("fetch-url", url),

  // Write an image to a scoped temp dir so the Claude Code CLI can read it
  writeTempImage: (opts) => ipcRenderer.invoke("write-temp-image", opts),

  // Save cicada-auth.html to a location of the user's choice
  saveCicadaAuthFile: () => ipcRenderer.invoke("save-cicada-auth-file"),
});
