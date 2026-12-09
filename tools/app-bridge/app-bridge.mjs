#!/usr/bin/env node
/**
 * Cross-platform App Bridge for Ruriru Companion (Windows / Linux / macOS).
 *
 * Safe, allowlisted CLI wrapper for scanning installed applications and
 * opening/closing ONLY user-approved apps (MCP-style registry).
 *
 * Commands:
 *   scan                      -> List installed apps as JSON
 *   open <appId>              -> Open an approved app (requires --allowlist or RURIRU_ALLOWED_APPS)
 *   close <appId>             -> Gracefully close an approved app
 *   force-close <appId>       -> Force-kill an approved app (End Task)
 */

import { execFile, spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ALLOWED_COMMANDS = new Set(["scan", "open", "close", "force-close"]);

function out(obj, exitCode = 0) {
  process.stdout.write(JSON.stringify(obj) + "\n");
  process.exit(exitCode);
}

// ============================================================================
// SCAN INSTALLED APPS (Per OS)
// ============================================================================

function cleanDesktopExec(rawExec) {
  if (!rawExec) return "";
  // Remove freedesktop field codes (%u, %U, %f, %F, %i, %c, %k)
  return rawExec
    .replace(/\s+%[uUfFickdnNvm]/g, "")
    .trim();
}

function guessProcessName(execStr, desktopId) {
  if (!execStr) return desktopId.replace(/\.desktop$/, "");
  const tokens = execStr.trim().split(/\s+/);
  let bin = tokens[0] || "";
  if (bin === "env" && tokens.length > 1) {
    const next = tokens.find((t, i) => i > 0 && !t.includes("="));
    if (next) bin = next;
  }
  return basename(bin).replace(/^["']|["']$/g, "");
}

function scanLinuxApps() {
  const dirs = [
    "/usr/share/applications",
    "/usr/local/share/applications",
    join(homedir(), ".local/share/applications"),
    "/var/lib/flatpak/exports/share/applications",
    join(homedir(), ".local/share/flatpak/exports/share/applications"),
  ];

  const seen = new Map();
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    let files = [];
    try {
      files = readdirSync(dir);
    } catch {
      continue;
    }
    for (const file of files) {
      if (!file.endsWith(".desktop")) continue;
      const fullPath = join(dir, file);
      let content = "";
      try {
        content = readFileSync(fullPath, "utf8");
      } catch {
        continue;
      }

      const lines = content.split(/\r?\n/);
      let inEntry = false;
      let name = "";
      let execLine = "";
      let noDisplay = false;
      let hidden = false;
      let type = "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("[")) {
          inEntry = trimmed === "[Desktop Entry]";
          continue;
        }
        if (!inEntry || !trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim();
        if (key === "Type") type = val;
        else if (key === "Name" && !name) name = val;
        else if (key === "Exec" && !execLine) execLine = val;
        else if (key === "NoDisplay" && val.toLowerCase() === "true") noDisplay = true;
        else if (key === "Hidden" && val.toLowerCase() === "true") hidden = true;
      }

      if (type !== "Application" || noDisplay || hidden || !name || !execLine) continue;

      const id = file.replace(/\.desktop$/, "");
      const exec = cleanDesktopExec(execLine);
      const processName = guessProcessName(exec, id);
      if (!seen.has(id)) {
        seen.set(id, {
          id,
          name,
          exec,
          processName,
          platform: "linux",
        });
      }
    }
  }

  return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
}

async function scanWindowsApps() {
  const ps = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Get-StartApps | Sort-Object Name | ForEach-Object {
  [PSCustomObject]@{
    id = [string]$_.AppID
    name = [string]$_.Name
    exec = "shell:AppsFolder\\" + [string]$_.AppID
    processName = ([string]$_.Name -replace '\\s+', '')
    platform = "win32"
  }
} | ConvertTo-Json -Compress
`;
  const encoded = Buffer.from(ps, "utf16le").toString("base64");
  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
    { timeout: 8000, maxBuffer: 4 * 1024 * 1024 }
  );
  const parsed = JSON.parse(stdout.trim() || "[]");
  return Array.isArray(parsed) ? parsed : [parsed];
}

function scanMacApps() {
  const dirs = ["/Applications", join(homedir(), "Applications")];
  const seen = new Map();
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    let entries = [];
    try {
      entries = readdirSync(dir);
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.endsWith(".app")) continue;
      const name = entry.replace(/\.app$/, "");
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      if (!seen.has(id)) {
        seen.set(id, {
          id,
          name,
          exec: join(dir, entry),
          processName: name,
          platform: "darwin",
        });
      }
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
}

async function scanApps() {
  const platform = process.platform;
  if (platform === "linux") return scanLinuxApps();
  if (platform === "win32") return scanWindowsApps();
  if (platform === "darwin") return scanMacApps();
  throw new Error(`unsupported_platform:${platform}`);
}

// ============================================================================
// OPEN / CLOSE (Strictly from allowlist)
// ============================================================================

function loadAllowlist(allowlistPath) {
  if (!allowlistPath || !existsSync(allowlistPath)) {
    return [];
  }
  const raw = JSON.parse(readFileSync(allowlistPath, "utf8"));
  return Array.isArray(raw) ? raw : [];
}

function openApp(appEntry) {
  const platform = process.platform;
  if (platform === "linux") {
    // Prefer gtk-launch by desktop id if available, otherwise spawn detached exec
    const child = spawn("gtk-launch", [appEntry.id], {
      detached: true,
      stdio: "ignore",
    });
    child.on("error", () => {
      const parts = appEntry.exec.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || [];
      if (parts.length > 0) {
        const bin = parts[0].replace(/^["']|["']$/g, "");
        const args = parts.slice(1).map((a) => a.replace(/^["']|["']$/g, ""));
        const fb = spawn(bin, args, { detached: true, stdio: "ignore" });
        fb.unref();
      }
    });
    child.unref();
    return { ok: true, action: "open", id: appEntry.id, name: appEntry.name, platform };
  }

  if (platform === "win32") {
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", `Start-Process '${appEntry.exec.replace(/'/g, "''")}'`],
      { detached: true, stdio: "ignore" }
    );
    child.unref();
    return { ok: true, action: "open", id: appEntry.id, name: appEntry.name, platform };
  }

  if (platform === "darwin") {
    const child = spawn("open", ["-a", appEntry.name], {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    return { ok: true, action: "open", id: appEntry.id, name: appEntry.name, platform };
  }

  throw new Error(`unsupported_platform:${platform}`);
}

async function closeApp(appEntry, force = false) {
  const platform = process.platform;
  const procName = appEntry.processName || appEntry.name;

  if (platform === "linux") {
    const sig = force ? "-KILL" : "-TERM";
    await execFileAsync("pkill", [sig, "-i", "-x", procName], { timeout: 3000 }).catch(async () => {
      await execFileAsync("pkill", [sig, "-i", "-f", procName], { timeout: 3000 });
    });
    return { ok: true, action: force ? "force-close" : "close", id: appEntry.id, name: appEntry.name, platform };
  }

  if (platform === "win32") {
    const safeName = procName.replace(/\.exe$/i, "").replace(/'/g, "''");
    if (force) {
      await execFileAsync("taskkill", ["/IM", `${safeName}.exe`, "/F"], { timeout: 4000 });
    } else {
      const ps = `Get-Process -Name '${safeName}' -ErrorAction SilentlyContinue | ForEach-Object { $_.CloseMainWindow() | Out-Null }`;
      await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
        timeout: 4000,
      });
    }
    return { ok: true, action: force ? "force-close" : "close", id: appEntry.id, name: appEntry.name, platform };
  }

  if (platform === "darwin") {
    if (force) {
      await execFileAsync("killall", ["-9", procName], { timeout: 3000 });
    } else {
      const safeApp = appEntry.name.replace(/"/g, '\\"');
      await execFileAsync("osascript", ["-e", `tell application "${safeApp}" to quit`], {
        timeout: 3000,
      });
    }
    return { ok: true, action: force ? "force-close" : "close", id: appEntry.id, name: appEntry.name, platform };
  }

  throw new Error(`unsupported_platform:${platform}`);
}

// ============================================================================
// MAIN
// ============================================================================

function parseArgs(argv) {
  const args = argv.slice(2);
  let cmd = "";
  let targetId = "";
  let allowlistPath = process.env.RURIRU_ALLOWED_APPS || "";

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--allowlist" && i + 1 < args.length) {
      allowlistPath = args[++i];
    } else if (!cmd) {
      cmd = a.trim().toLowerCase();
    } else if (!targetId) {
      targetId = a.trim();
    }
  }
  return { cmd, targetId, allowlistPath };
}

async function main() {
  const { cmd, targetId, allowlistPath } = parseArgs(process.argv);
  if (!ALLOWED_COMMANDS.has(cmd)) {
    out(
      {
        ok: false,
        error: "command_not_allowed",
        allowed: Array.from(ALLOWED_COMMANDS),
      },
      1
    );
  }

  try {
    if (cmd === "scan") {
      const apps = await scanApps();
      return out({ ok: true, platform: process.platform, count: apps.length, apps });
    }

    if (!targetId) {
      return out({ ok: false, error: "missing_app_id" }, 1);
    }

    const allowlist = loadAllowlist(allowlistPath);
    const entry = allowlist.find((a) => a.id === targetId);
    if (!entry) {
      return out({ ok: false, error: "app_not_in_allowlist", id: targetId }, 1);
    }

    if (cmd === "open") {
      if (entry.allowOpen === false) {
        return out({ ok: false, error: "open_not_allowed", id: targetId }, 1);
      }
      return out(openApp(entry));
    }

    if (cmd === "close" || cmd === "force-close") {
      if (entry.allowClose !== true) {
        return out({ ok: false, error: "close_not_allowed", id: targetId }, 1);
      }
      return out(await closeApp(entry, cmd === "force-close"));
    }
  } catch (err) {
    return out({ ok: false, error: err?.message || "execution_failed", platform: process.platform }, 1);
  }
}

main();
