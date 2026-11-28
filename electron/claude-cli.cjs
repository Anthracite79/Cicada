/**
 * Claude CLI bridge.
 * Detects and shells out to the `claude` CLI (Claude Code) or Claude.app,
 * so users who already have Claude installed don't need an API key.
 */
const { existsSync } = require("fs");
const { spawn, spawnSync } = require("child_process");
const os = require("os");
const path = require("path");

const APP_LOCATIONS = [
  "/Applications/Claude.app",
  path.join(os.homedir(), "Applications/Claude.app"),
  "C:\\Program Files\\Claude\\Claude.exe",
  path.join(os.homedir(), "AppData/Local/Programs/Claude/Claude.exe"),
];

const CLI_CANDIDATES = [
  "claude",
  path.join(os.homedir(), ".claude/bin/claude"),
  path.join(os.homedir(), ".local/bin/claude"),
  "/usr/local/bin/claude",
  "/opt/homebrew/bin/claude",
];

/**
 * Returns what Claude is available on this machine.
 */
function detectClaude() {
  const appFound = APP_LOCATIONS.some((p) => existsSync(p));

  let cliPath = null;
  // First try `which claude` through the shell (picks up PATH)
  const which = spawnSync("which", ["claude"], { encoding: "utf-8" });
  if (which.status === 0 && which.stdout.trim()) {
    cliPath = which.stdout.trim();
  } else {
    // Fallback to known install locations
    for (const candidate of CLI_CANDIDATES) {
      if (existsSync(candidate)) {
        cliPath = candidate;
        break;
      }
    }
  }

  return {
    appInstalled: appFound,
    cliInstalled: !!cliPath,
    cliPath,
    available: appFound || !!cliPath,
  };
}

/**
 * Run a one-shot prompt through the `claude` CLI and stream output.
 * Uses --output-format stream-json for structured streaming.
 *
 * @param {BrowserWindow} win - For sending stream events back to the renderer
 * @param {object} opts
 * @param {string} opts.requestId - correlation id
 * @param {string} opts.cliPath
 * @param {string} opts.prompt - full prompt text (system + user content)
 * @param {string[]} [opts.imagePaths] - absolute file paths for attached images
 */
function runClaudeCli(win, opts) {
  const { requestId, cliPath, prompt, imageDir } = opts;

  // --print        : non-interactive, stream response to stdout and exit
  // --add-dir      : when images are attached, scope file access to our
  //                  temp image dir so Claude Code can read the attached images.
  // --disallowed-tools ... : disable dangerous tools. Without this, Claude Code
  //                  may attempt Bash/AppleScript and trigger macOS TCC prompts
  //                  (including "control other apps"), leading to multi-minute
  //                  hangs. `Read` stays allowed when an imageDir is passed so
  //                  Claude Code can read the attached images.
  //
  // NOTE: `--bare` is intentionally NOT used. It disables OAuth and keychain
  // reads, which breaks auth for users logged in via `claude login`
  // (the Pro/Max subscription flow). The cost is that user hooks and
  // plugins may load, but tool restrictions below still prevent damage.
  const args = ["--print"];

  if (imageDir) {
    args.push("--add-dir", imageDir);
  }

  // Tools to block. If we're passing images, Read must stay allowed.
  const disallowed = [
    "Bash",
    "Write",
    "Edit",
    "Glob",
    "Grep",
    "WebFetch",
    "WebSearch",
    "Task",
    "NotebookEdit",
    "SlashCommand",
  ];
  if (!imageDir) disallowed.push("Read");

  args.push("--disallowed-tools", ...disallowed);

  const child = spawn(cliPath, args, {
    env: { ...process.env },
  });

  let buffered = "";
  let stderrBuf = "";
  let finished = false;

  // Hard timeout — if the CLI hasn't responded in 90s, kill it.
  const timeout = setTimeout(() => {
    if (!finished) {
      try { child.kill("SIGTERM"); } catch { /* noop */ }
      win.webContents.send(
        `claude-cli-error:${requestId}`,
        "Claude CLI timed out after 90 seconds.",
      );
      finished = true;
    }
  }, 90_000);

  child.stdout.on("data", (chunk) => {
    const text = chunk.toString("utf-8");
    buffered += text;
    win.webContents.send(`claude-cli-chunk:${requestId}`, text);
  });

  child.stderr.on("data", (chunk) => {
    const text = chunk.toString("utf-8");
    stderrBuf += text;
    console.warn("[claude cli stderr]", text);
  });

  child.on("close", (code) => {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    // If non-zero exit, surface stderr so the user sees why
    if (code !== 0 && stderrBuf.trim()) {
      win.webContents.send(
        `claude-cli-error:${requestId}`,
        `Claude CLI exited with code ${code}: ${stderrBuf.trim().slice(-400)}`,
      );
      return;
    }
    win.webContents.send(`claude-cli-end:${requestId}`, {
      code,
      full: buffered,
    });
  });

  child.on("error", (err) => {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    win.webContents.send(`claude-cli-error:${requestId}`, err.message);
  });

  // Write the prompt to stdin, then close
  child.stdin.write(prompt);
  child.stdin.end();

  return child;
}

module.exports = { detectClaude, runClaudeCli };
