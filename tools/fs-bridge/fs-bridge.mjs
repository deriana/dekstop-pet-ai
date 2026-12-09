#!/usr/bin/env node
/**
 * Cross-platform File & Folder Bridge for Ruriru Companion (Windows / Linux / macOS).
 *
 * Safe, sandboxed CLI wrapper:
 *   - Uses Root Alias IDs (e.g. "downloads", "workspace") + relative paths
 *   - Enforces Path Jail via realpathSync (prevents ../ and symlink escapes)
 *   - Never performs permanent delete; only moves to OS Trash / Recycle Bin
 *
 * Commands:
 *   list <rootId> [relPath]
 *   read <rootId> <relPath>
 *   mkdir <rootId> <relPath>
 *   write <rootId> <relPath> --content "..."
 *   rename <rootId> <relPath> <newName>
 *   open <rootId> <relPath>
 *   trash <rootId> <relPath>
 */

import { execFile, spawn } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ALLOWED_COMMANDS = new Set([
  "list",
  "read",
  "mkdir",
  "write",
  "rename",
  "open",
  "trash",
]);

const MAX_READ_BYTES = 128 * 1024; // 128 KB cap for safe LLM context
const OS_JUNK_FILES = new Set(["desktop.ini", "thumbs.db", ".ds_store"]);

const SENSITIVE_SEGMENTS = new Set([
  ".ssh",
  ".gnupg",
  ".aws",
  ".env",
  "ruriru.db",
]);

function out(obj, exitCode = 0) {
  process.stdout.write(JSON.stringify(obj) + "\n");
  process.exit(exitCode);
}

function loadAllowlist(allowlistPath) {
  if (!allowlistPath || !existsSync(allowlistPath)) return [];
  const raw = JSON.parse(readFileSync(allowlistPath, "utf8"));
  return Array.isArray(raw) ? raw : [];
}

function isInsideRoot(rootCanon, targetCanon) {
  if (targetCanon === rootCanon) return true;
  const prefix = rootCanon.endsWith(sep) ? rootCanon : rootCanon + sep;
  if (process.platform === "win32") {
    return targetCanon.toLowerCase().startsWith(prefix.toLowerCase());
  }
  return targetCanon.startsWith(prefix);
}

function hasSensitiveSegment(relPath) {
  const parts = relPath.split(/[\\/]+/).filter(Boolean);
  return parts.some((p) => SENSITIVE_SEGMENTS.has(p.toLowerCase()));
}

function resolveSandboxedPath(rootEntry, relPath = "", mustExist = true) {
  if (!rootEntry?.path || !existsSync(rootEntry.path)) {
    throw new Error("root_folder_missing");
  }
  const rootCanon = realpathSync(rootEntry.path);
  const cleanRel = (relPath || "").trim();
  if (hasSensitiveSegment(cleanRel)) {
    throw new Error("sensitive_path_blocked");
  }

  const candidate = cleanRel ? resolve(rootCanon, cleanRel) : rootCanon;
  if (mustExist) {
    if (!existsSync(candidate)) throw new Error("path_not_found");
    const targetCanon = realpathSync(candidate);
    if (!isInsideRoot(rootCanon, targetCanon)) {
      throw new Error("path_outside_sandbox");
    }
    return { rootCanon, targetPath: targetCanon };
  }

  // For write / mkdir: validate the closest existing ancestor
  let probe = candidate;
  while (!existsSync(probe)) {
    const parent = dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  const ancestorCanon = realpathSync(probe);
  if (!isInsideRoot(rootCanon, ancestorCanon)) {
    throw new Error("path_outside_sandbox");
  }
  return { rootCanon, targetPath: candidate };
}

function cmdList(rootEntry, relPath) {
  const { targetPath } = resolveSandboxedPath(rootEntry, relPath, true);
  const st = statSync(targetPath);
  if (!st.isDirectory()) throw new Error("not_a_directory");

  const entries = readdirSync(targetPath, { withFileTypes: true })
    .filter((d) => !OS_JUNK_FILES.has(d.name.toLowerCase()))
    .map((d) => {
      const full = join(targetPath, d.name);
      let size = 0;
      try {
        if (d.isFile()) size = statSync(full).size;
      } catch {
        // ignore unreadable metadata
      }
      return {
        name: d.name,
        kind: d.isDirectory() ? "dir" : d.isFile() ? "file" : "other",
        size,
      };
    })
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "dir" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  return { ok: true, action: "list", root: rootEntry.id, path: relPath || ".", entries };
}

function cmdRead(rootEntry, relPath) {
  if (!relPath) throw new Error("missing_path");
  const { targetPath } = resolveSandboxedPath(rootEntry, relPath, true);
  const st = statSync(targetPath);
  if (!st.isFile()) throw new Error("not_a_file");
  if (st.size > MAX_READ_BYTES) {
    throw new Error(`file_too_large_max_${MAX_READ_BYTES}_bytes`);
  }
  const buf = readFileSync(targetPath);
  if (buf.includes(0)) throw new Error("binary_file_not_supported");
  return {
    ok: true,
    action: "read",
    root: rootEntry.id,
    path: relPath,
    size: st.size,
    content: buf.toString("utf8"),
  };
}

function cmdMkdir(rootEntry, relPath) {
  if (!relPath) throw new Error("missing_path");
  const { targetPath } = resolveSandboxedPath(rootEntry, relPath, false);
  mkdirSync(targetPath, { recursive: true });
  return { ok: true, action: "mkdir", root: rootEntry.id, path: relPath };
}

function cmdWrite(rootEntry, relPath, content) {
  if (!relPath) throw new Error("missing_path");
  const { targetPath } = resolveSandboxedPath(rootEntry, relPath, false);
  mkdirSync(dirname(targetPath), { recursive: true });
  writeFileSync(targetPath, content, "utf8");
  return {
    ok: true,
    action: "write",
    root: rootEntry.id,
    path: relPath,
    bytes: Buffer.byteLength(content, "utf8"),
  };
}

function cmdRename(rootEntry, relPath, newName) {
  if (!relPath || !newName) throw new Error("missing_arguments");
  if (newName.includes("/") || newName.includes("\\") || newName === "." || newName === "..") {
    throw new Error("invalid_new_name");
  }
  if (hasSensitiveSegment(newName)) throw new Error("sensitive_path_blocked");

  const { rootCanon, targetPath } = resolveSandboxedPath(rootEntry, relPath, true);
  if (targetPath === rootCanon) throw new Error("cannot_rename_root");

  const destPath = join(dirname(targetPath), newName);
  if (existsSync(destPath)) throw new Error("target_already_exists");

  renameSync(targetPath, destPath);
  return {
    ok: true,
    action: "rename",
    root: rootEntry.id,
    from: basename(targetPath),
    to: newName,
  };
}

function cmdOpen(rootEntry, relPath) {
  const { targetPath } = resolveSandboxedPath(rootEntry, relPath, true);
  const platform = process.platform;
  if (platform === "linux") {
    const c = spawn("xdg-open", [targetPath], { detached: true, stdio: "ignore" });
    c.unref();
  } else if (platform === "win32") {
    const c = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", `Start-Process '${targetPath.replace(/'/g, "''")}'`],
      { detached: true, stdio: "ignore" }
    );
    c.unref();
  } else if (platform === "darwin") {
    const c = spawn("open", [targetPath], { detached: true, stdio: "ignore" });
    c.unref();
  } else {
    throw new Error(`unsupported_platform:${platform}`);
  }
  return { ok: true, action: "open", root: rootEntry.id, path: relPath || ".", platform };
}

async function cmdTrash(rootEntry, relPath) {
  if (!relPath) throw new Error("missing_path");
  const { rootCanon, targetPath } = resolveSandboxedPath(rootEntry, relPath, true);
  if (targetPath === rootCanon) throw new Error("cannot_trash_root");
  if (lstatSync(targetPath).isSymbolicLink()) throw new Error("refusing_symlink");

  const platform = process.platform;
  if (platform === "linux") {
    try {
      await execFileAsync("gio", ["trash", targetPath], { timeout: 5000 });
    } catch {
      await execFileAsync("trash-put", [targetPath], { timeout: 5000 });
    }
  } else if (platform === "win32") {
    const isDir = statSync(targetPath).isDirectory();
    const safe = targetPath.replace(/'/g, "''");
    const method = isDir ? "DeleteDirectory" : "DeleteFile";
    const ps = `Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::${method}('${safe}', 'OnlyErrorDialogs', 'SendToRecycleBin')`;
    await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
      timeout: 5000,
    });
  } else if (platform === "darwin") {
    const safe = targetPath.replace(/"/g, '\\"');
    await execFileAsync(
      "osascript",
      ["-e", `tell application "Finder" to delete POSIX file "${safe}"`],
      { timeout: 5000 }
    );
  } else {
    throw new Error(`unsupported_platform:${platform}`);
  }

  return { ok: true, action: "trash", root: rootEntry.id, path: relPath, platform };
}

function parseArgs(argv) {
  const args = argv.slice(2);
  let allowlistPath = process.env.RURIRU_ALLOWED_FOLDERS || "";
  let content = "";
  const positional = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--allowlist" && i + 1 < args.length) {
      allowlistPath = args[++i];
    } else if (a === "--content" && i + 1 < args.length) {
      content = args[++i];
    } else {
      positional.push(a);
    }
  }

  return {
    cmd: (positional[0] || "").trim().toLowerCase(),
    rootId: (positional[1] || "").trim(),
    relPath: positional[2] || "",
    extra: positional[3] || "",
    allowlistPath,
    content,
  };
}

async function main() {
  const { cmd, rootId, relPath, extra, allowlistPath, content } = parseArgs(process.argv);
  if (!ALLOWED_COMMANDS.has(cmd)) {
    return out(
      { ok: false, error: "command_not_allowed", allowed: Array.from(ALLOWED_COMMANDS) },
      1
    );
  }
  if (!rootId) {
    return out({ ok: false, error: "missing_root_id" }, 1);
  }

  const allowlist = loadAllowlist(allowlistPath);
  const rootEntry = allowlist.find((r) => r.id === rootId);
  if (!rootEntry) {
    return out({ ok: false, error: "root_not_in_allowlist", root: rootId }, 1);
  }

  try {
    if (cmd === "list") return out(cmdList(rootEntry, relPath));
    if (cmd === "read") return out(cmdRead(rootEntry, relPath));
    if (cmd === "open") return out(cmdOpen(rootEntry, relPath));

    if (cmd === "mkdir" || cmd === "write" || cmd === "rename") {
      if (rootEntry.allowWrite !== true) {
        return out({ ok: false, error: "write_not_allowed", root: rootId }, 1);
      }
      if (cmd === "mkdir") return out(cmdMkdir(rootEntry, relPath));
      if (cmd === "write") return out(cmdWrite(rootEntry, relPath, content));
      if (cmd === "rename") return out(cmdRename(rootEntry, relPath, extra));
    }

    if (cmd === "trash") {
      if (rootEntry.allowDelete !== true) {
        return out({ ok: false, error: "delete_not_allowed", root: rootId }, 1);
      }
      return out(await cmdTrash(rootEntry, relPath));
    }
  } catch (err) {
    return out({ ok: false, error: err?.message || "execution_failed" }, 1);
  }
}

main();
