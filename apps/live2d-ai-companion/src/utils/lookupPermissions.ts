import type {
  CustomLookupEndpoint,
  LookupSourceSettings,
  PetOverlaySettings,
} from "./storage";

export type LookupCategory = keyof LookupSourceSettings;

export function getAllowedLookupSource(
  settings: Pick<PetOverlaySettings, "lookupEnabled" | "lookupSources">,
  category: LookupCategory,
): string | null {
  if (settings.lookupEnabled !== true) return null;
  const source = settings.lookupSources[category];
  return source && source !== "none" ? source : null;
}

export function getCustomLookupEndpoints(
  settings: Pick<PetOverlaySettings, "lookupEnabled" | "customLookupEndpoints">,
  category: string,
): CustomLookupEndpoint[] {
  if (settings.lookupEnabled !== true) return [];
  const norm = category.trim().toLowerCase();
  return settings.customLookupEndpoints.filter(
    (ep) => ep.enabled && ep.category.toLowerCase() === norm,
  );
}

export function canLookupOnline(
  settings: Pick<
    PetOverlaySettings,
    "lookupEnabled" | "lookupCacheOnly" | "lookupSources" | "customLookupEndpoints"
  >,
  category: string,
): boolean {
  if (settings.lookupEnabled !== true || settings.lookupCacheOnly === true) {
    return false;
  }
  if (getCustomLookupEndpoints(settings, category).length > 0) {
    return true;
  }
  if (
    category === "anime" ||
    category === "game" ||
    category === "music" ||
    category === "general"
  ) {
    return getAllowedLookupSource(settings, category) !== null;
  }
  return false;
}
