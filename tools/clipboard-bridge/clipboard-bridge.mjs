#!/usr/bin/env node
/**
 * Cross-platform Clipboard Bridge for Ruriru Companion (Windows / Linux / macOS).
 *
 * Strictly ON-DEMAND read-only (never poll in background).
 * Automatically caps text length and optionally redacts secrets/tokens/private keys.
 *
 * Commands:
 *   read [--no-redact]
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ALLOWED_COMMANDS = new Set(["read"]);
const MAX_CLIPBOARD_CHARS = 16000;

const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(?:sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16})\b/,
  /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/i,
  /^eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/,
];

function out(obj, exitCode = 0) {
  process.stdout.write(JSON.stringify(obj) + "\n");
  process.exit(exitCode);
}

function looksLikeSecret(text) {
  const trimmed = text.trim();
  return SECRET_PATTERNS.some((re) => re.test(trimmed));
}

async function readLinuxClipboard() {
  // 1. Wayland (wl-paste)
  try {
    const { stdout } = await execFileAsync("wl-paste", ["--no-newline"], {
      timeout: 2000,
      maxBuffer: 512 * 1024,
    });
    return stdout;
  } catch {
    // Try X11 fallbacks
  }
  // 2. X11 (xclip)
  try {
    const { stdout } = await execFileAsync("xclip", ["-selection", "clipboard", "-o"], {
      timeout: 2000,
      maxBuffer: 512 * 1024,
    });
    return stdout;
  } catch {
    // Try xsel
  }
  // 3. X11 (xsel)
  const { stdout } = await execFileAsync("xsel", ["--clipboard", "--output"], {
    timeout: 2000,
    maxBuffer: 512 * 1024,
  });
  return stdout;
}

async function readWindowsClipboard() {
  const ps = "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-Clipboard -Raw";
  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", ps],
    { timeout: 3000, maxBuffer: 512 * 1024 }
  );
  return stdout;
}

async function readMacClipboard() {
  const { stdout } = await execFileAsync("pbpaste", [], {
    timeout: 2000,
    maxBuffer: 512 * 1024,
  });
  return stdout;
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = (args.find((a) => !a.startsWith("--")) || "").trim().toLowerCase();
  const redact = !args.includes("--no-redact");

  if (!ALLOWED_COMMANDS.has(cmd)) {
    return out(
      { ok: false, error: "command_not_allowed", allowed: Array.from(ALLOWED_COMMANDS) },
      1
    );
  }

  const platform = process.platform;
  try {
    let raw = "";
    if (platform === "linux") raw = await readLinuxClipboard();
    else if (platform === "win32") raw = await readWindowsClipboard();
    else if (platform === "darwin") raw = await readMacClipboard();
    else return out({ ok: false, error: "unsupported_platform", platform }, 1);

    const text = String(raw || "");
    if (!text.trim()) {
      return out({ ok: true, empty: true, redacted: false, text: "", length: 0, platform });
    }

    if (redact && looksLikeSecret(text)) {
      return out({
        ok: true,
        empty: false,
        redacted: true,
        reason: "secret_pattern_detected",
        text: "",
        length: text.length,
        platform,
      });
    }

    const truncated = text.length > MAX_CLIPBOARD_CHARS;
    const finalText = truncated ? text.slice(0, MAX_CLIPBOARD_CHARS) : text;
    return out({
      ok: true,
      empty: false,
      redacted: false,
      truncated,
      length: text.length,
      text: finalText,
      platform,
    });
  } catch (err) {
    return out({ ok: false, error: err?.message || "clipboard_read_failed", platform }, 1);
  }
}

main();
