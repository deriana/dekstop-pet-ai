import type { PetOverlaySettings } from "./storage";

export type MediaBridgeCommand =
  | "status"
  | "detect"
  | "play"
  | "pause"
  | "toggle"
  | "next"
  | "prev";

const READ_ONLY_COMMANDS = new Set<MediaBridgeCommand>(["status", "detect"]);
const CONTROL_COMMANDS = new Set<MediaBridgeCommand>([
  "play",
  "pause",
  "toggle",
  "next",
  "prev",
]);

/** Returns true when the user allowed reading currently playing track metadata. */
export function canDetectMedia(
  settings: Pick<PetOverlaySettings, "mediaDetectEnabled">,
): boolean {
  return settings.mediaDetectEnabled === true;
}

/** Returns true when the user allowed AI playback control (requires detection). */
export function canControlMedia(
  settings: Pick<PetOverlaySettings, "mediaDetectEnabled" | "mediaControlEnabled">,
): boolean {
  return settings.mediaDetectEnabled === true && settings.mediaControlEnabled === true;
}

/** Single permission gate for any future media-bridge command invocation. */
export function isMediaCommandAllowed(
  command: MediaBridgeCommand,
  settings: Pick<PetOverlaySettings, "mediaDetectEnabled" | "mediaControlEnabled">,
): boolean {
  if (READ_ONLY_COMMANDS.has(command)) {
    return canDetectMedia(settings);
  }
  if (CONTROL_COMMANDS.has(command)) {
    return canControlMedia(settings);
  }
  return false;
}
