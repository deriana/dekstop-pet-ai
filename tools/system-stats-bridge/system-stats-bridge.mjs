#!/usr/bin/env node
/**
 * Cross-platform System Stats Bridge for Ruriru Companion (Windows / Linux / macOS).
 *
 * Strictly 100% read-only: reads RAM, CPU cores/load, and Battery status.
 *
 * Commands:
 *   stats | status
 */

import { execFile } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ALLOWED_COMMANDS = new Set(["stats", "status"]);

function out(obj, exitCode = 0) {
  process.stdout.write(JSON.stringify(obj) + "\n");
  process.exit(exitCode);
}

function readLinuxBattery() {
  const base = "/sys/class/power_supply";
  if (!existsSync(base)) return { batteryPercent: null, batteryCharging: null };
  try {
    const entries = readdirSync(base).filter((d) => d.startsWith("BAT"));
    if (entries.length === 0) return { batteryPercent: null, batteryCharging: null };
    const batDir = join(base, entries[0]);
    const capPath = join(batDir, "capacity");
    const statusPath = join(batDir, "status");
    const cap = existsSync(capPath) ? Number(readFileSync(capPath, "utf8").trim()) : null;
    const status = existsSync(statusPath) ? readFileSync(statusPath, "utf8").trim().toLowerCase() : "";
    return {
      batteryPercent: Number.isFinite(cap) ? cap : null,
      batteryCharging: status ? status === "charging" || status === "full" : null,
    };
  } catch {
    return { batteryPercent: null, batteryCharging: null };
  }
}

async function readWindowsBattery() {
  try {
    const ps =
      "$b = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1; if ($b) { @{ pct=[int]$b.EstimatedChargeRemaining; st=[int]$b.BatteryStatus } | ConvertTo-Json -Compress }";
    const { stdout } = await execFileAsync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", ps],
      { timeout: 3000 }
    );
    const trimmed = stdout.trim();
    if (!trimmed) return { batteryPercent: null, batteryCharging: null };
    const parsed = JSON.parse(trimmed);
    return {
      batteryPercent: typeof parsed.pct === "number" ? parsed.pct : null,
      batteryCharging: typeof parsed.st === "number" ? parsed.st === 2 || parsed.st === 6 || parsed.st === 7 || parsed.st === 8 : null,
    };
  } catch {
    return { batteryPercent: null, batteryCharging: null };
  }
}

async function readMacBattery() {
  try {
    const { stdout } = await execFileAsync("pmset", ["-g", "batt"], { timeout: 2000 });
    const pctMatch = stdout.match(/(\d+)%/);
    const charging = /charging|charged|AC Power/i.test(stdout) && !/discharging/i.test(stdout);
    return {
      batteryPercent: pctMatch ? Number(pctMatch[1]) : null,
      batteryCharging: pctMatch ? charging : null,
    };
  } catch {
    return { batteryPercent: null, batteryCharging: null };
  }
}

async function main() {
  const cmd = (process.argv[2] || "").trim().toLowerCase();
  if (!ALLOWED_COMMANDS.has(cmd)) {
    return out(
      { ok: false, error: "command_not_allowed", allowed: Array.from(ALLOWED_COMMANDS) },
      1
    );
  }

  const totalMb = Math.round(os.totalmem() / (1024 * 1024));
  const freeMb = Math.round(os.freemem() / (1024 * 1024));
  const usedMb = Math.max(0, totalMb - freeMb);
  const ramPercent = totalMb > 0 ? Math.round((usedMb / totalMb) * 100) : 0;
  const load = os.loadavg();
  const cpuCores = os.cpus().length;

  let bat = { batteryPercent: null, batteryCharging: null };
  if (process.platform === "linux") bat = readLinuxBattery();
  else if (process.platform === "win32") bat = await readWindowsBattery();
  else if (process.platform === "darwin") bat = await readMacBattery();

  return out({
    ok: true,
    platform: process.platform,
    cpuCores,
    cpuLoad1m: Number((load[0] || 0).toFixed(2)),
    ramTotalMb: totalMb,
    ramUsedMb: usedMb,
    ramPercent,
    batteryPercent: bat.batteryPercent,
    batteryCharging: bat.batteryCharging,
  });
}

main();
