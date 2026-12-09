import type { PetOverlaySettings } from "./storage";

const BUILTIN_HIDDEN_PATTERNS = [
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

export function canReadActivity(
  settings: Pick<PetOverlaySettings, "activityBridgeEnabled">,
): boolean {
  return settings.activityBridgeEnabled === true;
}

export function canTriggerOnIdle(
  settings: Pick<
    PetOverlaySettings,
    "activityBridgeEnabled" | "activityIdleTriggerEnabled"
  >,
): boolean {
  return (
    settings.activityBridgeEnabled === true &&
    settings.activityIdleTriggerEnabled === true
  );
}

export function isActivityBlacklisted(
  app: string,
  title: string,
  settings: Pick<PetOverlaySettings, "activityPrivacyBlacklist">,
): boolean {
  const haystack = `${app} ${title}`.toLowerCase();
  for (const pat of BUILTIN_HIDDEN_PATTERNS) {
    if (haystack.includes(pat)) return true;
  }
  for (const pat of settings.activityPrivacyBlacklist) {
    const clean = pat.trim().toLowerCase();
    if (clean && haystack.includes(clean)) return true;
  }
  return false;
}
