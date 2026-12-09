#!/usr/bin/env node
/**
 * Cross-platform Media Bridge for Ruriru Companion (Windows / Linux / macOS).
 *
 * Safe, allowlisted CLI wrapper so external consumers (UI, backend, or future AI)
 * only ever invoke fixed subcommands without raw shell access.
 *
 * Allowed commands:
 *   status | detect   -> Read currently playing/paused track metadata (JSON)
 *   play              -> Resume playback
 *   pause             -> Pause playback
 *   toggle            -> Toggle play/pause
 *   next              -> Skip to next track
 *   prev              -> Return to previous track
 *   watch             -> Stream JSON lines on media changes (Linux playerctl; polling fallback on Win/macOS)
 */

import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ALLOWED_COMMANDS = new Set([
  "status",
  "detect",
  "play",
  "pause",
  "toggle",
  "next",
  "prev",
  "watch",
]);

const COMMAND_ALIASES = {
  detect: "status",
};

function out(obj, exitCode = 0) {
  process.stdout.write(JSON.stringify(obj) + "\n");
  process.exit(exitCode);
}

function normalizeState(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "playing") return "playing";
  if (s === "paused") return "paused";
  if (s === "stopped") return "stopped";
  return "none";
}

function emptyStatus(platform) {
  return {
    ok: true,
    state: "none",
    player: "",
    title: "",
    artist: "",
    album: "",
    url: "",
    artUrl: "",
    platform,
  };
}

// ============================================================================
// LINUX (MPRIS via playerctl)
// ============================================================================

async function runPlayerctl(args) {
  const { stdout } = await execFileAsync("playerctl", args, {
    timeout: 3000,
    maxBuffer: 1024 * 1024,
  });
  return stdout.trim();
}

async function linuxPickPlayer() {
  let listRaw = "";
  try {
    listRaw = await runPlayerctl(["-l"]);
  } catch (err) {
    if (err?.code === "ENOENT") {
      throw new Error("playerctl_not_installed");
    }
    return "";
  }
  const players = listRaw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (players.length === 0) return "";

  let pausedCandidate = "";
  for (const p of players) {
    try {
      const st = normalizeState(await runPlayerctl(["-p", p, "status"]));
      if (st === "playing") return p;
      if (st === "paused" && !pausedCandidate) pausedCandidate = p;
    } catch {
      // Ignore players that vanish mid-query
    }
  }
  return pausedCandidate || players[0];
}

async function linuxStatus() {
  const player = await linuxPickPlayer();
  if (!player) return emptyStatus("linux");

  const sep = "\x1f";
  const fmt = `{{status}}${sep}{{artist}}${sep}{{title}}${sep}{{album}}${sep}{{xesam:url}}${sep}{{mpris:artUrl}}`;
  try {
    const raw = await runPlayerctl(["-p", player, "metadata", "--format", fmt]);
    const [status = "", artist = "", title = "", album = "", url = "", artUrl = ""] =
      raw.split(sep);
    return {
      ok: true,
      state: normalizeState(status),
      player,
      title: title.trim(),
      artist: artist.trim(),
      album: album.trim(),
      url: url.trim(),
      artUrl: artUrl.trim(),
      platform: "linux",
    };
  } catch {
    return emptyStatus("linux");
  }
}

async function linuxControl(action) {
  const player = await linuxPickPlayer();
  if (!player) {
    return { ok: false, error: "no_active_player", platform: "linux" };
  }
  const map = {
    play: "play",
    pause: "pause",
    toggle: "play-pause",
    next: "next",
    prev: "previous",
  };
  await runPlayerctl(["-p", player, map[action]]);
  return { ok: true, action, player, platform: "linux" };
}

function linuxWatch() {
  const sep = "\x1f";
  const fmt = `{{playerName}}${sep}{{status}}${sep}{{artist}}${sep}{{title}}${sep}{{album}}${sep}{{xesam:url}}${sep}{{mpris:artUrl}}`;
  const proc = spawn("playerctl", ["--all-players", "--follow", "metadata", "--format", fmt], {
    stdio: ["ignore", "pipe", "pipe"],
  });

  let buffer = "";
  proc.stdout.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const [player = "", status = "", artist = "", title = "", album = "", url = "", artUrl = ""] =
        line.split(sep);
      process.stdout.write(
        JSON.stringify({
          ok: true,
          state: normalizeState(status),
          player: player.trim(),
          title: title.trim(),
          artist: artist.trim(),
          album: album.trim(),
          url: url.trim(),
          artUrl: artUrl.trim(),
          platform: "linux",
        }) + "\n"
      );
    }
  });

  proc.on("error", (err) => {
    out({ ok: false, error: err?.code === "ENOENT" ? "playerctl_not_installed" : err.message, platform: "linux" }, 1);
  });
  proc.on("close", (code) => process.exit(code ?? 0));
}

// ============================================================================
// WINDOWS (WinRT GlobalSystemMediaTransportControlsSessionManager via PowerShell)
// ============================================================================

const WIN_PS_SCRIPT = `
param([string]$Action = "status")
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'
})[0]

function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
}

[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$sessions = $mgr.GetSessions()

$target = $null
foreach ($s in $sessions) {
    $info = $s.GetPlaybackInfo()
    if ($info.PlaybackStatus -eq 'Playing') { $target = $s; break }
    if (-not $target -and $info.PlaybackStatus -eq 'Paused') { $target = $s }
}
if (-not $target) { $target = $mgr.GetCurrentSession() }

if (-not $target) {
    if ($Action -eq 'status') {
        @{ ok=$true; state='none'; player=''; title=''; artist=''; album=''; url=''; artUrl=''; platform='win32' } | ConvertTo-Json -Compress
        exit 0
    } else {
        @{ ok=$false; error='no_active_player'; platform='win32' } | ConvertTo-Json -Compress
        exit 1
    }
}

$player = [string]$target.SourceAppUserModelId

if ($Action -eq 'status') {
    $info = $target.GetPlaybackInfo()
    $st = ([string]$info.PlaybackStatus).ToLower()
    if ($st -notin @('playing','paused','stopped')) { $st = 'none' }
    $props = Await ($target.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    @{
        ok = $true
        state = $st
        player = $player
        title = [string]$props.Title
        artist = [string]$props.Artist
        album = [string]$props.AlbumTitle
        url = ''
        artUrl = ''
        platform = 'win32'
    } | ConvertTo-Json -Compress
    exit 0
}

$ok = $false
switch ($Action) {
    'play'   { $ok = Await ($target.TryPlayAsync()) ([bool]) }
    'pause'  { $ok = Await ($target.TryPauseAsync()) ([bool]) }
    'toggle' { $ok = Await ($target.TryTogglePlayPauseAsync()) ([bool]) }
    'next'   { $ok = Await ($target.TrySkipNextAsync()) ([bool]) }
    'prev'   { $ok = Await ($target.TrySkipPreviousAsync()) ([bool]) }
}
@{ ok=[bool]$ok; action=$Action; player=$player; platform='win32' } | ConvertTo-Json -Compress
`;

async function runWindowsSafe(action) {
  const scriptWithAction = `$Action = '${action}'\n` + WIN_PS_SCRIPT.replace(/^param\(.*\)\r?\n/, "");
  const encoded = Buffer.from(scriptWithAction, "utf16le").toString("base64");
  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
    { timeout: 6000, maxBuffer: 1024 * 1024 }
  );
  return JSON.parse(stdout.trim());
}

// ============================================================================
// macOS (nowplaying-cli if available, fallback to osascript Spotify/Music)
// ============================================================================

async function hasCommand(bin) {
  try {
    await execFileAsync("which", [bin], { timeout: 2000 });
    return true;
  } catch {
    return false;
  }
}

async function macStatus() {
  if (await hasCommand("nowplaying-cli")) {
    try {
      const { stdout } = await execFileAsync(
        "nowplaying-cli",
        ["get", "title", "artist", "album", "playbackRate"],
        { timeout: 3000 }
      );
      const [title = "", artist = "", album = "", rate = "0"] = stdout.split(/\r?\n/);
      if (title.trim() && title.trim() !== "null") {
        const playing = Number(rate) > 0;
        return {
          ok: true,
          state: playing ? "playing" : "paused",
          player: "nowplaying",
          title: title.trim(),
          artist: artist.trim() === "null" ? "" : artist.trim(),
          album: album.trim() === "null" ? "" : album.trim(),
          url: "",
          artUrl: "",
          platform: "darwin",
        };
      }
    } catch {
      // Fall through to AppleScript
    }
  }

  const appleScript = `
on jsonEscape(t)
  set t to my replaceText(t, "\\\\", "\\\\\\\\")
  set t to my replaceText(t, "\\"", "\\\\\\"")
  return t
end jsonEscape

on replaceText(t, f, r)
  set AppleScript's text item delimiters to f
  set itemsList to text items of t
  set AppleScript's text item delimiters to r
  set res to itemsList as text
  set AppleScript's text item delimiters to ""
  return res
end replaceText

repeat with appName in {"Spotify", "Music"}
  if application appName is running then
    tell application appName
      set st to (player state as string)
      if st is "playing" or st is "paused" then
        set trTitle to ""
        set trArtist to ""
        set trAlbum to ""
        try
          set trTitle to (name of current track as string)
          set trArtist to (artist of current track as string)
          set trAlbum to (album of current track as string)
        end try
        return "{\\"ok\\":true,\\"state\\":\\"" & st & "\\",\\"player\\":\\"" & appName & "\\",\\"title\\":\\"" & my jsonEscape(trTitle) & "\\",\\"artist\\":\\"" & my jsonEscape(trArtist) & "\\",\\"album\\":\\"" & my jsonEscape(trAlbum) & "\\",\\"url\\":\\"\\",\\"artUrl\\":\\"\\",\\"platform\\":\\"darwin\\"}"
      end if
    end tell
  end if
end repeat
return "{\\"ok\\":true,\\"state\\":\\"none\\",\\"player\\":\\"\\",\\"title\\":\\"\\",\\"artist\\":\\"\\",\\"album\\":\\"\\",\\"url\\":\\"\\",\\"artUrl\\":\\"\\",\\"platform\\":\\"darwin\\"}"
`;
  const { stdout } = await execFileAsync("osascript", ["-e", appleScript], { timeout: 3000 });
  return JSON.parse(stdout.trim());
}

async function macControl(action) {
  if (await hasCommand("nowplaying-cli")) {
    const map = {
      play: "play",
      pause: "pause",
      toggle: "togglePlayPause",
      next: "next",
      prev: "previous",
    };
    await execFileAsync("nowplaying-cli", [map[action]], { timeout: 3000 });
    return { ok: true, action, player: "nowplaying", platform: "darwin" };
  }

  const map = {
    play: "play",
    pause: "pause",
    toggle: "playpause",
    next: "next track",
    prev: "previous track",
  };
  const appleScript = `
repeat with appName in {"Spotify", "Music"}
  if application appName is running then
    tell application appName
      ${map[action]}
      return appName
    end tell
  end if
end repeat
return ""
`;
  const { stdout } = await execFileAsync("osascript", ["-e", appleScript], { timeout: 3000 });
  const player = stdout.trim();
  if (!player) {
    return { ok: false, error: "no_active_player", platform: "darwin" };
  }
  return { ok: true, action, player, platform: "darwin" };
}

// ============================================================================
// POLLING FALLBACK FOR WATCH (Windows / macOS)
// ============================================================================

async function pollingWatch(getStatusFn) {
  let lastKey = "";
  const tick = async () => {
    try {
      const data = await getStatusFn();
      const key = `${data.state}|${data.player}|${data.artist}|${data.title}`;
      if (key !== lastKey) {
        lastKey = key;
        process.stdout.write(JSON.stringify(data) + "\n");
      }
    } catch {
      // Keep watching silently
    }
  };
  await tick();
  setInterval(tick, 1500);
}

// ============================================================================
// MAIN DISPATCHER
// ============================================================================

async function main() {
  const rawCmd = (process.argv[2] || "").trim().toLowerCase();
  if (!ALLOWED_COMMANDS.has(rawCmd)) {
    out(
      {
        ok: false,
        error: "command_not_allowed",
        allowed: ["status", "detect", "play", "pause", "toggle", "next", "prev", "watch"],
      },
      1
    );
  }

  const cmd = COMMAND_ALIASES[rawCmd] || rawCmd;
  const platform = process.platform;

  try {
    if (cmd === "watch") {
      if (platform === "linux") return linuxWatch();
      if (platform === "win32") return pollingWatch(() => runWindowsSafe("status"));
      if (platform === "darwin") return pollingWatch(macStatus);
      out({ ok: false, error: "unsupported_platform", platform }, 1);
    }

    if (cmd === "status") {
      if (platform === "linux") return out(await linuxStatus());
      if (platform === "win32") return out(await runWindowsSafe("status"));
      if (platform === "darwin") return out(await macStatus());
      return out({ ok: false, error: "unsupported_platform", platform }, 1);
    }

    // Playback control: play | pause | toggle | next | prev
    let result;
    if (platform === "linux") result = await linuxControl(cmd);
    else if (platform === "win32") result = await runWindowsSafe(cmd);
    else if (platform === "darwin") result = await macControl(cmd);
    else return out({ ok: false, error: "unsupported_platform", platform }, 1);

    out(result, result.ok ? 0 : 1);
  } catch (err) {
    out({ ok: false, error: err?.message || "execution_failed", platform }, 1);
  }
}

main();
