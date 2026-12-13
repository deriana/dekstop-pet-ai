import { invoke } from "@tauri-apps/api/core";
import type { PetOverlaySettings } from "../App";
import { isTauriRuntime } from "../hooks/useWindowInteraction";
import {
  appendChatMessageSQLite,
  normalizeChatMessages,
  resolvePersonaSystemPrompt,
  type StoredChatMessage,
} from "../utils/storage";
import type { EmotionTag } from "../utils/emotions";
import {
  sendBasicOllamaChat,
  type AiChatResult,
  type SimpleChatHistoryItem,
} from "./ollama";

export interface ChatHistoryEntry extends SimpleChatHistoryItem {
  id: string;
  templateId?: string;
  createdAt?: number;
}

export interface CharacterChatContext {
  activeTemplateId: string;
  resetAt: number;
  effectiveModel: string;
  effectiveLanguage: PetOverlaySettings["aiResponseLanguage"];
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
}

export function resolveCharacterChatContext(
  settings: PetOverlaySettings,
): CharacterChatContext {
  const activeTemplateId =
    settings.personaMode === "template" ? (settings.activeTemplateId ?? "") : "";
  const activeTemplate = activeTemplateId
    ? settings.characterTemplates.find(
        (t) => t.id === activeTemplateId && t.enabled,
      )
    : undefined;

  const resetAt =
    settings.personaMode === "template" && activeTemplateId
      ? Math.max(
          settings.historyResetAt || 0,
          settings.profileHistoryResetAt?.[activeTemplateId] || 0,
        )
      : settings.historyResetAt || 0;

  const effectiveModel = activeTemplate?.llmModel.trim() || settings.model;
  const effectiveLanguage =
    activeTemplate && activeTemplate.responseLanguage !== "auto"
      ? activeTemplate.responseLanguage
      : settings.aiResponseLanguage;

  return {
    activeTemplateId,
    resetAt,
    effectiveModel,
    effectiveLanguage,
    systemPrompt: resolvePersonaSystemPrompt(settings, effectiveLanguage),
    temperature:
      activeTemplate?.personaPayload?.temperature ?? settings.personaPayload.temperature,
    maxTokens:
      activeTemplate?.personaPayload?.maxTokens ?? settings.personaPayload.maxTokens,
  };
}

export function filterCharacterHistory<T extends ChatHistoryEntry>(
  messages: T[],
  settings: PetOverlaySettings,
  limit = 6,
): T[] {
  const { activeTemplateId, resetAt } = resolveCharacterChatContext(settings);
  return messages
    .filter((m) => {
      if (settings.personaMode === "template") {
        if ((m.templateId ?? "") !== activeTemplateId) return false;
      }
      if (resetAt > 0) {
        const ts =
          typeof m.createdAt === "number" && Number.isFinite(m.createdAt)
            ? m.createdAt
            : Number(m.id.replace(/^[up]-/, ""));
        if (Number.isFinite(ts) && ts < resetAt) return false;
      }
      return true;
    })
    .slice(-limit);
}

export interface MemoryFactItem {
  id: string;
  templateId: string;
  fact: string;
  category: string;
  createdAt: number;
}

export interface ConversationSummaryItem {
  templateId: string;
  summary: string;
  messageCount: number;
  updatedAt: number;
}

async function loadCharacterHistoryFromSQLite(
  settings: PetOverlaySettings,
  limit = 6,
): Promise<StoredChatMessage[]> {
  if (!isTauriRuntime()) return [];
  try {
    const { activeTemplateId } = resolveCharacterChatContext(settings);
    const rows = await invoke<StoredChatMessage[]>("db_load_character_history", {
      templateId: activeTemplateId,
      limit: Math.max(limit * 2, 12),
    });
    return filterCharacterHistory(normalizeChatMessages(rows), settings, limit);
  } catch {
    return [];
  }
}

async function loadCharacterMemoryPrompt(templateId: string): Promise<string> {
  if (!isTauriRuntime()) return "";
  try {
    const [facts, summary] = await Promise.all([
      invoke<MemoryFactItem[]>("memory_list_facts", { templateId }).catch(() => []),
      invoke<ConversationSummaryItem | null>("memory_get_summary", {
        templateId,
      }).catch(() => null),
    ]);
    const parts: string[] = [];
    if (summary?.summary?.trim()) {
      parts.push(`Ringkasan percakapan terakhir:\n${summary.summary.trim()}`);
    }
    if (facts.length > 0) {
      const factLines = facts
        .slice(0, 12)
        .map((f) => `- ${f.fact}`)
        .join("\n");
      parts.push(`Fakta tentang user:\n${factLines}`);
    }
    return parts.length > 0 ? `[Memori Karakter]\n${parts.join("\n\n")}` : "";
  } catch {
    return "";
  }
}

export interface SendCompanionChatParams {
  settings: PetOverlaySettings;
  modelId: string;
  userText: string;
  history?: ChatHistoryEntry[];
  requestId?: string;
  onToken?: (accumulated: string) => void;
  onEmotion?: (emotionTag: EmotionTag) => void;
  signal?: AbortSignal;
}

export interface CompanionChatResult extends AiChatResult {
  userId: string;
  petId: string;
  activeTemplateId: string;
}

/**
 * Single unified chat controller for both Pet Overlay (`App.tsx`) and
 * Control Center (`DashboardApp.tsx`). Ensures per-character SQLite history
 * is included and error/fallback replies are never persisted to `chat_messages`.
 */
export async function sendCompanionChat({
  settings,
  modelId,
  userText,
  history,
  requestId,
  onToken,
  onEmotion,
  signal,
}: SendCompanionChatParams): Promise<CompanionChatResult> {
  const now = Date.now();
  const userId = `u-${now}`;
  const petId = `p-${now + 1}`;
  const ctx = resolveCharacterChatContext(settings);

  const [historySnapshot, memoryPrompt] = await Promise.all([
    history
      ? Promise.resolve(filterCharacterHistory(history, settings, 6))
      : loadCharacterHistoryFromSQLite(settings, 6),
    loadCharacterMemoryPrompt(ctx.activeTemplateId),
  ]);

  const effectiveSystemPrompt = [ctx.systemPrompt, memoryPrompt]
    .filter(Boolean)
    .join("\n\n");

  const result = await sendBasicOllamaChat({
    endpoint: settings.ollamaEndpoint,
    model: ctx.effectiveModel,
    provider: settings.aiProvider,
    apiKey: settings.apiKey,
    systemPrompt: effectiveSystemPrompt,
    personaMode: settings.personaMode,
    responseLanguage: ctx.effectiveLanguage,
    userText,
    history: historySnapshot,
    temperature: ctx.temperature,
    maxTokens: ctx.maxTokens,
    numCtx: 4096,
    keepAlive: "5m",
    think: false,
    requestId,
    onToken,
    onEmotion,
    signal,
  });

  // Never persist error/fallback or aborted replies to SQLite chat_messages
  if (isTauriRuntime() && !result.isFallback && result.errorReason !== "aborted") {
    void appendChatMessageSQLite(
      userId,
      modelId,
      "user",
      userText,
      ctx.activeTemplateId,
    );
    void appendChatMessageSQLite(
      petId,
      modelId,
      "pet",
      result.content,
      ctx.activeTemplateId,
    );
    void invoke("memory_process_turn", {
      templateId: ctx.activeTemplateId,
      userText,
      assistantText: result.content,
    }).catch(() => {});
  }

  return {
    ...result,
    userId,
    petId,
    activeTemplateId: ctx.activeTemplateId,
  };
}

/**
 * Generates a short dynamic startup greeting from the active AI agent using its
 * resolved system prompt and response language (no hardcoded script).
 * Returns null if AI is unreachable/unconfigured so the UI can fall back.
 */
export async function generateDynamicStartupGreeting(
  settings: PetOverlaySettings,
): Promise<string | null> {
  const ctx = resolveCharacterChatContext(settings);
  const triggerPrompt =
    ctx.effectiveLanguage === "English"
      ? "Greet the user naturally as you just woke up on their desktop (1 short sentence)."
      : ctx.effectiveLanguage === "日本語"
        ? "デスクトップに起動したばかりなので、今のキャラクターとして自然に短く挨拶してください（1文）。"
        : "Sapa user dengan natural karena baru saja aktif di desktop (1 kalimat singkat).";

  try {
    const res = await sendBasicOllamaChat({
      endpoint: settings.ollamaEndpoint,
      model: ctx.effectiveModel,
      provider: settings.aiProvider,
      apiKey: settings.apiKey,
      systemPrompt: ctx.systemPrompt,
      personaMode: settings.personaMode,
      responseLanguage: ctx.effectiveLanguage,
      userText: triggerPrompt,
      history: [],
      temperature: ctx.temperature,
      maxTokens: Math.min(ctx.maxTokens, 128),
      numCtx: 2048,
      keepAlive: "5m",
      think: false,
    });
    if (res.isFallback || !res.content.trim()) return null;
    return res.content.trim();
  } catch {
    return null;
  }
}

export type InteractionReactionKind =
  | "tap_head"
  | "tap_body"
  | "tap_default"
  | "drag"
  | "hold"
  | "headpat";

/**
 * Generates a short dynamic reaction from the active AI agent for pet interactions
 * (tap, drag/move, hold, headpat). Returns null if AI is unreachable/unconfigured.
 */
export async function generateInteractionReaction(
  settings: PetOverlaySettings,
  kind: InteractionReactionKind,
  direction?: string,
): Promise<string | null> {
  const ctx = resolveCharacterChatContext(settings);
  const lang = ctx.effectiveLanguage;

  const promptsEn: Record<InteractionReactionKind, string> = {
    tap_head: "The user just tapped your head. React naturally in character (1 short sentence).",
    tap_body: "The user just poked/tapped you. React naturally in character (1 short sentence).",
    tap_default: "The user just tapped you to get your attention. React naturally in character (1 short sentence).",
    drag: `The user is dragging/moving you across the desktop${direction ? ` (${direction})` : ""}. React naturally in character (1 short sentence).`,
    hold: "The user is holding/lifting you up on the desktop. React naturally in character (1 short sentence).",
    headpat: "The user is gently patting/stroking your head. React naturally in character (1 short sentence).",
  };
  const promptsJp: Record<InteractionReactionKind, string> = {
    tap_head: "ユーザーがあなたの頭を軽くタップしました。今のキャラクターらしく短く自然に反応してください（1文）。",
    tap_body: "ユーザーがあなたをつつきました。今のキャラクターらしく短く自然に反応してください（1文）。",
    tap_default: "ユーザーがあなたをタップしました。今のキャラクターらしく短く自然に反応してください（1文）。",
    drag: `ユーザーがあなたをデスクトップ上で持ち上げて動かしています${direction ? `（${direction}方向）` : ""}。今のキャラクターらしく短く自然に反応してください（1文）。`,
    hold: "ユーザーがあなたを持ち上げたままにしています。今のキャラクターらしく短く自然に反応してください（1文）。",
    headpat: "ユーザーがあなたの頭を優しくなでています。今のキャラクターらしく短く自然に反応してください（1文）。",
  };
  const promptsId: Record<InteractionReactionKind, string> = {
    tap_head: "User baru saja menyentuh kepalamu. Bereaksilah secara natural sesuai karaktermu (1 kalimat singkat).",
    tap_body: "User baru saja mencolekmu. Bereaksilah secara natural sesuai karaktermu (1 kalimat singkat).",
    tap_default: "User baru saja mengetukmu untuk memanggil. Bereaksilah secara natural sesuai karaktermu (1 kalimat singkat).",
    drag: `User sedang mengangkat dan memindahkan posisimu di desktop${direction ? ` (arah ${direction})` : ""}. Bereaksilah secara natural sesuai karaktermu (1 kalimat singkat).`,
    hold: "User sedang memegang/mengangkatmu di desktop. Bereaksilah secara natural sesuai karaktermu (1 kalimat singkat).",
    headpat: "User sedang mengelus kepalamu dengan lembut. Bereaksilah secara natural sesuai karaktermu (1 kalimat singkat).",
  };

  const triggerPrompt =
    lang === "English" ? promptsEn[kind] : lang === "日本語" ? promptsJp[kind] : promptsId[kind];

  try {
    const res = await sendBasicOllamaChat({
      endpoint: settings.ollamaEndpoint,
      model: ctx.effectiveModel,
      provider: settings.aiProvider,
      apiKey: settings.apiKey,
      systemPrompt: ctx.systemPrompt,
      personaMode: settings.personaMode,
      responseLanguage: ctx.effectiveLanguage,
      userText: triggerPrompt,
      history: [],
      temperature: ctx.temperature,
      maxTokens: Math.min(ctx.maxTokens, 96),
      numCtx: 2048,
      keepAlive: "5m",
      think: false,
    });
    if (res.isFallback || !res.content.trim()) return null;
    return res.content.trim();
  } catch {
    return null;
  }
}
