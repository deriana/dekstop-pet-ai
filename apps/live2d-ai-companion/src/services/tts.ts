import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../hooks/useWindowInteraction";
import { pushDevLog } from "../utils/devLog";
import type { AiResponseLanguage, TtsProviderId, TtsSettings } from "../utils/storage";

export interface TtsConnectionResult {
  ok: boolean;
  message: string;
  voices: string[];
}

interface TtsAudioResult {
  audioBase64: string;
  mimeType: string;
}

let activeAudio: HTMLAudioElement | null = null;

export function getTtsProviderPreset(provider: TtsProviderId): {
  label: string;
  defaultEndpoint: string;
  needsEndpoint: boolean;
  voicePlaceholder: string;
} {
  switch (provider) {
    case "gpt_sovits":
      return {
        label: "GPT-SoVITS (Local HTTP)",
        defaultEndpoint: "http://127.0.0.1:9880",
        needsEndpoint: true,
        voicePlaceholder: "ref_audio.wav / gpt-sovits:chocola",
      };
    case "voicevox":
      return {
        label: "VOICEVOX (Local HTTP)",
        defaultEndpoint: "http://127.0.0.1:50021",
        needsEndpoint: true,
        voicePlaceholder: "1 (Speaker ID)",
      };
    case "openai_tts":
      return {
        label: "OpenAI TTS (/v1/audio/speech)",
        defaultEndpoint: "https://api.openai.com/v1",
        needsEndpoint: true,
        voicePlaceholder: "alloy / nova / shimmer",
      };
    case "custom_http":
      return {
        label: "Custom HTTP TTS",
        defaultEndpoint: "http://127.0.0.1:8080/tts",
        needsEndpoint: true,
        voicePlaceholder: "custom-voice-id",
      };
    case "webspeech":
    default:
      return {
        label: "Web Speech API (Built-in OS)",
        defaultEndpoint: "",
        needsEndpoint: false,
        voicePlaceholder: "Default OS Voice",
      };
  }
}

export function listWebSpeechVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function stopTtsPlayback(): void {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.src = "";
    } catch {
      // Ignore cleanup errors
    }
    activeAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export async function testTtsConnection(
  provider: TtsProviderId,
  endpoint: string,
): Promise<TtsConnectionResult> {
  if (provider === "webspeech") {
    const voices = listWebSpeechVoices();
    return {
      ok: typeof window !== "undefined" && "speechSynthesis" in window,
      message:
        voices.length > 0
          ? `Web Speech API aktif (${voices.length} suara OS tersedia).`
          : "Web Speech API tersedia (suara default OS).",
      voices: voices.map((v) => `${v.name} (${v.lang})`),
    };
  }
  if (!isTauriRuntime()) {
    return {
      ok: false,
      message: "Bridge HTTP TTS berjalan di aplikasi desktop Tauri.",
      voices: [],
    };
  }
  try {
    return await invoke<TtsConnectionResult>("tts_test_connection", {
      provider,
      endpoint,
    });
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : String(err),
      voices: [],
    };
  }
}

function resolveBcp47(lang: AiResponseLanguage): string {
  if (lang === "English") return "en-US";
  if (lang === "日本語") return "ja-JP";
  return "id-ID";
}

export async function speakWithTtsBridge(params: {
  text: string;
  tts: TtsSettings;
  characterVoice?: string;
  responseLanguage?: AiResponseLanguage;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (msg: string) => void;
}): Promise<boolean> {
  const {
    text,
    tts,
    characterVoice = "",
    responseLanguage = "auto",
    onStart,
    onEnd,
    onError,
  } = params;
  const cleanText = text.trim();
  if (!cleanText || !tts.enabled) return false;

  stopTtsPlayback();
  const effectiveVoice = characterVoice.trim() || tts.voice.trim();

  if (tts.provider === "webspeech") {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    return await new Promise<boolean>((resolve) => {
      try {
        const utter = new SpeechSynthesisUtterance(cleanText);
        utter.rate = tts.speed;
        utter.volume = tts.volume;
        utter.lang = resolveBcp47(responseLanguage);
        const voices = window.speechSynthesis.getVoices();
        if (effectiveVoice) {
          const match = voices.find(
            (v) =>
              v.name.toLowerCase().includes(effectiveVoice.toLowerCase()) ||
              `${v.name} (${v.lang})`.toLowerCase() === effectiveVoice.toLowerCase(),
          );
          if (match) utter.voice = match;
        }
        let settled = false;
        utter.onstart = () => {
          onStart?.();
        };
        utter.onend = () => {
          if (!settled) {
            settled = true;
            onEnd?.();
            resolve(true);
          }
        };
        utter.onerror = () => {
          if (!settled) {
            settled = true;
            onEnd?.();
            resolve(false);
          }
        };
        window.speechSynthesis.speak(utter);
      } catch {
        onEnd?.();
        resolve(false);
      }
    });
  }

  if (!isTauriRuntime()) return false;

  try {
    const audioRes = await invoke<TtsAudioResult>("tts_synthesize", {
      provider: tts.provider,
      endpoint: tts.endpoint,
      text: cleanText,
      voice: effectiveVoice,
      speed: tts.speed,
      lang: responseLanguage,
    });
    const audio = new Audio(`data:${audioRes.mimeType};base64,${audioRes.audioBase64}`);
    audio.volume = tts.volume;
    activeAudio = audio;
    return await new Promise<boolean>((resolve) => {
      audio.onplay = () => onStart?.();
      audio.onended = () => {
        if (activeAudio === audio) activeAudio = null;
        onEnd?.();
        resolve(true);
      };
      audio.onerror = () => {
        if (activeAudio === audio) activeAudio = null;
        onEnd?.();
        resolve(false);
      };
      void audio.play().catch((err) => {
        const msg = `TTS play gagal: ${String(err)}`;
        pushDevLog("system", "warn", msg);
        onError?.(msg);
        if (activeAudio === audio) activeAudio = null;
        onEnd?.();
        resolve(false);
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    pushDevLog("system", "warn", `TTS bridge gagal: ${msg}`);
    onError?.(msg);
    onEnd?.();
    return false;
  }
}

export interface StreamingTtsSession {
  pushAccumulated: (accumulated: string) => void;
  finish: (finalText: string) => Promise<void>;
  cancel: () => void;
}

const SENTENCE_BOUNDARY_RE = /([.!?。！？\n]+(?:\s+|$))/g;

/**
 * Streams sentences to TTS as soon as each sentence completes during LLM token streaming,
 * prefetching HTTP audio synthesis in parallel so playback starts on the first sentence.
 */
export function createStreamingTtsSession(params: {
  tts: TtsSettings;
  characterVoice?: string;
  responseLanguage?: AiResponseLanguage;
  onStart?: () => void;
  onEnd?: () => void;
}): StreamingTtsSession {
  const {
    tts,
    characterVoice = "",
    responseLanguage = "auto",
    onStart,
    onEnd,
  } = params;

  stopTtsPlayback();
  const effectiveVoice = characterVoice.trim() || tts.voice.trim();
  let spokenOffset = 0;
  let cancelled = false;
  let startedOnce = false;
  const tasks: Array<() => Promise<void>> = [];
  let draining: Promise<void> | null = null;

  const drainQueue = async () => {
    while (tasks.length > 0 && !cancelled) {
      const next = tasks.shift();
      if (next) {
        await next();
      }
    }
    draining = null;
  };

  const enqueueSentence = (sentence: string) => {
    const clean = sentence.trim();
    if (!clean || cancelled || !tts.enabled) return;

    if (tts.provider === "webspeech") {
      tasks.push(async () => {
        if (cancelled) return;
        await speakWithTtsBridge({
          text: clean,
          tts,
          characterVoice: effectiveVoice,
          responseLanguage,
          onStart: () => {
            if (!startedOnce) {
              startedOnce = true;
              onStart?.();
            }
          },
        });
      });
    } else if (isTauriRuntime()) {
      // Prefetch synthesis immediately in parallel while earlier sentences play
      const synthPromise = invoke<TtsAudioResult>("tts_synthesize", {
        provider: tts.provider,
        endpoint: tts.endpoint,
        text: clean,
        voice: effectiveVoice,
        speed: tts.speed,
        lang: responseLanguage,
      }).catch((err) => {
        pushDevLog("system", "warn", `TTS prefetch gagal: ${String(err)}`);
        return null;
      });

      tasks.push(async () => {
        if (cancelled) return;
        const audioRes = await synthPromise;
        if (!audioRes || cancelled) return;
        await new Promise<void>((resolve) => {
          const audio = new Audio(
            `data:${audioRes.mimeType};base64,${audioRes.audioBase64}`,
          );
          audio.volume = tts.volume;
          activeAudio = audio;
          audio.onplay = () => {
            if (!startedOnce) {
              startedOnce = true;
              onStart?.();
            }
          };
          audio.onended = () => {
            if (activeAudio === audio) activeAudio = null;
            resolve();
          };
          audio.onerror = () => {
            if (activeAudio === audio) activeAudio = null;
            resolve();
          };
          void audio.play().catch(() => {
            if (activeAudio === audio) activeAudio = null;
            resolve();
          });
        });
      });
    }

    if (!draining) {
      draining = drainQueue();
    }
  };

  return {
    pushAccumulated(accumulated: string) {
      if (cancelled || !tts.enabled) return;
      const pending = accumulated.slice(spokenOffset);
      if (pending.length < 6) return;

      SENTENCE_BOUNDARY_RE.lastIndex = 0;
      let lastEnd = 0;
      let match: RegExpExecArray | null;
      while ((match = SENTENCE_BOUNDARY_RE.exec(pending)) !== null) {
        const endIdx = match.index + match[0].length;
        const chunk = pending.slice(lastEnd, endIdx).trim();
        if (chunk.length >= 4) {
          enqueueSentence(chunk);
          lastEnd = endIdx;
        }
      }
      if (lastEnd > 0) {
        spokenOffset += lastEnd;
      }
    },
    async finish(finalText: string) {
      if (cancelled) return;
      const tail = finalText.slice(spokenOffset).trim();
      if (tail) {
        spokenOffset = finalText.length;
        enqueueSentence(tail);
      }
      if (draining) {
        await draining;
      }
      if (!cancelled) {
        onEnd?.();
      }
    },
    cancel() {
      cancelled = true;
      tasks.length = 0;
      stopTtsPlayback();
      onEnd?.();
    },
  };
}
