import type {
  CharacterModelProfile,
  CompanionSettings,
} from "../types/character";
import { clamp } from "./animation";
import { DEFAULT_SETTINGS } from "./constants";
import { DEFAULT_MODEL_ID } from "./models";

export interface PetOverlaySettings extends CompanionSettings {
  showChatBar: boolean;
  showSpeechBubble: boolean;
  autoExpression: boolean;
}

export interface PersistedAppState {
  settings: PetOverlaySettings;
  selectedModelId: string;
  customModels: CharacterModelProfile[];
  activeExpression: string | null;
  chatCollapsed: boolean;
  language: string;
}

export const INITIAL_PET_SETTINGS: PetOverlaySettings = {
  ...DEFAULT_SETTINGS,
  showChatBar: true,
  showSpeechBubble: true,
  autoExpression: true,
};

export const INITIAL_PERSISTED_STATE: PersistedAppState = {
  settings: INITIAL_PET_SETTINGS,
  selectedModelId: DEFAULT_MODEL_ID,
  customModels: [],
  activeExpression: null,
  chatCollapsed: false,
  language: "Indonesia",
};

const STORAGE_KEY = "ruriru_companion_state_v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeCustomModels(raw: unknown): CharacterModelProfile[] {
  if (!Array.isArray(raw)) return [];
  const valid: CharacterModelProfile[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (
      typeof item.id === "string" &&
      item.id.trim() &&
      typeof item.name === "string" &&
      item.name.trim() &&
      typeof item.modelUrl === "string" &&
      item.modelUrl.trim()
    ) {
      valid.push({
        id: item.id,
        name: item.name,
        subtitle:
          typeof item.subtitle === "string" && item.subtitle.trim()
            ? item.subtitle
            : "Custom Live2D Model Slot",
        modelUrl: item.modelUrl,
        format:
          typeof item.format === "string" && item.format.trim()
            ? item.format
            : "Live2D Cubism 3/4/5 (.model3.json)",
        source: "custom",
      });
    }
  }
  return valid;
}

function sanitizeSettings(raw: unknown): PetOverlaySettings {
  if (!isRecord(raw)) return { ...INITIAL_PET_SETTINGS };

  return {
    ollamaEndpoint:
      typeof raw.ollamaEndpoint === "string" && raw.ollamaEndpoint.trim()
        ? raw.ollamaEndpoint
        : INITIAL_PET_SETTINGS.ollamaEndpoint,
    model:
      typeof raw.model === "string" && raw.model.trim()
        ? raw.model
        : INITIAL_PET_SETTINGS.model,
    characterScale:
      typeof raw.characterScale === "number" && Number.isFinite(raw.characterScale)
        ? clamp(raw.characterScale, 0.55, 2.0)
        : INITIAL_PET_SETTINGS.characterScale,
    uiOpacity:
      typeof raw.uiOpacity === "number" && Number.isFinite(raw.uiOpacity)
        ? clamp(raw.uiOpacity, 0.15, 1.0)
        : INITIAL_PET_SETTINGS.uiOpacity,
    clickThrough:
      typeof raw.clickThrough === "boolean"
        ? raw.clickThrough
        : INITIAL_PET_SETTINGS.clickThrough,
    alwaysOnTop:
      typeof raw.alwaysOnTop === "boolean"
        ? raw.alwaysOnTop
        : INITIAL_PET_SETTINGS.alwaysOnTop,
    interactionSensitivity:
      typeof raw.interactionSensitivity === "number" &&
      Number.isFinite(raw.interactionSensitivity)
        ? clamp(raw.interactionSensitivity, 0.1, 1.4)
        : INITIAL_PET_SETTINGS.interactionSensitivity,
    systemPrompt:
      typeof raw.systemPrompt === "string" && raw.systemPrompt.trim()
        ? raw.systemPrompt
        : INITIAL_PET_SETTINGS.systemPrompt,
    showChatBar:
      typeof raw.showChatBar === "boolean"
        ? raw.showChatBar
        : INITIAL_PET_SETTINGS.showChatBar,
    showSpeechBubble:
      typeof raw.showSpeechBubble === "boolean"
        ? raw.showSpeechBubble
        : INITIAL_PET_SETTINGS.showSpeechBubble,
    autoExpression:
      typeof raw.autoExpression === "boolean"
        ? raw.autoExpression
        : INITIAL_PET_SETTINGS.autoExpression,
  };
}

export function loadPersistedState(): PersistedAppState {
  if (typeof window === "undefined") {
    return {
      ...INITIAL_PERSISTED_STATE,
      settings: { ...INITIAL_PET_SETTINGS },
      customModels: [],
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...INITIAL_PERSISTED_STATE,
        settings: { ...INITIAL_PET_SETTINGS },
        customModels: [],
      };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return {
        ...INITIAL_PERSISTED_STATE,
        settings: { ...INITIAL_PET_SETTINGS },
        customModels: [],
      };
    }

    return {
      settings: sanitizeSettings(parsed.settings),
      selectedModelId:
        typeof parsed.selectedModelId === "string" && parsed.selectedModelId.trim()
          ? parsed.selectedModelId
          : DEFAULT_MODEL_ID,
      customModels: sanitizeCustomModels(parsed.customModels),
      activeExpression:
        typeof parsed.activeExpression === "string" && parsed.activeExpression.trim()
          ? parsed.activeExpression
          : null,
      chatCollapsed:
        typeof parsed.chatCollapsed === "boolean"
          ? parsed.chatCollapsed
          : INITIAL_PERSISTED_STATE.chatCollapsed,
      language:
        typeof parsed.language === "string" && parsed.language.trim()
          ? parsed.language
          : INITIAL_PERSISTED_STATE.language,
    };
  } catch {
    return {
      ...INITIAL_PERSISTED_STATE,
      settings: { ...INITIAL_PET_SETTINGS },
      customModels: [],
    };
  }
}

export function savePersistedState(patch: Partial<PersistedAppState>): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadPersistedState();
    const next: PersistedAppState = {
      settings: patch.settings
        ? sanitizeSettings({ ...current.settings, ...patch.settings })
        : current.settings,
      selectedModelId:
        typeof patch.selectedModelId === "string" && patch.selectedModelId.trim()
          ? patch.selectedModelId
          : current.selectedModelId,
      customModels: patch.customModels
        ? sanitizeCustomModels(patch.customModels)
        : current.customModels,
      activeExpression:
        patch.activeExpression !== undefined
          ? patch.activeExpression
          : current.activeExpression,
      chatCollapsed:
        typeof patch.chatCollapsed === "boolean"
          ? patch.chatCollapsed
          : current.chatCollapsed,
      language:
        typeof patch.language === "string" && patch.language.trim()
          ? patch.language
          : current.language,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clearPersistedState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
