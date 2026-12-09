import type { AllowedFolderEntry, PetOverlaySettings } from "./storage";

export type FsBridgeCommand =
  | "list"
  | "read"
  | "open"
  | "mkdir"
  | "write"
  | "rename"
  | "trash";

const READ_COMMANDS = new Set<FsBridgeCommand>(["list", "read", "open"]);
const WRITE_COMMANDS = new Set<FsBridgeCommand>(["mkdir", "write", "rename"]);

export function findAllowedFolder(
  settings: Pick<PetOverlaySettings, "allowedFolders">,
  rootId: string,
): AllowedFolderEntry | undefined {
  return settings.allowedFolders.find((f) => f.id === rootId);
}

export function isFsCommandAllowed(
  command: FsBridgeCommand,
  rootId: string,
  settings: Pick<
    PetOverlaySettings,
    "fsBridgeEnabled" | "fsWriteEnabled" | "fsDeleteEnabled" | "allowedFolders"
  >,
): boolean {
  if (settings.fsBridgeEnabled !== true) return false;
  const folder = findAllowedFolder(settings, rootId);
  if (!folder) return false;

  if (READ_COMMANDS.has(command)) return true;
  if (WRITE_COMMANDS.has(command)) {
    return settings.fsWriteEnabled === true && folder.allowWrite === true;
  }
  if (command === "trash") {
    return settings.fsDeleteEnabled === true && folder.allowDelete === true;
  }
  return false;
}
