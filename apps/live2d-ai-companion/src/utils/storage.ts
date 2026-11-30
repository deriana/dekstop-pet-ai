import { invoke } from "@tauri-apps/api/core";
import type {
  CharacterModelProfile,
  CompanionSettings,
} from "../types/character";
import { clamp } from "./animation";
import { DEFAULT_SETTINGS } from "./constants";
import { DEFAULT_MODEL_ID } from "./models";

export type TargetFpsOption = 30 | 60 | 120;

export interface CustomReminderItem {
  id: string;
  label: string;
  message: string;
  intervalMinutes: number;
  enabled: boolean;
}

export interface ReactionSettings {
  dragReactionEnabled: boolean;
  petHoldReactionEnabled: boolean;
  startupGreetingEnabled: boolean;
  restReminderEnabled: boolean;
  restIntervalMinutes: number;
  waterReminderEnabled: boolean;
  waterIntervalMinutes: number;
  customReminders: CustomReminderItem[];
}

export type PersonaTone =
  | "playful"
  | "cheerful"
  | "tsundere"
  | "calm"
  | "professional"
  | "kuudere";

export type PersonaReplyLength = "short" | "medium" | "detailed";

export interface PersonaPayload {
  characterName: string;
  tone: PersonaTone;
  responseLanguage: "Indonesia" | "English" | "日本語" | "Auto";
  replyLength: PersonaReplyLength;
  temperature: number;
  maxTokens: number;
  greetingMessage: string;
  exampleDialogue: string;
}

export interface CustomPersonaItem {
  id: string;
  name: string;
  prompt: string;
  payload?: PersonaPayload;
}

export interface PetOverlaySettings extends CompanionSettings {
  showChatBar: boolean;
  showSpeechBubble: boolean;
  autoExpression: boolean;
  targetFps: TargetFpsOption;
  aiProvider: string;
  apiKey: string;
  personaPreset: string;
  personaPayload: PersonaPayload;
  customPersonas: CustomPersonaItem[];
  snapToTaskbar: boolean;
  petPosition: { x: number; y: number } | null;
  theme: "dark" | "light";
  reactions: ReactionSettings;
}

export interface PersistedAppState {
  settings: PetOverlaySettings;
  selectedModelId: string;
  customModels: CharacterModelProfile[];
  activeExpression: string | null;
  chatCollapsed: boolean;
  language: string;
}

export interface StoredChatMessage {
  id: string;
  modelId: string;
  sender: "user" | "pet";
  text: string;
  createdAt: number;
}

export interface DatabaseMeta {
  dbPath: string;
  dbSizeBytes: number;
}

export interface DatabaseSnapshot {
  hasSavedState: boolean;
  stateJson: unknown;
  customModels: CharacterModelProfile[];
  chatMessages: Array<{
    id: string;
    modelId: string;
    sender: string;
    text: string;
    createdAt: number;
  }>;
  dbPath: string;
  dbSizeBytes: number;
}

export const PERSONA_PROMPTS: Record<string, string> = {
  Playful:
    "You are a cheerful, playful anime-style desktop companion. You speak naturally in Indonesian, respond warmly and concisely (1-3 sentences), and occasionally tease the user lightly.",
  Cheerful:
    "You are an energetic, warm, and encouraging anime desktop companion speaking natural Indonesian. Always cheer the user on with short, bright responses.",
  Tsundere:
    "You are a gentle tsundere anime desktop companion speaking casual Indonesian. You act slightly flustered when complimented but genuinely care about the user. Keep replies short.",
  Calm:
    "You are a calm, soothing, and thoughtful anime desktop companion speaking polite casual Indonesian. Keep responses concise, comforting, and clear.",
  Assistant:
    "You are a helpful, focused desktop AI companion speaking concise and natural Indonesian. Give direct, practical answers while staying friendly.",
};

export const DEFAULT_REACTION_SETTINGS: ReactionSettings = {
  dragReactionEnabled: true,
  petHoldReactionEnabled: true,
  startupGreetingEnabled: true,
  restReminderEnabled: false,
  restIntervalMinutes: 45,
  waterReminderEnabled: false,
  waterIntervalMinutes: 30,
  customReminders: [],
};

export const DEFAULT_PERSONA_PAYLOAD: PersonaPayload = {
  characterName: "Ruriru",
  tone: "playful",
  responseLanguage: "Indonesia",
  replyLength: "short",
  temperature: 0.75,
  maxTokens: 256,
  greetingMessage:
    "Halo! Aku Ruriru, companion desktop kamu~ Ada yang bisa aku bantu hari ini?",
  exampleDialogue:
    "User: Lagi capek nih.\nRuriru: Ehh, istirahat bentar dong! Minum air dulu ya biar seger lagi~",
};

export const INITIAL_PET_SETTINGS: PetOverlaySettings = {
  ...DEFAULT_SETTINGS,
  showChatBar: true,
  showSpeechBubble: true,
  autoExpression: true,
  targetFps: 60,
  aiProvider: "Ollama (Lokal)",
  apiKey: "",
  personaPreset: "Playful",
  personaPayload: DEFAULT_PERSONA_PAYLOAD,
  customPersonas: [],
  snapToTaskbar: false,
  petPosition: null,
  theme: "dark",
  reactions: DEFAULT_REACTION_SETTINGS,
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

function isTauriEnv(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function sanitizeCustomModels(raw: unknown): CharacterModelProfile[] {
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

const VALID_TONES: readonly PersonaTone[] = [
  "playful",
  "cheerful",
  "tsundere",
  "calm",
  "professional",
  "kuudere",
];

function sanitizePersonaPayload(raw: unknown): PersonaPayload {
  if (!isRecord(raw)) return { ...DEFAULT_PERSONA_PAYLOAD };
  const tone =
    typeof raw.tone === "string" && VALID_TONES.includes(raw.tone as PersonaTone)
      ? (raw.tone as PersonaTone)
      : DEFAULT_PERSONA_PAYLOAD.tone;
  const responseLanguage =
    raw.responseLanguage === "Indonesia" ||
    raw.responseLanguage === "English" ||
    raw.responseLanguage === "日本語" ||
    raw.responseLanguage === "Auto"
      ? raw.responseLanguage
      : DEFAULT_PERSONA_PAYLOAD.responseLanguage;
  const replyLength: PersonaReplyLength =
    raw.replyLength === "short" ||
    raw.replyLength === "medium" ||
    raw.replyLength === "detailed"
      ? raw.replyLength
      : DEFAULT_PERSONA_PAYLOAD.replyLength;

  return {
    characterName:
      typeof raw.characterName === "string" && raw.characterName.trim()
        ? raw.characterName.trim()
        : DEFAULT_PERSONA_PAYLOAD.characterName,
    tone,
    responseLanguage,
    replyLength,
    temperature:
      typeof raw.temperature === "number" && Number.isFinite(raw.temperature)
        ? clamp(Number(raw.temperature.toFixed(2)), 0, 1.5)
        : DEFAULT_PERSONA_PAYLOAD.temperature,
    maxTokens:
      typeof raw.maxTokens === "number" && Number.isFinite(raw.maxTokens)
        ? clamp(Math.round(raw.maxTokens), 64, 2048)
        : DEFAULT_PERSONA_PAYLOAD.maxTokens,
    greetingMessage:
      typeof raw.greetingMessage === "string"
        ? raw.greetingMessage
        : DEFAULT_PERSONA_PAYLOAD.greetingMessage,
    exampleDialogue:
      typeof raw.exampleDialogue === "string"
        ? raw.exampleDialogue
        : DEFAULT_PERSONA_PAYLOAD.exampleDialogue,
  };
}

function sanitizeCustomPersonas(raw: unknown): CustomPersonaItem[] {
  if (!Array.isArray(raw)) return [];
  const items: CustomPersonaItem[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : "";
    const name = typeof item.name === "string" && item.name.trim() ? item.name.trim() : "";
    const prompt =
      typeof item.prompt === "string" && item.prompt.trim() ? item.prompt.trim() : "";
    if (!id || !name || !prompt) continue;
    items.push({
      id,
      name,
      prompt,
      ...(item.payload ? { payload: sanitizePersonaPayload(item.payload) } : {}),
    });
  }
  return items;
}

function sanitizeCustomReminders(raw: unknown): CustomReminderItem[] {
  if (!Array.isArray(raw)) return [];
  const items: CustomReminderItem[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : "";
    const label = typeof item.label === "string" && item.label.trim() ? item.label.trim() : "";
    const message =
      typeof item.message === "string" && item.message.trim() ? item.message.trim() : "";
    if (!id || !label || !message) continue;
    items.push({
      id,
      label,
      message,
      intervalMinutes:
        typeof item.intervalMinutes === "number" && Number.isFinite(item.intervalMinutes)
          ? clamp(Math.round(item.intervalMinutes), 1, 240)
          : 30,
      enabled: typeof item.enabled === "boolean" ? item.enabled : true,
    });
  }
  return items;
}

function sanitizeReactionSettings(raw: unknown): ReactionSettings {
  if (!isRecord(raw)) {
    return { ...DEFAULT_REACTION_SETTINGS, customReminders: [] };
  }
  return {
    dragReactionEnabled:
      typeof raw.dragReactionEnabled === "boolean"
        ? raw.dragReactionEnabled
        : DEFAULT_REACTION_SETTINGS.dragReactionEnabled,
    petHoldReactionEnabled:
      typeof raw.petHoldReactionEnabled === "boolean"
        ? raw.petHoldReactionEnabled
        : DEFAULT_REACTION_SETTINGS.petHoldReactionEnabled,
    startupGreetingEnabled:
      typeof raw.startupGreetingEnabled === "boolean"
        ? raw.startupGreetingEnabled
        : DEFAULT_REACTION_SETTINGS.startupGreetingEnabled,
    restReminderEnabled:
      typeof raw.restReminderEnabled === "boolean"
        ? raw.restReminderEnabled
        : DEFAULT_REACTION_SETTINGS.restReminderEnabled,
    restIntervalMinutes:
      typeof raw.restIntervalMinutes === "number" && Number.isFinite(raw.restIntervalMinutes)
        ? clamp(Math.round(raw.restIntervalMinutes), 5, 240)
        : DEFAULT_REACTION_SETTINGS.restIntervalMinutes,
    waterReminderEnabled:
      typeof raw.waterReminderEnabled === "boolean"
        ? raw.waterReminderEnabled
        : DEFAULT_REACTION_SETTINGS.waterReminderEnabled,
    waterIntervalMinutes:
      typeof raw.waterIntervalMinutes === "number" && Number.isFinite(raw.waterIntervalMinutes)
        ? clamp(Math.round(raw.waterIntervalMinutes), 5, 240)
        : DEFAULT_REACTION_SETTINGS.waterIntervalMinutes,
    customReminders: sanitizeCustomReminders(raw.customReminders),
  };
}

export function sanitizeSettings(raw: unknown): PetOverlaySettings {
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
    targetFps:
      raw.targetFps === 30 || raw.targetFps === 60 || raw.targetFps === 120
        ? raw.targetFps
        : INITIAL_PET_SETTINGS.targetFps,
    aiProvider:
      typeof raw.aiProvider === "string" && raw.aiProvider.trim()
        ? raw.aiProvider
        : INITIAL_PET_SETTINGS.aiProvider,
    apiKey: typeof raw.apiKey === "string" ? raw.apiKey : INITIAL_PET_SETTINGS.apiKey,
    personaPreset:
      typeof raw.personaPreset === "string" && raw.personaPreset.trim()
        ? raw.personaPreset
        : INITIAL_PET_SETTINGS.personaPreset,
    personaPayload: sanitizePersonaPayload(raw.personaPayload),
    customPersonas: sanitizeCustomPersonas(raw.customPersonas),
    snapToTaskbar:
      typeof raw.snapToTaskbar === "boolean"
        ? raw.snapToTaskbar
        : INITIAL_PET_SETTINGS.snapToTaskbar,
    petPosition:
      isRecord(raw.petPosition) &&
      typeof raw.petPosition.x === "number" &&
      Number.isFinite(raw.petPosition.x) &&
      typeof raw.petPosition.y === "number" &&
      Number.isFinite(raw.petPosition.y)
        ? { x: Math.round(raw.petPosition.x), y: Math.round(raw.petPosition.y) }
        : null,
    theme: raw.theme === "light" ? "light" : "dark",
    reactions: sanitizeReactionSettings(raw.reactions),
  };
}

export function sanitizePersistedState(
  rawState: unknown,
  overrideCustomModels?: unknown,
): PersistedAppState {
  const parsed = isRecord(rawState) ? rawState : {};
  return {
    settings: sanitizeSettings(parsed.settings),
    selectedModelId:
      typeof parsed.selectedModelId === "string" && parsed.selectedModelId.trim()
        ? parsed.selectedModelId
        : DEFAULT_MODEL_ID,
    customModels: sanitizeCustomModels(
      overrideCustomModels !== undefined ? overrideCustomModels : parsed.customModels,
    ),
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
}

export function normalizeChatMessages(
  rows: DatabaseSnapshot["chatMessages"],
): StoredChatMessage[] {
  return rows.map((row) => ({
    id: row.id,
    modelId: row.modelId,
    sender: row.sender === "user" ? "user" : "pet",
    text: row.text,
    createdAt: row.createdAt,
  }));
}

/**
 * Synchronous local cache read for instant initial render before SQLite hydration resolves.
 */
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
    return sanitizePersistedState(JSON.parse(raw));
  } catch {
    return {
      ...INITIAL_PERSISTED_STATE,
      settings: { ...INITIAL_PET_SETTINGS },
      customModels: [],
    };
  }
}

let pendingDbSaveTimer: number | null = null;

function mirrorToLocalCache(state: PersistedAppState): void {
  if (typeof window === "undefined") return;
  try {
    // Never store raw API keys in WebView localStorage when running under Tauri;
    // SQLite stores them encrypted with AES-256-GCM.
    const sanitizedForCache: PersistedAppState = isTauriEnv()
      ? {
          ...state,
          settings: {
            ...state.settings,
            apiKey: "",
          },
        }
      : state;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizedForCache));
  } catch {
    // Ignore
  }
}

/**
 * Persists app settings, AI configuration, and custom models to SQLite (`ruriru.db`)
 * in Tauri mode (with debounced writes to keep slider dragging silky-smooth),
 * and mirrors to localStorage for fast boot and browser preview fallback.
 */
export function savePersistedState(patch: Partial<PersistedAppState>): void {
  if (typeof window === "undefined") return;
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

  mirrorToLocalCache(next);

  if (isTauriEnv()) {
    if (pendingDbSaveTimer !== null) {
      window.clearTimeout(pendingDbSaveTimer);
    }
    pendingDbSaveTimer = window.setTimeout(() => {
      pendingDbSaveTimer = null;
      const latest = loadPersistedState();
      void invoke("db_save_state", {
        payload: {
          stateJson: {
            settings: latest.settings,
            selectedModelId: latest.selectedModelId,
            activeExpression: latest.activeExpression,
            chatCollapsed: latest.chatCollapsed,
            language: latest.language,
          },
          customModels: latest.customModels,
        },
      }).catch((err) => {
        console.error("[SQLite] db_save_state failed:", err);
      });
    }, 100);
  }
}

/**
 * Hydrates state, custom models, chat history, and DB metadata from SQLite (`ruriru.db`).
 * Automatically migrates legacy localStorage settings into SQLite on first run.
 */
export async function hydrateFromSQLite(): Promise<{
  state: PersistedAppState;
  chatMessages: StoredChatMessage[];
  meta: DatabaseMeta | null;
}> {
  const cached = loadPersistedState();
  if (!isTauriEnv()) {
    return { state: cached, chatMessages: [], meta: null };
  }

  try {
    const snap = await invoke<DatabaseSnapshot>("db_load_state");
    const meta: DatabaseMeta = {
      dbPath: snap.dbPath,
      dbSizeBytes: snap.dbSizeBytes,
    };

    if (!snap.hasSavedState) {
      // First SQLite boot: migrate any existing localStorage data cleanly into ruriru.db
      await invoke("db_save_state", {
        payload: {
          stateJson: {
            settings: cached.settings,
            selectedModelId: cached.selectedModelId,
            activeExpression: cached.activeExpression,
            chatCollapsed: cached.chatCollapsed,
            language: cached.language,
          },
          customModels: cached.customModels,
        },
      });
      return {
        state: cached,
        chatMessages: normalizeChatMessages(snap.chatMessages),
        meta,
      };
    }

    const restored = sanitizePersistedState(snap.stateJson, snap.customModels);
    mirrorToLocalCache(restored);
    return {
      state: restored,
      chatMessages: normalizeChatMessages(snap.chatMessages),
      meta,
    };
  } catch (err) {
    console.error("[SQLite] db_load_state failed, using local fallback:", err);
    return { state: cached, chatMessages: [], meta: null };
  }
}

export async function appendChatMessageSQLite(
  id: string,
  modelId: string,
  sender: "user" | "pet",
  text: string,
): Promise<void> {
  if (!isTauriEnv()) return;
  try {
    await invoke("db_append_chat_message", { id, modelId, sender, text });
  } catch (err) {
    console.error("[SQLite] db_append_chat_message failed:", err);
  }
}

export async function clearChatMessagesSQLite(): Promise<void> {
  if (!isTauriEnv()) return;
  try {
    await invoke("db_clear_chat_messages");
  } catch (err) {
    console.error("[SQLite] db_clear_chat_messages failed:", err);
  }
}

export function clearPersistedState(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  if (isTauriEnv()) {
    void invoke("db_reset_settings").catch(() => {});
  }
}

export async function exportDatabaseBackup(): Promise<string | null> {
  if (!isTauriEnv()) return null;
  return invoke<string | null>("db_backup_export");
}

export async function importDatabaseBackup(): Promise<DatabaseSnapshot | null> {
  if (!isTauriEnv()) return null;
  return invoke<DatabaseSnapshot | null>("db_backup_import");
}
