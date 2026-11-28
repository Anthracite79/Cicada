const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const { runOAuth, REDIRECT_URI, redirectUriForWebsite } = require("./oauth.cjs");
const { detectClaude, runClaudeCli } = require("./claude-cli.cjs");

let keytar = null;
try {
  keytar = require("keytar");
} catch (e) {
  console.warn("keytar unavailable — credentials will not be persisted securely");
}

const SERVICE_NAME = "app.cicada.social";
let mainWindow;

const isDev = !!process.env.VITE_DEV_SERVER_URL;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    center: true,
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    trafficLightPosition: { x: 16, y: 18 },
    backgroundColor: "#0A0A0B",
    show: false,
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.cjs"),
      webSecurity: true,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ---------------- File pickers ----------------

ipcMain.handle("select-files", async (_event, options) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ["openFile", "multiSelections"],
    filters: [
      {
        name: "Media",
        extensions: [
          "jpg", "jpeg", "png", "gif", "webp", "mp4", "mov", "avi", "pdf",
        ],
      },
    ],
    ...options,
  });
  return result.filePaths;
});

ipcMain.handle("select-directory", async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ["openDirectory", "createDirectory"],
  });
  return result.filePaths[0] || null;
});

ipcMain.handle("open-external", async (_event, url) => {
  await shell.openExternal(url);
});

// ---------------- Secure credential storage ----------------

ipcMain.handle("secure-set", async (_event, key, value) => {
  if (!keytar) return { ok: false, error: "keytar unavailable" };
  await keytar.setPassword(SERVICE_NAME, key, value);
  return { ok: true };
});

ipcMain.handle("secure-get", async (_event, key) => {
  if (!keytar) return null;
  return await keytar.getPassword(SERVICE_NAME, key);
});

ipcMain.handle("secure-delete", async (_event, key) => {
  if (!keytar) return { ok: false };
  await keytar.deletePassword(SERVICE_NAME, key);
  return { ok: true };
});

// ---------------- OAuth ----------------

ipcMain.handle("oauth-run", async (_event, config) => {
  try {
    const tokens = await runOAuth(config);
    return { ok: true, tokens };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("oauth-redirect-uri", async (_event, websiteUrl) =>
  websiteUrl ? redirectUriForWebsite(websiteUrl) : REDIRECT_URI,
);

// Save the bundled cicada-auth.html to a user-chosen location so the user
// can upload it to their website root.
ipcMain.handle("save-cicada-auth-file", async () => {
  try {
    const fs = require("fs");
    const pathMod = require("path");

    // In packaged builds the file is inside app.asar under dist/cicada-auth.html
    // (Vite copies public/* into dist/). In dev it's in public/.
    const candidates = [
      pathMod.join(__dirname, "..", "dist", "cicada-auth.html"),
      pathMod.join(__dirname, "..", "public", "cicada-auth.html"),
      pathMod.join(process.resourcesPath || "", "app.asar", "dist", "cicada-auth.html"),
    ];
    const src = candidates.find((p) => { try { return fs.existsSync(p); } catch { return false; } });
    if (!src) return { ok: false, error: "cicada-auth.html not found in bundle." };

    const result = await dialog.showSaveDialog(mainWindow, {
      title: "Save cicada-auth.html",
      defaultPath: "cicada-auth.html",
      filters: [{ name: "HTML", extensions: ["html"] }],
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };

    fs.copyFileSync(src, result.filePath);
    return { ok: true, path: result.filePath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ---------------- Claude CLI bridge ----------------

ipcMain.handle("claude-detect", async () => detectClaude());

ipcMain.handle("claude-cli-run", async (_event, opts) => {
  const detection = detectClaude();
  if (!detection.cliInstalled || !detection.cliPath) {
    return { ok: false, error: "Claude CLI not found" };
  }
  try {
    runClaudeCli(mainWindow, { ...opts, cliPath: detection.cliPath });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ---------------- API proxy (to bypass CORS for platform APIs) ----------------

ipcMain.handle("api-request", async (_event, opts) => {
  try {
    const res = await fetch(opts.url, {
      method: opts.method || "GET",
      headers: opts.headers || {},
      body: opts.body,
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText,
      data,
    };
  } catch (err) {
    return { ok: false, status: 0, statusText: "Network error", data: { error: err.message } };
  }
});

/**
 * Fetch a URL from the main process (bypasses renderer CORS).
 * Returns the first 12,000 chars of text content for Claude analysis.
 */
ipcMain.handle("fetch-url", async (_event, url) => {
  try {
    const https = require("https");
    const http = require("http");
    const { URL } = require("url");

    const parsed = new URL(url);
    const lib = parsed.protocol === "https:" ? https : http;

    const text = await new Promise((resolve, reject) => {
      const req = lib.get(
        url,
        {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml,*/*",
            "Accept-Language": "en-GB,en;q=0.9",
          },
          timeout: 10000,
        },
        (res) => {
          // Follow one redirect
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            const redirectLib = res.headers.location.startsWith("https") ? https : http;
            redirectLib.get(res.headers.location, { headers: req.headers }, (r2) => {
              let body = "";
              r2.on("data", (c) => (body += c));
              r2.on("end", () => resolve(body));
            }).on("error", reject);
            return;
          }
          let body = "";
          res.on("data", (chunk) => (body += chunk));
          res.on("end", () => resolve(body));
        },
      );
      req.on("error", reject);
      req.on("timeout", () => { req.destroy(); reject(new Error("Timeout")); });
    });

    // Strip HTML tags, collapse whitespace, truncate
    const stripped = String(text)
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim()
      .slice(0, 12000);

    return { ok: true, text: stripped };
  } catch (err) {
    return { ok: false, text: "", error: err.message };
  }
});

/**
 * Write a base64 image into the app's userData directory so Claude Code CLI
 * can read it without triggering macOS TCC prompts. Returns the absolute
 * path plus the scoped directory the CLI should be allowed to touch.
 */
ipcMain.handle("write-temp-image", async (_event, opts) => {
  try {
    const fs = require("fs");
    const os = require("os");
    const pathMod = require("path");

    const dir = pathMod.join(app.getPath("userData"), "cli-images");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const ext =
      opts.mimeType === "image/png" ? "png" :
      opts.mimeType === "image/gif" ? "gif" :
      opts.mimeType === "image/webp" ? "webp" : "jpg";

    const safeId = String(opts.id || Date.now()).replace(/[^a-zA-Z0-9_-]/g, "");
    const filePath = pathMod.join(dir, `${safeId}.${ext}`);

    fs.writeFileSync(filePath, Buffer.from(opts.base64, "base64"));

    return { ok: true, path: filePath, dir };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});
