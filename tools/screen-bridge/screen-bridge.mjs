#!/usr/bin/env node
/**
 * Cross-platform On-Demand Screen Bridge for Ruriru Companion (Windows / Linux / macOS).
 *
 * Strictly ON-DEMAND only:
 *   1. Checks Active Window against Built-in Privacy Patterns + User Blacklist BEFORE capture.
 *   2. Captures JPEG and returns base64, immediately deleting any temp file (ephemeral).
 *
 * Commands:
 *   capture [--blacklist kw1,kw2] [--blacklist-file /path/to/list.json] [--no-blacklist]
 */

import { execFile } from "node:child_process";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ALLOWED_COMMANDS = new Set(["capture"]);

const BUILTIN_PRIVACY_PATTERNS = [
  "bitwarden",
  "1password",
  "keepass",
  "lastpass",
  "dashlane",
  "enpass",
  "proton pass",
  "gnome-keyring",
  "kwallet",
  "incognito",
  "inprivate",
  "private browsing",
  "tor browser",
  "hyprlock",
  "swaylock",
  "i3lock",
  "lockscreen",
  "loginwindow",
];

function out(obj, exitCode = 0) {
  process.stdout.write(JSON.stringify(obj) + "\n", () => {
    process.exit(exitCode);
  });
}

function isRedacted(app, title, userBlacklist) {
  const haystack = `${app || ""} ${title || ""}`.toLowerCase();
  for (const pat of BUILTIN_PRIVACY_PATTERNS) {
    if (haystack.includes(pat)) return true;
  }
  for (const pat of userBlacklist) {
    const clean = String(pat || "").trim().toLowerCase();
    if (clean && haystack.includes(clean)) return true;
  }
  return false;
}

async function getActiveWindowQuick() {
  const platform = process.platform;
  if (platform === "linux") {
    try {
      const { stdout } = await execFileAsync("hyprctl", ["activewindow", "-j"], { timeout: 1500 });
      const d = JSON.parse(stdout.trim() || "{}");
      return { app: String(d.class || ""), title: String(d.title || ""), hidden: Boolean(d.hidden) };
    } catch {
      return { app: "", title: "", hidden: false };
    }
  }
  if (platform === "win32") {
    try {
      const ps = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class WinScr {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
}
"@
$h = [WinScr]::GetForegroundWindow()
$sb = New-Object System.Text.StringBuilder 256
if ($h -ne [IntPtr]::Zero) { [WinScr]::GetWindowText($h, $sb, $sb.Capacity) | Out-Null }
$sb.ToString()
`;
      const encoded = Buffer.from(ps, "utf16le").toString("base64");
      const { stdout } = await execFileAsync(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
        { timeout: 2500 }
      );
      return { app: "", title: stdout.trim(), hidden: false };
    } catch {
      return { app: "", title: "", hidden: false };
    }
  }
  if (platform === "darwin") {
    try {
      const { stdout } = await execFileAsync(
        "osascript",
        ["-e", 'tell application "System Events" to get name of first application process whose frontmost is true'],
        { timeout: 2000 }
      );
      return { app: stdout.trim(), title: "", hidden: false };
    } catch {
      return { app: "", title: "", hidden: false };
    }
  }
  return { app: "", title: "", hidden: false };
}

async function captureLinux() {
  const tmpFile = join(tmpdir(), `ruriru-screen-${Date.now()}.jpg`);
  try {
    try {
      await execFileAsync("grim", ["-t", "jpeg", "-q", "75", tmpFile], { timeout: 5000 });
    } catch {
      await execFileAsync("scrot", ["-q", "75", tmpFile], { timeout: 5000 });
    }
    const buf = readFileSync(tmpFile);
    return buf;
  } finally {
    if (existsSync(tmpFile)) {
      try {
        unlinkSync(tmpFile);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

async function captureWindows() {
  const ps = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$bmp = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
$ms = New-Object System.IO.MemoryStream
$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Jpeg)
$g.Dispose()
$bmp.Dispose()
[Convert]::ToBase64String($ms.ToArray())
`;
  const encoded = Buffer.from(ps, "utf16le").toString("base64");
  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
    { timeout: 6000, maxBuffer: 15 * 1024 * 1024 }
  );
  return Buffer.from(stdout.trim(), "base64");
}

async function captureMac() {
  const tmpFile = join(tmpdir(), `ruriru-screen-${Date.now()}.jpg`);
  try {
    await execFileAsync("screencapture", ["-x", "-t", "jpg", tmpFile], { timeout: 5000 });
    return readFileSync(tmpFile);
  } finally {
    if (existsSync(tmpFile)) {
      try {
        unlinkSync(tmpFile);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

function parseArgs(argv) {
  const args = argv.slice(2);
  let cmd = "";
  let blacklist = [];
  let blacklistFile = "";
  let skipBlacklist = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--blacklist" && i + 1 < args.length) {
      blacklist = args[++i].split(",").map((s) => s.trim()).filter(Boolean);
    } else if (a === "--blacklist-file" && i + 1 < args.length) {
      blacklistFile = args[++i];
    } else if (a === "--no-blacklist") {
      skipBlacklist = true;
    } else if (!cmd) {
      cmd = a.trim().toLowerCase();
    }
  }

  if (blacklistFile && existsSync(blacklistFile)) {
    try {
      const parsed = JSON.parse(readFileSync(blacklistFile, "utf8"));
      if (Array.isArray(parsed)) blacklist = blacklist.concat(parsed);
    } catch {
      // ignore malformed blacklist file
    }
  }

  return { cmd, blacklist, skipBlacklist };
}

async function main() {
  const { cmd, blacklist, skipBlacklist } = parseArgs(process.argv);
  if (!ALLOWED_COMMANDS.has(cmd)) {
    return out(
      { ok: false, error: "command_not_allowed", allowed: Array.from(ALLOWED_COMMANDS) },
      1
    );
  }

  const platform = process.platform;
  try {
    if (!skipBlacklist) {
      const active = await getActiveWindowQuick();
      if (active.hidden || isRedacted(active.app, active.title, blacklist)) {
        return out({
          ok: true,
          blocked: true,
          reason: active.hidden ? "hidden_window" : "privacy_blacklist",
          mimeType: "",
          bytes: 0,
          base64: "",
          platform,
        });
      }
    }

    let buf;
    if (platform === "linux") buf = await captureLinux();
    else if (platform === "win32") buf = await captureWindows();
    else if (platform === "darwin") buf = await captureMac();
    else return out({ ok: false, error: "unsupported_platform", platform }, 1);

    return out({
      ok: true,
      blocked: false,
      mimeType: "image/jpeg",
      bytes: buf.length,
      base64: buf.toString("base64"),
      platform,
    });
  } catch (err) {
    return out({ ok: false, error: err?.message || "screen_capture_failed", platform }, 1);
  }
}

main();
