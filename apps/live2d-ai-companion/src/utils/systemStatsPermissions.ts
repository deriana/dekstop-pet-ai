import type { PetOverlaySettings } from "./storage";

export function canReadSystemStats(
  settings: Pick<PetOverlaySettings, "systemStatsBridgeEnabled">,
): boolean {
  return settings.systemStatsBridgeEnabled === true;
}

export function canWarnLowBattery(
  settings: Pick<
    PetOverlaySettings,
    "systemStatsBridgeEnabled" | "systemStatsLowBatteryWarn"
  >,
): boolean {
  return (
    settings.systemStatsBridgeEnabled === true &&
    settings.systemStatsLowBatteryWarn === true
  );
}
