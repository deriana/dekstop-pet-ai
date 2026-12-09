import type { PetOverlaySettings } from "./storage";

const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(?:sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16})\b/,
  /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/i,
  /^eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/,
];

export function canReadClipboard(
  settings: Pick<PetOverlaySettings, "clipboardBridgeEnabled">,
): boolean {
  return settings.clipboardBridgeEnabled === true;
}

export function looksLikeSecretText(text: string): boolean {
  const trimmed = text.trim();
  return SECRET_PATTERNS.some((re) => re.test(trimmed));
}
