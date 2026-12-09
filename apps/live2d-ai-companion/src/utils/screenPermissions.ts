import { isActivityBlacklisted } from "./activityPermissions";
import type { PetOverlaySettings } from "./storage";

export function canCaptureScreen(
  settings: Pick<PetOverlaySettings, "screenBridgeEnabled">,
): boolean {
  return settings.screenBridgeEnabled === true;
}

export function shouldBlockScreenCapture(
  app: string,
  title: string,
  settings: Pick<
    PetOverlaySettings,
    "screenBridgeEnabled" | "screenBridgeRespectBlacklist" | "activityPrivacyBlacklist"
  >,
): boolean {
  if (settings.screenBridgeEnabled !== true) return true;
  if (settings.screenBridgeRespectBlacklist !== true) return false;
  return isActivityBlacklisted(app, title, settings);
}
