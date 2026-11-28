/**
 * OAuth 2.0 handler for Cicada.
 *
 * Flow:
 *   1. User uploads `cicada-auth.html` to their website (one time).
 *   2. They register `https://theirdomain.com/cicada-auth.html` as the
 *      OAuth redirect URI in each provider's developer console.
 *   3. When Connect is clicked, Cicada starts a tiny local listener on
 *      port 4873, then opens the provider's login URL in the default browser.
 *   4. User signs in on the provider (with their saved passwords + 2FA).
 *   5. Provider redirects the browser to
 *      `https://theirdomain.com/cicada-auth.html?code=XXX&state=YYY`
 *   6. That file's JavaScript reads the URL params and does
 *      `fetch('http://localhost:4873/cb?code=XXX&state=YYY')` to hand the code
 *      to Cicada. Cross-origin fetches from HTTPS pages to http://localhost
 *      work in every modern browser (localhost is a secure context).
 *   7. Cicada receives, shuts down the listener, exchanges code for tokens.
 *   8. The file shows an "Authenticated" message; the user closes the tab.
 *
 * No infrastructure we have to maintain. No custom URL schemes. Meta only
 * ever sees a real HTTPS URL on a real domain.
 */
const http = require("http");
const crypto = require("crypto");
const { shell } = require("electron");

const LISTEN_PORT = 4873;
const LOCALHOST_FALLBACK = `http://localhost:${LISTEN_PORT}/callback`;

// Track the current OAuth listener so we can force-close it between flows.
// This prevents EADDRINUSE when a previous attempt ended in an error and
// the orphaned server is still holding port 4873.
let activeServer = null;

function closeActiveServer() {
  return new Promise((resolve) => {
    if (!activeServer) return resolve();
    const s = activeServer;
    activeServer = null;
    try {
      s.closeAllConnections?.(); // Node 18+
    } catch { /* noop */ }
    try {
      s.close(() => resolve());
    } catch {
      resolve();
    }
    // Safety fallback — don't wait forever for close
    setTimeout(resolve, 1500);
  });
}

function randomString(len = 32) {
  return crypto.randomBytes(len).toString("base64url");
}

function pkceChallenge(verifier) {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

/**
 * Start a one-shot listener on localhost that accepts the OAuth code
 * from either (a) the user's hosted cicada-auth.html (via fetch) or
 * (b) a direct redirect when the localhost fallback is used.
 */
async function awaitCallback(state, expectHostedBounce, timeoutMs = 10 * 60 * 1000) {
  // Always close any lingering server from a previous attempt first.
  await closeActiveServer();

  return new Promise((resolve, reject) => {
    let settled = false;

    const server = http.createServer((req, res) => {
      // CORS preflight — the hosted cicada-auth.html does a simple GET, so
      // a preflight isn't required, but respond correctly if one arrives.
      const origin = req.headers.origin || "*";
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "600",
        });
        res.end();
        return;
      }

      const url = new URL(req.url, `http://localhost:${LISTEN_PORT}`);

      // Accept /cb (from cicada-auth.html) or /callback (localhost fallback)
      if (url.pathname !== "/cb" && url.pathname !== "/callback") {
        res.writeHead(404, { "Access-Control-Allow-Origin": origin });
        res.end();
        return;
      }

      const code = url.searchParams.get("code");
      const returnedState = url.searchParams.get("state");
      const error = url.searchParams.get("error");
      const errorDesc = url.searchParams.get("error_description");

      const finish = (status, payload) => {
        res.writeHead(status, {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": origin,
          "Cache-Control": "no-store",
        });
        res.end(JSON.stringify(payload));
      };

      if (error) {
        finish(400, { ok: false, error: errorDesc || error });
        if (!settled) { settled = true; server.close(); reject(new Error(errorDesc || error)); }
        return;
      }

      if (!code || returnedState !== state) {
        finish(400, { ok: false, error: "Invalid OAuth callback" });
        if (!settled) { settled = true; server.close(); reject(new Error("Invalid OAuth callback")); }
        return;
      }

      // Success — reply 200 so the page shows its success UI
      finish(200, { ok: true });

      if (!settled) { settled = true; server.close(); resolve(code); }
    });

    let retriedOnce = false;
    server.on("error", async (err) => {
      if (err && err.code === "EADDRINUSE" && !retriedOnce) {
        retriedOnce = true;
        // Something else (almost always an orphaned listener from our own
        // process) is holding the port. Wait a beat and retry.
        await new Promise((r) => setTimeout(r, 400));
        try { server.listen(LISTEN_PORT, "127.0.0.1"); return; } catch { /* fall through */ }
      }
      if (!settled) {
        settled = true;
        activeServer = null;
        if (err && err.code === "EADDRINUSE") {
          reject(new Error(
            "Port 4873 is already in use. Quit any other instance of Cicada and try again.",
          ));
        } else {
          reject(err);
        }
      }
    });

    server.on("close", () => {
      if (activeServer === server) activeServer = null;
    });

    activeServer = server;
    server.listen(LISTEN_PORT, "127.0.0.1");

    // If using the hosted bounce page, browsers sometimes retry. We give
    // a generous timeout so users have time to sign in and complete 2FA.
    setTimeout(() => {
      if (!settled) {
        settled = true;
        server.close();
        reject(new Error(
          expectHostedBounce
            ? "OAuth timed out. Did the redirect page load on your website?"
            : "OAuth timed out. Did you finish signing in?",
        ));
      }
    }, timeoutMs);
  });
}

/**
 * Run an OAuth 2.0 authorization-code flow.
 *
 * @param {object} opts
 * @param {string} opts.authUrl
 * @param {string} opts.tokenUrl
 * @param {string} opts.clientId
 * @param {string} [opts.clientSecret]
 * @param {string} opts.scope
 * @param {boolean} [opts.usePkce]
 * @param {object} [opts.extraAuthParams]
 * @param {string} [opts.tokenAuth]      "body" (default) or "basic"
 * @param {string} [opts.redirectUri]    User's hosted bounce URL, or omitted
 *                                       to use the localhost fallback.
 */
async function runOAuth(opts) {
  const state = randomString(16);
  const verifier = randomString(48);
  const challenge = opts.usePkce ? pkceChallenge(verifier) : null;
  const redirectUri = opts.redirectUri || LOCALHOST_FALLBACK;
  const usingHostedBounce = redirectUri !== LOCALHOST_FALLBACK;

  const authParams = new URLSearchParams({
    response_type: "code",
    client_id: opts.clientId,
    redirect_uri: redirectUri,
    scope: opts.scope,
    state,
    ...(opts.extraAuthParams || {}),
  });
  if (challenge) {
    authParams.set("code_challenge", challenge);
    authParams.set("code_challenge_method", "S256");
  }

  const fullAuthUrl = `${opts.authUrl}?${authParams.toString()}`;

  // Start listener before opening the browser — avoids race condition
  const codePromise = awaitCallback(state, usingHostedBounce);

  // Open the provider's consent page in the default browser
  let code;
  try {
    await shell.openExternal(fullAuthUrl);
    code = await codePromise;
  } catch (err) {
    // Ensure any listener is torn down if we bail out
    await closeActiveServer();
    throw err;
  }

  // Exchange code for access token
  const tokenBody = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: opts.clientId,
  });
  if (opts.clientSecret && opts.tokenAuth !== "basic") {
    tokenBody.set("client_secret", opts.clientSecret);
  }
  if (opts.usePkce) {
    tokenBody.set("code_verifier", verifier);
  }

  const headers = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
  };
  if (opts.clientSecret && opts.tokenAuth === "basic") {
    const basic = Buffer.from(
      `${opts.clientId}:${opts.clientSecret}`,
    ).toString("base64");
    headers.Authorization = `Basic ${basic}`;
  }

  const tokenRes = await fetch(opts.tokenUrl, {
    method: "POST",
    headers,
    body: tokenBody.toString(),
  });

  if (!tokenRes.ok) {
    const text = await tokenRes.text();
    throw new Error(
      `Token exchange failed: ${tokenRes.status} ${tokenRes.statusText} — ${text}`,
    );
  }

  const tokens = await tokenRes.json();
  return {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_in: tokens.expires_in,
    token_type: tokens.token_type || "Bearer",
    scope: tokens.scope || opts.scope,
    raw: tokens,
  };
}

/**
 * Derive the redirect URI from the user's website.
 * Example: "https://yourbrand.co.uk" -> "https://yourbrand.co.uk/cicada-auth.html"
 */
function redirectUriForWebsite(websiteUrl) {
  if (!websiteUrl || !websiteUrl.trim()) return LOCALHOST_FALLBACK;
  try {
    const u = new URL(websiteUrl.trim());
    if (!/^https?:$/.test(u.protocol)) return LOCALHOST_FALLBACK;
    const protocol = u.hostname === "localhost" ? u.protocol : "https:";
    return `${protocol}//${u.host}/cicada-auth.html`;
  } catch {
    return LOCALHOST_FALLBACK;
  }
}

module.exports = {
  runOAuth,
  redirectUriForWebsite,
  REDIRECT_URI: LOCALHOST_FALLBACK,
  REDIRECT_PORT: LISTEN_PORT,
  DEFAULT_REDIRECT_URI: LOCALHOST_FALLBACK,
};
