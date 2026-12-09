import type { AllowedAppEntry, PetOverlaySettings } from "./storage";

export type AppBridgeCommand = "open" | "close" | "force-close";

export function findAllowedApp(
  settings: Pick<PetOverlaySettings, "allowedApps">,
  appId: string,
): AllowedAppEntry | undefined {
  return settings.allowedApps.find((app) => app.id === appId);
}

export function canOpenApp(
  settings: Pick<PetOverlaySettings, "appBridgeEnabled" | "allowedApps">,
  appId: string,
): boolean {
  if (settings.appBridgeEnabled !== true) return false;
  return Boolean(findAllowedApp(settings, appId));
}

export function canCloseApp(
  settings: Pick<
    PetOverlaySettings,
    "appBridgeEnabled" | "appBridgeAllowClose" | "allowedApps"
  >,
  appId: string,
): boolean {
  if (settings.appBridgeEnabled !== true || settings.appBridgeAllowClose !== true) {
    return false;
  }
  const entry = findAllowedApp(settings, appId);
  return Boolean(entry?.allowClose);
}
