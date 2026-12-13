import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../hooks/useWindowInteraction";
import { checkOllamaConnection } from "./ollama";
import { logText, pushDevLog } from "../utils/devLog";

export type StableProviderId =
  | "ollama"
  | "openai_compatible"
  | "gemini"
  | "anthropic"
  | "openrouter";

export type AiProviderId =
  | "Ollama (Lokal)"
  | "OpenAI Compatible"
  | "Google Gemini"
  | "Anthropic Claude"
  | "OpenRouter";

export function toStableProviderId(provider: string): StableProviderId {
  switch (provider.trim().toLowerCase()) {
    case "ollama":
    case "ollama (lokal)":
      return "ollama";
    case "gemini":
    case "google gemini":
      return "gemini";
    case "anthropic":
    case "anthropic claude":
      return "anthropic";
    case "openrouter":
      return "openrouter";
    default:
      return "openai_compatible";
  }
}

export interface ProviderPreset {
  id: AiProviderId;
  defaultEndpoint: string;
  endpointPlaceholder: string;
  defaultModel: string;
  modelPlaceholder: string;
  suggestedModels: readonly string[];
  requiresApiKey: boolean;
}

export const PROVIDER_PRESETS: Record<AiProviderId, ProviderPreset> = {
  "Ollama (Lokal)": {
    id: "Ollama (Lokal)",
    defaultEndpoint: "http://localhost:11434",
    endpointPlaceholder: "http://localhost:11434",
    defaultModel: "qwen2.5:3b",
    modelPlaceholder: "qwen2.5:3b",
    suggestedModels: ["ruriru-qwen", "qwen2.5:3b", "qwen2.5:7b", "llama3.2:3b", "gemma2:2b"],
    requiresApiKey: false,
  },
  "OpenAI Compatible": {
    id: "OpenAI Compatible",
    defaultEndpoint: "https://api.openai.com/v1",
    endpointPlaceholder: "https://api.openai.com/v1 (atau http://localhost:1234/v1)",
    defaultModel: "gpt-4o-mini",
    modelPlaceholder: "gpt-4o-mini",
    suggestedModels: [
      "gpt-4o-mini",
      "gpt-4o",
      "deepseek-chat",
      "llama-3.3-70b-versatile",
    ],
    requiresApiKey: false,
  },
  "Google Gemini": {
    id: "Google Gemini",
    defaultEndpoint: "https://generativelanguage.googleapis.com",
    endpointPlaceholder: "https://generativelanguage.googleapis.com",
    defaultModel: "gemini-2.5-flash",
    modelPlaceholder: "gemini-2.5-flash",
    suggestedModels: [
      "gemini-2.5-flash",
      "gemini-2.5-pro",
      "gemini-2.0-flash",
    ],
    requiresApiKey: true,
  },
  "Anthropic Claude": {
    id: "Anthropic Claude",
    defaultEndpoint: "https://api.anthropic.com",
    endpointPlaceholder: "https://api.anthropic.com",
    defaultModel: "claude-3-5-haiku-latest",
    modelPlaceholder: "claude-3-5-haiku-latest",
    suggestedModels: [
      "claude-3-5-haiku-latest",
      "claude-3-7-sonnet-latest",
      "claude-sonnet-4-20250514",
    ],
    requiresApiKey: true,
  },
  OpenRouter: {
    id: "OpenRouter",
    defaultEndpoint: "https://openrouter.ai/api/v1",
    endpointPlaceholder: "https://openrouter.ai/api/v1",
    defaultModel: "google/gemini-2.5-flash",
    modelPlaceholder: "google/gemini-2.5-flash",
    suggestedModels: [
      "google/gemini-2.5-flash",
      "anthropic/claude-3.5-sonnet",
      "openai/gpt-4o-mini",
      "deepseek/deepseek-chat",
    ],
    requiresApiKey: true,
  },
};

export interface AiConnectionTestParams {
  provider: string;
  endpoint: string;
  apiKey: string;
  timeoutMs?: number;
}

export interface AiConnectionTestResult {
  ok: boolean;
  models: string[];
  message: string;
}

export function getProviderPreset(provider: string): ProviderPreset {
  if (provider in PROVIDER_PRESETS) {
    return PROVIDER_PRESETS[provider as AiProviderId];
  }
  return PROVIDER_PRESETS["OpenAI Compatible"];
}

export function isKnownDefaultEndpoint(endpoint: string): boolean {
  const normalized = endpoint.trim().replace(/\/+$/, "");
  if (!normalized) return true;
  return Object.values(PROVIDER_PRESETS).some(
    (preset) => preset.defaultEndpoint === normalized,
  );
}

export function isKnownDefaultModel(model: string): boolean {
  const normalized = model.trim();
  if (!normalized) return true;
  return Object.values(PROVIDER_PRESETS).some(
    (preset) =>
      preset.defaultModel === normalized ||
      preset.suggestedModels.includes(normalized),
  );
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<{ ok: boolean; status: number; statusText: string; data: unknown }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    return { ok: res.ok, status: res.status, statusText: res.statusText, data };
  } finally {
    window.clearTimeout(timer);
  }
}

function extractApiErrorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object") {
    const obj = data as { error?: { message?: string } | string; message?: string };
    if (typeof obj.error === "string" && obj.error) return obj.error;
    if (obj.error && typeof obj.error === "object" && obj.error.message) {
      return obj.error.message;
    }
    if (obj.message) return obj.message;
  }
  if (typeof data === "string" && data.trim()) {
    return data.slice(0, 140);
  }
  return fallback;
}

function normalizeHttpBase(rawEndpoint: string, fallback: string): string {
  const trimmed = rawEndpoint.trim().replace(/\/+$/, "");
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return fallback;
    }
    return trimmed;
  } catch {
    return fallback;
  }
}

/**
 * Tests connectivity and API credentials for local (Ollama) and cloud/third-party
 * providers (Google Gemini, OpenRouter, OpenAI-compatible endpoints).
 */
export async function testAiConnection({
  provider,
  endpoint,
  apiKey,
  timeoutMs = 8_000,
}: AiConnectionTestParams): Promise<AiConnectionTestResult> {
  const preset = getProviderPreset(provider);
  const trimmedKey = apiKey.trim();
  const targetEndpoint = normalizeHttpBase(endpoint, preset.defaultEndpoint);

  if (isTauriRuntime()) {
    try {
      const res = await invoke<AiConnectionTestResult>("ai_test_connection", {
        provider: toStableProviderId(provider),
        endpoint: targetEndpoint,
        apiKey: trimmedKey,
      });
      pushDevLog(
        "api",
        res.ok ? "info" : "warn",
        res.message,
        targetEndpoint,
      );
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      pushDevLog("api", "error", `Tes koneksi gagal: ${msg}`, targetEndpoint);
      return { ok: false, models: [], message: msg };
    }
  }

  pushDevLog(
    "api",
    "info",
    logText(
      `Menguji koneksi ${preset.id}`,
      `Testing ${preset.id} connection`,
      `${preset.id} 接続テスト中`,
    ),
    `endpoint=${targetEndpoint} | apiKey=${trimmedKey ? "set" : "empty"}`,
  );

  if (preset.id === "Ollama (Lokal)") {
    const res = await checkOllamaConnection(
      endpoint || preset.defaultEndpoint,
      Math.min(timeoutMs, 5_000),
    );
    if (!res.ok) {
      const msg =
        "Gagal terhubung ke Ollama lokal. Pastikan `ollama serve` berjalan dan Endpoint URL benar.";
      pushDevLog(
        "api",
        "error",
        logText(
          `Tes koneksi ${preset.id} gagal`,
          `${preset.id} connection test failed`,
          `${preset.id} 接続テスト失敗`,
        ),
        msg,
      );
      return { ok: false, models: [], message: msg };
    }
    const msg =
      res.models.length > 0
        ? `Terhubung ke Ollama (${res.models.length} model lokal ditemukan).`
        : "Terhubung ke Ollama, tetapi belum ada model terpasang.";
    pushDevLog(
      "api",
      "info",
      logText(
        `Tes koneksi ${preset.id} berhasil`,
        `${preset.id} connection test succeeded`,
        `${preset.id} 接続テスト成功`,
      ),
      msg,
    );
    return { ok: true, models: res.models, message: msg };
  }

  if (preset.requiresApiKey && !trimmedKey) {
    const msg = `API Key wajib diisi untuk ${preset.id}.`;
    pushDevLog(
      "api",
      "warn",
      logText(
        `Tes koneksi ${preset.id} dibatalkan`,
        `${preset.id} connection test cancelled`,
        `${preset.id} 接続テスト中断`,
      ),
      msg,
    );
    return { ok: false, models: [], message: msg };
  }

  const base = targetEndpoint;

  try {
    if (preset.id === "Anthropic Claude") {
      const url = `${base}/v1/models`;
      const res = await fetchJsonWithTimeout(
        url,
        {
          method: "GET",
          headers: {
            "x-api-key": trimmedKey,
            "anthropic-version": "2023-06-01",
          },
        },
        timeoutMs,
      );
      if (!res.ok) {
        const msg = `HTTP ${res.status}: ${extractApiErrorMessage(res.data, res.statusText)}`;
        pushDevLog(
          "api",
          "error",
          logText(
            `Tes koneksi ${preset.id} gagal`,
            `${preset.id} connection test failed`,
            `${preset.id} 接続テスト失敗`,
          ),
          msg,
        );
        return { ok: false, models: [], message: msg };
      }
      const dataObj = res.data as { data?: Array<{ id?: string }> } | null;
      const models = (dataObj?.data ?? [])
        .map((m) => m.id)
        .filter((id): id is string => Boolean(id))
        .slice(0, 25);
      const msg = `Terhubung ke ${preset.id} (${models.length} model tersedia).`;
      pushDevLog(
        "api",
        "info",
        logText(
          `Tes koneksi ${preset.id} berhasil`,
          `${preset.id} connection test succeeded`,
          `${preset.id} 接続テスト成功`,
        ),
        msg,
      );
      return { ok: true, models, message: msg };
    }

    if (preset.id === "Google Gemini") {
      const geminiBase = base.replace(/\/v1beta$/, "");
      const url = `${geminiBase}/v1beta/models?key=${encodeURIComponent(trimmedKey)}`;
      const res = await fetchJsonWithTimeout(url, { method: "GET" }, timeoutMs);
      if (!res.ok) {
        const msg = `HTTP ${res.status}: ${extractApiErrorMessage(res.data, res.statusText)}`;
        pushDevLog(
          "api",
          "error",
          logText(
            `Tes koneksi ${preset.id} gagal`,
            `${preset.id} connection test failed`,
            `${preset.id} 接続テスト失敗`,
          ),
          msg,
        );
        return { ok: false, models: [], message: msg };
      }
      const payload = res.data as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
      };
      const models = (payload.models ?? [])
        .filter(
          (m) =>
            !m.supportedGenerationMethods ||
            m.supportedGenerationMethods.includes("generateContent"),
        )
        .map((m) => (m.name ?? "").replace(/^models\//, ""))
        .filter(Boolean);
      const msg = `Terhubung ke Google Gemini (${models.length} model tersedia).`;
      pushDevLog(
        "api",
        "info",
        logText(
          `Tes koneksi ${preset.id} berhasil`,
          `${preset.id} connection test succeeded`,
          `${preset.id} 接続テスト成功`,
        ),
        msg,
      );
      return { ok: true, models, message: msg };
    }

    const headers: Record<string, string> = {};
    if (trimmedKey) {
      headers.Authorization = `Bearer ${trimmedKey}`;
    }

    if (preset.id === "OpenRouter") {
      const authRes = await fetchJsonWithTimeout(
        `${base}/auth/key`,
        { method: "GET", headers },
        timeoutMs,
      );
      if (!authRes.ok && authRes.status !== 404) {
        const msg = `HTTP ${authRes.status}: ${extractApiErrorMessage(authRes.data, authRes.statusText)}`;
        pushDevLog(
          "api",
          "error",
          logText(
            `Tes koneksi ${preset.id} gagal`,
            `${preset.id} connection test failed`,
            `${preset.id} 接続テスト失敗`,
          ),
          msg,
        );
        return { ok: false, models: [], message: msg };
      }
    }

    const modelsRes = await fetchJsonWithTimeout(
      `${base}/models`,
      { method: "GET", headers },
      timeoutMs,
    );
    if (!modelsRes.ok) {
      const msg = `HTTP ${modelsRes.status}: ${extractApiErrorMessage(modelsRes.data, modelsRes.statusText)}`;
      pushDevLog(
        "api",
        "error",
        logText(
          `Tes koneksi ${preset.id} gagal`,
          `${preset.id} connection test failed`,
          `${preset.id} 接続テスト失敗`,
        ),
        msg,
      );
      return { ok: false, models: [], message: msg };
    }

    const payload = modelsRes.data as { data?: Array<{ id?: string }> };
    const models = (payload.data ?? []).map((m) => m.id ?? "").filter(Boolean);
    const msg =
      models.length > 0
        ? `Terhubung ke ${preset.id} (${models.length} model tersedia).`
        : `Terhubung ke ${preset.id}.`;
    pushDevLog(
      "api",
      "info",
      logText(
        `Tes koneksi ${preset.id} berhasil`,
        `${preset.id} connection test succeeded`,
        `${preset.id} 接続テスト成功`,
      ),
      msg,
    );
    return { ok: true, models, message: msg };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === "AbortError";
    const msg = isAbort
      ? "Koneksi timeout. Periksa jaringan atau Endpoint URL."
      : `Gagal menghubungi ${preset.id}: ${err instanceof Error ? err.message : "Network error"}`;
    pushDevLog(
      "api",
      "error",
      logText(
        `Tes koneksi ${preset.id} error`,
        `${preset.id} connection test error`,
        `${preset.id} 接続テストエラー`,
      ),
      msg,
    );
    return { ok: false, models: [], message: msg };
  }
}
