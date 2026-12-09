#!/usr/bin/env node
/**
 * Cross-platform Activity Bridge for Ruriru Companion (Windows / Linux / macOS).
 *
 * Reads ONLY the active window (app class/name, title, fullscreen state) and idle time,
 * with strict Privacy Blacklist + hidden/private window redaction BEFORE returning anything.
 *
 * Commands:
 *   active | status [--blacklist kw1,kw2] [--blacklist-file /path/to/list.json]
 *   idle
 */

import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ALLOWED_COMMANDS = new Set(["active", "status", "idle"]);

// Built-in sensitive / private / hidden patterns that are ALWAYS redacted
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
  process.stdout.write(JSON.stringify(obj) + "\n");
  process.exit(exitCode);
}

function guessCategory(app, title) {
  const text = `${app} ${title}`.toLowerCase();
  if (/(code|vscode|vscodium|neovim|nvim|zed|cursor|intellij|webstorm|pycharm|android studio)/.test(text)) {
    return "code";
  }
  if (/(mpv|vlc|crunchyroll|bilibili|netflix|anime|episode|youtube)/.test(text)) {
    return "video";
  }
  if (/(steam_app_|genshin|starrail|zenless|valorant|elden|minecraft|osu!|cs2|dota2)/.test(text)) {
    return "game";
  }
  if (/(firefox|chromium|chrome|brave|edge|vivaldi|zen)/.test(text)) {
    return "browser";
  }
  return "app";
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

// ============================================================================
// LINUX (Hyprland -> X11 fallback)
// ============================================================================

async function linuxActiveWindow() {
  // 1. Hyprland (Wayland)
  try {
    const { stdout } = await execFileAsync("hyprctl", ["activewindow", "-j"], { timeout: 2000 });
    const data = JSON.parse(stdout.trim() || "{}");
    if (data && (data.class || data.title)) {
      return {
        app: String(data.class || data.initialClass || ""),
        title: String(data.title || ""),
        fullscreen: Boolean(data.fullscreen && data.fullscreen !== 0),
        hidden: Boolean(data.hidden),
        platform: "linux",
      };
    }
  } catch {
    // Fallback to X11 tools
  }

  // 2. X11 fallback (xdotool)
  try {
    const { stdout: winId } = await execFileAsync("xdotool", ["getactivewindow"], { timeout: 2000 });
    const id = winId.trim();
    if (id) {
      const { stdout: title } = await execFileAsync("xdotool", ["getwindowname", id], { timeout: 2000 });
      const { stdout: cls } = await execFileAsync("xdotool", ["getwindowclassname", id], {
        timeout: 2000,
      }).catch(() => ({ stdout: "" }));
      return {
        app: cls.trim(),
        title: title.trim(),
        fullscreen: false,
        hidden: false,
        platform: "linux",
      };
    }
  } catch {
    // No active window accessible
  }

  return { app: "", title: "", fullscreen: false, hidden: false, platform: "linux" };
}

async function linuxIdleMs() {
  try {
    const { stdout } = await execFileAsync("xprintidle", [], { timeout: 2000 });
    const ms = Number(stdout.trim());
    if (Number.isFinite(ms) && ms >= 0) return ms;
  } catch {
    // xprintidle not installed or pure Wayland without it
  }
  return null;
}

// ============================================================================
// WINDOWS (Win32 GetForegroundWindow + GetLastInputInfo via PowerShell)
// ============================================================================

async function windowsActiveWindow() {
  const ps = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class WinAct {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
}
"@
$h = [WinAct]::GetForegroundWindow()
if ($h -eq [IntPtr]::Zero) { @{ app=''; title=''; fullscreen=$false; hidden=$false; platform='win32' } | ConvertTo-Json -Compress; exit 0 }
$sb = New-Object System.Text.StringBuilder 512
[WinAct]::GetWindowText($h, $sb, $sb.Capacity) | Out-Null
$pidOut = 0
[WinAct]::GetWindowThreadProcessId($h, [ref]$pidOut) | Out-Null
$proc = Get-Process -Id $pidOut -ErrorAction SilentlyContinue
$app = if ($proc) { [string]$proc.ProcessName } else { '' }
@{ app=$app; title=$sb.ToString(); fullscreen=$false; hidden=$false; platform='win32' } | ConvertTo-Json -Compress
`;
  const encoded = Buffer.from(ps, "utf16le").toString("base64");
  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
    { timeout: 4000 }
  );
  return JSON.parse(stdout.trim());
}

async function windowsIdleMs() {
  const ps = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }
public class WinIdle {
  [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);
}
"@
$lii = New-Object LASTINPUTINFO
$lii.cbSize = [System.Runtime.InteropServices.Marshal]::SizeOf($lii)
if ([WinIdle]::GetLastInputInfo([ref]$lii)) {
  [Environment]::TickCount - [int]$lii.dwTime
} else { -1 }
`;
  const encoded = Buffer.from(ps, "utf16le").toString("base64");
  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
    { timeout: 4000 }
  );
  const ms = Number(stdout.trim());
  return Number.isFinite(ms) && ms >= 0 ? ms : null;
}

// ============================================================================
// macOS (osascript + ioreg HIDIdleTime)
// ============================================================================

async function macActiveWindow() {
  const script = `
tell application "System Events"
  set frontApp to first application process whose frontmost is true
  set appName to name of frontApp
  set winTitle to ""
  try
    set winTitle to name of front window of frontApp
  end try
  return appName & "\t" & winTitle
end tell
`;
  const { stdout } = await execFileAsync("osascript", ["-e", script], { timeout: 3000 });
  const [app = "", title = ""] = stdout.trim().split("\t");
  return { app, title, fullscreen: false, hidden: false, platform: "darwin" };
}

async function macIdleMs() {
  try {
    const { stdout } = await execFileAsync("ioreg", ["-c", "IOHIDSystem"], { timeout: 3000 });
    const m = stdout.match(/"HIDIdleTime"\s*=\s*(\d+)/);
    if (m) return Math.floor(Number(m[1]) / 1_000_000);
  } catch {
    // ignore
  }
  return null;
}

// ============================================================================
// MAIN
// ============================================================================

function parseArgs(argv) {
  const args = argv.slice(2);
  let cmd = "";
  let blacklist = [];
  let blacklistFile = "";

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--blacklist" && i + 1 < args.length) {
      blacklist = args[++i].split(",").map((s) => s.trim()).filter(Boolean);
    } else if (a === "--blacklist-file" && i + 1 < args.length) {
      blacklistFile = args[++i];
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

  return { cmd, blacklist };
}

async function main() {
  const { cmd, blacklist } = parseArgs(process.argv);
  if (!ALLOWED_COMMANDS.has(cmd)) {
    return out(
      { ok: false, error: "command_not_allowed", allowed: Array.from(ALLOWED_COMMANDS) },
      1
    );
  }

  const platform = process.platform;
  try {
    let idleMs = null;
    if (platform === "linux") idleMs = await linuxIdleMs();
    else if (platform === "win32") idleMs = await windowsIdleMs();
    else if (platform === "darwin") idleMs = await macIdleMs();

    if (cmd === "idle") {
      return out({ ok: true, idleMs, platform });
    }

    let win;
    if (platform === "linux") win = await linuxActiveWindow();
    else if (platform === "win32") win = await windowsActiveWindow();
    else if (platform === "darwin") win = await macActiveWindow();
    else return out({ ok: false, error: "unsupported_platform", platform }, 1);

    if (win.hidden || isRedacted(win.app, win.title, blacklist)) {
      return out({
        ok: true,
        blocked: true,
        reason: win.hidden ? "hidden_window" : "privacy_blacklist",
        app: "",
        title: "",
        fullscreen: false,
        category: "private",
        idleMs,
        platform,
      });
    }

    return out({
      ok: true,
      blocked: false,
      app: win.app,
      title: win.title,
      fullscreen: win.fullscreen,
      category: guessCategory(win.app, win.title),
      idleMs,
      platform,
    });
  } catch (err) {
    return out({ ok: false, error: err?.message || "execution_failed", platform }, 1);
  }
}

main();
