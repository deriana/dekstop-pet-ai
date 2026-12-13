import { Channel, invoke } from "@tauri-apps/api/core";
import { toStableProviderId } from "./aiConnection";
import { isTauriRuntime } from "../hooks/useWindowInteraction";
import type { CompanionMood } from "../types/character";
import type { AiResponseLanguage, PersonaMode } from "../utils/storage";
import {
  getEmotionPromptInstruction,
  parseEmotionFromReply,
  type EmotionTag,
  type TtsEmotionTuning,
  type VocalCueTag,
} from "../utils/emotions";
import type {
  ChatSendCallbacks,
  ChatSendResult,
  OllamaApiMessage,
  OllamaChatRequest,
  OllamaStreamChunk,
} from "../types/chat";
import { pickRandom } from "../utils/animation";
import { pushDevLog } from "../utils/devLog";
import {
  OFFLINE_FALLBACK_REPLIES,
  OLLAMA_HEALTH_TIMEOUT_MS,
  OLLAMA_REQUEST_TIMEOUT_MS,
} from "../utils/constants";

export interface OllamaHealthResult {
  ok: boolean;
  models: string[];
}

export function normalizeOllamaEndpoint(rawEndpoint: string): string {
  const trimmed = rawEndpoint.trim().replace(/\/+$/, "");
  if (!trimmed) return "http://localhost:11434";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "http://localhost:11434";
    }
    return parsed.origin;
  } catch {
    return "http://localhost:11434";
  }
}

export async function checkOllamaConnection(
  rawEndpoint: string,
  timeoutMs: number = OLLAMA_HEALTH_TIMEOUT_MS,
): Promise<OllamaHealthResult> {
  const endpoint = normalizeOllamaEndpoint(rawEndpoint);

  if (isTauriRuntime()) {
    try {
      const models = await invoke<string[]>("ollama_tags", { endpoint });
      return { ok: true, models };
    } catch {
      return { ok: false, models: [] };
    }
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${endpoint}/api/tags`, {
      method: "GET",
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, models: [] };
    }
    const data = (await res.json()) as { models?: Array<{ name?: string }> };
    const models = (data.models ?? [])
      .map((m) => m.name)
      .filter((n): n is string => Boolean(n));
    return { ok: true, models };
  } catch {
    return { ok: false, models: [] };
  } finally {
    window.clearTimeout(timer);
  }
}

function buildFallbackReply(
  userMessage: string,
  reason: "offline" | "model_missing" | "timeout" | "auth_error",
  providerLabel = "AI",
): string {
  const lower = userMessage.toLowerCase();

  if (reason === "auth_error") {
    return `API Key ${providerLabel} belum valid atau kosong. Cek pengaturan di tab Chat -> API Key ya!`;
  }
  if (reason === "model_missing") {
    return `Model belum ditemukan di ${providerLabel}. Cek nama model di tab Chat -> API Key dulu ya!`;
  }
  if (reason === "timeout") {
    return `Hmm, respon ${providerLabel} agak lama nih~ Coba kirim pesan pendek dulu atau cek apakah model sedang dimuat ya!`;
  }

  if (/\b(halo|hai|hi|hello|pagi|siang|sore|malam)\b/.test(lower)) {
    return `Hai hai! Saat ini koneksi ke ${providerLabel} sedang offline, jadi aku balas pakai mode hemat dulu ya~`;
  }
  if (/\b(lucu|imut|keren|cantik|bagus|hebat|makasih|terima kasih)\b/.test(lower)) {
    return `Hehe, makasih banyak~ Walaupun ${providerLabel} lagi offline, pujian kamu tetap bikin aku senang kok!`;
  }
  if (lower.includes("?")) {
    return `Pertanyaan menarik nih! Sayangnya koneksi ke ${providerLabel} belum aktif. Cek pengaturan di tab Chat -> API Key ya!`;
  }

  return pickRandom(OFFLINE_FALLBACK_REPLIES);
}

export function inferMoodFromText(
  userText: string,
  isError = false,
): CompanionMood {
  if (isError) return "surprised";
  const lower = userText.toLowerCase();
  if (/\b(lucu|imut|cantik|keren|bagus|hebat|suka|sayang|pintar)\b/.test(lower)) {
    return "blush";
  }
  if (/\b(halo|hai|hi|hello|pagi|siang|sore|malam|apa kabar)\b/.test(lower)) {
    return "happy";
  }
  if (lower.includes("?") || /\b(apa|kenapa|bagaimana|gimana|siapa|kapan|dimana)\b/.test(lower)) {
    return "curious";
  }
  return "happy";
}

export interface SendOllamaChatParams {
  endpoint: string;
  model: string;
  messages: OllamaApiMessage[];
  timeoutMs?: number;
  callbacks?: ChatSendCallbacks;
}

/**
 * Streams chat completions from Ollama `/api/chat` (NDJSON line-by-line).
 * Handles timeouts, cancellation, dropped streams, and offline fallbacks cleanly.
 */
export async function sendOllamaChatStream({
  endpoint: rawEndpoint,
  model,
  messages,
  timeoutMs = OLLAMA_REQUEST_TIMEOUT_MS,
  callbacks,
}: SendOllamaChatParams): Promise<ChatSendResult> {
  const endpoint = normalizeOllamaEndpoint(rawEndpoint);
  const lastUserMessage =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  const controller = new AbortController();
  let timedOut = false;

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const externalSignal = callbacks?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timer);
      return { content: "", isFallback: false, errorReason: "aborted" };
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const payload: OllamaChatRequest = {
    model: model.trim() || "qwen2.5:3b",
    messages,
    stream: true,
    options: {
      temperature: 0.75,
      num_predict: 220,
    },
  };

  let accumulated = "";

  try {
    const response = await fetch(`${endpoint}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      if (response.status === 404 || errorText.toLowerCase().includes("not found")) {
        return {
          content: buildFallbackReply(lastUserMessage, "model_missing"),
          isFallback: true,
          errorReason: "model_missing",
        };
      }
      return {
        content: buildFallbackReply(lastUserMessage, "offline"),
        isFallback: true,
        errorReason: `http_${response.status}`,
      };
    }

    if (!response.body) {
      const data = (await response.json()) as OllamaStreamChunk;
      const full = data.message?.content?.trim() ?? "";
      if (full) {
        callbacks?.onToken?.(full, full);
        return { content: full, isFallback: false };
      }
      return {
        content: buildFallbackReply(lastUserMessage, "offline"),
        isFallback: true,
        errorReason: "empty_response",
      };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        let parsed: OllamaStreamChunk;
        try {
          parsed = JSON.parse(line) as OllamaStreamChunk;
        } catch {
          continue;
        }

        if (parsed.error) {
          throw new Error(parsed.error);
        }

        const token = parsed.message?.content ?? "";
        if (token) {
          accumulated += token;
          callbacks?.onToken?.(token, accumulated);
        }
      }
    }

    // Process any trailing buffered JSON line
    const remaining = buffer.trim();
    if (remaining) {
      try {
        const parsed = JSON.parse(remaining) as OllamaStreamChunk;
        const token = parsed.message?.content ?? "";
        if (token) {
          accumulated += token;
          callbacks?.onToken?.(token, accumulated);
        }
      } catch {
        // Ignore incomplete trailing fragment
      }
    }

    const finalContent = accumulated.trim();
    if (!finalContent) {
      return {
        content: buildFallbackReply(lastUserMessage, "offline"),
        isFallback: true,
        errorReason: "empty_stream",
      };
    }

    return { content: finalContent, isFallback: false };
  } catch (err: unknown) {
    // Preserve partial stream text if user cancelled or connection dropped mid-reply
    if (externalSignal?.aborted && !timedOut) {
      return {
        content: accumulated.trim(),
        isFallback: false,
        errorReason: "aborted",
      };
    }

    if (accumulated.trim().length > 0) {
      return {
        content: `${accumulated.trim()}...`,
        isFallback: false,
        errorReason: "stream_interrupted",
      };
    }

    const reason = timedOut
      ? "timeout"
      : err instanceof Error && err.message.toLowerCase().includes("not found")
        ? "model_missing"
        : "offline";

    return {
      content: buildFallbackReply(lastUserMessage, reason),
      isFallback: true,
      errorReason: reason,
    };
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export interface SimpleChatHistoryItem {
  sender: "user" | "pet";
  text: string;
}

export interface SendBasicOllamaChatParams {
  endpoint: string;
  model: string;
  provider?: string;
  apiKey?: string;
  systemPrompt?: string;
  personaMode?: PersonaMode;
  responseLanguage?: AiResponseLanguage;
  userText: string;
  history?: SimpleChatHistoryItem[];
  temperature?: number;
  maxTokens?: number;
  numCtx?: number;
  keepAlive?: string;
  think?: boolean;
  requestId?: string;
  onToken?: (accumulated: string) => void;
  signal?: AbortSignal;
}

type BackendChatEvent =
  | { event: "delta"; data: { text: string } }
  | { event: "done"; data: { text: string } }
  | { event: "error"; data: { message: string } }
  | { event: "cancelled" };

export async function cancelAiChat(requestId: string): Promise<boolean> {
  if (!isTauriRuntime() || !requestId) return false;
  try {
    return await invoke<boolean>("ai_cancel", { requestId });
  } catch {
    return false;
  }
}

function buildLanguageInstruction(
  lang: AiResponseLanguage = "auto",
  personaMode: PersonaMode = "off",
): string {
  // For "off" and "template" (fine-tuned / multi-persona models), never inject slang/keigo-banning rules.
  if (personaMode !== "builder") {
    switch (lang) {
      case "Indonesia":
        return "Always reply concisely in natural Indonesian dialogue.";
      case "English":
        return "Always reply concisely in natural English dialogue.";
      case "日本語":
        return "Always reply concisely in natural Japanese dialogue.";
      default:
        return "";
    }
  }

  switch (lang) {
    case "Indonesia":
      return "ATURAN BAHASA (WAJIB): Balas HANYA dalam Bahasa Indonesia santai/gaul sehari-hari (bukan bahasa baku/formal). DILARANG mencampur kalimat bahasa Inggris penuh, bahasa Jepang (hiragana/katakana/kanji), atau aksara Mandarin. Jangan pernah berkata 'Ada yang bisa saya bantu'.";
    case "English":
      return "LANGUAGE RULE (CRITICAL): You MUST reply ONLY in casual everyday English (natural spoken slang like gonna, kinda, tbh, ngl, chill). NEVER reply in Indonesian, Japanese, or Chinese characters, even if the persona description or user message uses them. Never say 'Ada yang bisa saya bantu' or 'How may I help you today'.";
    case "日本語":
      return "言語ルール（最優先）：ユーザーの言葉や設定がインドネシア語や英語でも、返信は必ず自然な日常会話の日本語（タメ口：マジ、やばい、〜じゃん、めっちゃ等）だけにしてください。英語・ローマ字・インドネシア語・敬語は絶対に使わず、ひらがな・カタカナ・漢字のみで書いてください。";
    default:
      return "LANGUAGE RULE: Reply in the same language as the user's message, using casual everyday speech (not stiff/formal).";
  }
}

function sanitizePromptForTargetLanguage(
  prompt: string,
  lang: AiResponseLanguage,
): string {
  const trimmed = prompt.trim();
  if (!trimmed || lang === "auto" || lang === "Indonesia") return trimmed;
  // Remove conflicting Indonesian-only directives so small models (3B) obey EN/JP
  return trimmed
    .replace(/Bahasa:\s*[^\n.]+[.\n]?/gi, "")
    .replace(/Gunakan bahasa Indonesia[^\n.]+[.\n]?/gi, "")
    .trim();
}

export interface AiChatResult extends ChatSendResult {
  emotionTag: EmotionTag;
  mood: CompanionMood;
  tts: TtsEmotionTuning;
  vocalCues: VocalCueTag[];
}

/**
 * Shared helper for both Pet Overlay and Dashboard Chat to send a persona-aware
 * AI chat request (Ollama, Gemini, Claude, OpenRouter, OpenAI-compatible)
 * through the Tauri backend (CORS-free) and parse emotion state tags.
 */
export async function sendBasicOllamaChat({
  endpoint,
  model,
  provider = "Ollama (Lokal)",
  apiKey = "",
  systemPrompt = "",
  personaMode = "off",
  responseLanguage = "auto",
  userText,
  history = [],
  temperature,
  maxTokens,
  numCtx,
  keepAlive,
  think,
  requestId: providedRequestId,
  onToken,
  signal,
}: SendBasicOllamaChatParams): Promise<AiChatResult> {
  const cleanModel = model.trim() || "qwen2.5:3b";
  const langInstruction = buildLanguageInstruction(responseLanguage, personaMode);
  const cleanedPersona =
    personaMode === "builder"
      ? sanitizePromptForTargetLanguage(systemPrompt, responseLanguage)
      : systemPrompt.trim();
  const emotionInstruction = getEmotionPromptInstruction(responseLanguage);
  const promptParts =
    personaMode === "builder"
      ? [langInstruction, cleanedPersona, emotionInstruction].filter(Boolean)
      : [cleanedPersona, langInstruction, emotionInstruction].filter(Boolean);
  const fullSystemPrompt = promptParts.join("\n\n");

  const effectiveUserText =
    personaMode !== "builder"
      ? userText
      : responseLanguage === "Indonesia"
        ? `${userText}\n\n[Balas hanya dalam Bahasa Indonesia santai]`
        : responseLanguage === "English"
          ? `${userText}\n\n[Reply only in casual English, stay in character]`
          : responseLanguage === "日本語"
            ? `${userText}\n\n[自然なタメ口の日本語だけで返信して]`
            : userText;

  const messages: OllamaApiMessage[] = [
    ...(fullSystemPrompt ? [{ role: "system" as const, content: fullSystemPrompt }] : []),
    ...history
      .slice(-6)
      .filter((m) => m.text.trim().length > 0 && m.text !== "...")
      .map((m) => ({
        role: (m.sender === "user" ? "user" : "assistant") as "user" | "assistant",
        content: m.text,
      })),
    { role: "user", content: effectiveUserText },
  ];

  pushDevLog("api", "info", `Mengirim pesan ke ${provider} (${cleanModel})`, endpoint);

  let result: ChatSendResult;
  if (isTauriRuntime()) {
    const reqId =
      providedRequestId?.trim() ||
      `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const stableProvider = toStableProviderId(provider);
    let streamed = "";
    const channel = new Channel<BackendChatEvent>();
    channel.onmessage = (evt) => {
      if (evt.event === "delta") {
        streamed += evt.data.text;
        onToken?.(streamed);
      } else if (evt.event === "done" && evt.data.text) {
        streamed = evt.data.text;
        onToken?.(streamed);
      }
    };

    const onAbort = () => {
      void cancelAiChat(reqId);
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
      } else {
        signal.addEventListener("abort", onAbort, { once: true });
      }
    }

    try {
      const content = await invoke<string>("ai_chat", {
        provider: stableProvider,
        endpoint,
        model: cleanModel,
        apiKey,
        messages,
        requestId: reqId,
        options: {
          temperature: typeof temperature === "number" ? temperature : undefined,
          maxTokens: typeof maxTokens === "number" ? maxTokens : undefined,
          numCtx: typeof numCtx === "number" ? numCtx : undefined,
          keepAlive: keepAlive?.trim() || undefined,
          think: typeof think === "boolean" ? think : undefined,
        },
        onEvent: channel,
      });
      if (content && content !== streamed) {
        onToken?.(content);
      }
      result = { content: content || streamed, isFallback: false };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "cancelled" || signal?.aborted) {
        result = {
          content: streamed.trim(),
          isFallback: true,
          errorReason: "aborted",
        };
      } else {
        const reason = msg.startsWith("auth_error")
          ? "auth_error"
          : msg === "model_missing"
            ? "model_missing"
            : msg === "timeout"
              ? "timeout"
              : "offline";
        result = {
          content: buildFallbackReply(userText, reason, provider),
          isFallback: true,
          errorReason: msg || reason,
        };
      }
    } finally {
      if (signal) {
        signal.removeEventListener("abort", onAbort);
      }
    }
  } else {
    result = await sendOllamaChatStream({
      endpoint,
      model: cleanModel,
      messages,
      callbacks: {
        onToken: (_token, accumulated) => onToken?.(accumulated),
        signal,
      },
    });
  }

  const parsed = parseEmotionFromReply(
    result.content,
    inferMoodFromText(userText, result.isFallback),
  );

  if (result.isFallback) {
    pushDevLog(
      "api",
      "warn",
      `${provider} fallback (${result.errorReason ?? "offline"})`,
      parsed.cleanText,
    );
  } else if (result.errorReason !== "aborted") {
    const cueSuffix =
      parsed.vocalCues.length > 0 ? ` cues=${parsed.vocalCues.join(",")}` : "";
    pushDevLog(
      "api",
      "info",
      `Balasan ${provider} diterima [${parsed.emotionTag}${cueSuffix}] (${cleanModel})`,
      parsed.cleanText,
    );
  }

  return {
    content: parsed.cleanText,
    isFallback: result.isFallback,
    errorReason: result.errorReason,
    emotionTag: parsed.emotionTag,
    mood: parsed.mood,
    tts: parsed.tts,
    vocalCues: parsed.vocalCues,
  };
}
